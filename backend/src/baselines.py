"""Adapted from Devika cells 32, 34, 36, 38. Legacy preserves reported loss."""
import zlib
import math
import networkx as nx
import numpy as np
from sklearn.utils.extmath import randomized_svd

def node2vec_walks(G, num_walks, walk_length, p, q, rng):
    Nn = G.number_of_nodes()
    nbrs = [np.array(sorted(G.neighbors(i)), dtype=np.int64) for i in range(Nn)]
    wts  = [np.array([G[i][j]["weight"] for j in nbrs[i]], dtype=np.float64) for i in range(Nn)]
    ADJ  = nx.to_numpy_array(G, nodelist=range(Nn), weight=None).astype(bool)     # untuk cek 'x tetangga t?'
    walks = []
    for _ in range(num_walks):
        for s in rng.permutation(Nn):
            walk, v, t = [int(s)], int(s), -1
            for _ in range(walk_length - 1):
                nb = nbrs[v]
                if nb.size == 0:
                    break
                pr = wts[v]
                if t >= 0:
                    is_t = nb == t
                    near = ADJ[t, nb] & ~is_t
                    pr = pr * np.where(is_t, 1.0 / p, np.where(near, 1.0, 1.0 / q))
                cs = np.cumsum(pr)
                nxt = int(nb[min(np.searchsorted(cs, rng.random() * cs[-1], side="right"), nb.size - 1)])
                walk.append(nxt); t, v = v, nxt
            walks.append([str(x) for x in walk])
    return walks

def embed_node2vec(G, dim, seed, walk_length, num_walks, window, p, q, epochs, negative):
    from gensim.models import Word2Vec
    Nn = G.number_of_nodes()
    walks = node2vec_walks(G, num_walks, walk_length, p, q, np.random.default_rng(seed))
    w2v = Word2Vec(sentences=walks, vector_size=dim, window=window, min_count=1, sg=1, hs=0,
                   negative=negative, workers=1, epochs=epochs, seed=seed,
                   hashfxn=lambda s: zlib.crc32(s.encode()))          # workers=1 + hash tetap -> hasil bisa diulang
    return np.vstack([w2v.wv[str(i)] for i in range(Nn)]).astype(np.float32)

def embed_grarep(G, dim, seed, K, lam):
    assert dim % K == 0, "EMB_DIM harus habis dibagi K"
    Nn = G.number_of_nodes(); d_k = dim // K
    W = nx.to_numpy_array(G, nodelist=range(Nn), weight="weight")
    if not np.all(W.sum(1)>0): raise ValueError("isolated node")
    P = W / W.sum(1, keepdims=True)
    if not np.allclose(P.sum(1),1): raise ValueError("transition")                         # matriks transisi
    Pk, parts = np.eye(Nn), []
    for k in range(1, K + 1):
        Pk = Pk @ P
        tau = Pk.sum(0)
        with np.errstate(divide="ignore", invalid="ignore"):
            Y = np.log(Pk * Nn / (lam * tau[None, :]))
        Y = np.where(np.isfinite(Y) & (Y > 0), Y, 0.0)      # log-ratio positif
        U, S, _ = randomized_svd(Y, n_components=d_k, random_state=seed)
        parts.append(U * np.sqrt(S))
    return np.hstack(parts).astype(np.float32)

class SDNE:
    legacy_report = False
    def __init__(self, n, hidden=(512, 128), dim=64, seed=0, dtype=np.float32):
        rng = np.random.default_rng(seed)
        self.dtype = dtype
        self.sizes = [n, *hidden, dim, *hidden[::-1], n]
        self.L = len(self.sizes) - 1
        self.z_layer = len(hidden)                                            # lapisan linear penghasil Z
        self.acts = ["relu"] * len(hidden) + ["linear"] + ["relu"] * len(hidden) + ["sigmoid"]
        self.W, self.b = [], []
        for a, c in zip(self.sizes[:-1], self.sizes[1:]):                     # inisialisasi Glorot
            lim = math.sqrt(6.0 / (a + c))
            self.W.append(rng.uniform(-lim, lim, (a, c)).astype(dtype))
            self.b.append(np.zeros(c, dtype))

    def forward(self, X):
        H, A = [X], []
        for l in range(self.L):
            a = H[-1] @ self.W[l] + self.b[l]; A.append(a)
            act = self.acts[l]
            H.append(np.maximum(a, 0) if act == "relu" else (1 / (1 + np.exp(-a)) if act == "sigmoid" else a))
        return H, A

    def loss_grads(self, X, B, Lap, alpha, wd=0.0):
        n = X.shape[0]
        H, A = self.forward(X)
        Z, Xh = H[self.z_layer + 1], H[-1]
        LZ = Lap @ Z
        l2 = np.sum(((Xh - X) * B) ** 2) / n
        l1 = 2.0 * np.sum(Z * LZ) / n
        loss = l2 + alpha * l1
        if wd and not self.legacy_report:
            loss += 0.5 * wd * sum(np.sum(w*w) for w in self.W)
        dH = 2.0 * (Xh - X) * B * B / n                                       # dLoss/dXh
        gW, gb = [None] * self.L, [None] * self.L
        for l in reversed(range(self.L)):
            if l == self.z_layer:
                dH = dH + alpha * 4.0 * LZ / n                                # tambahan gradien dari suku orde pertama
            act = self.acts[l]
            dA = dH * H[l + 1] * (1 - H[l + 1]) if act == "sigmoid" else (dH * (A[l] > 0) if act == "relu" else dH)
            gW[l] = H[l].T @ dA + wd * self.W[l]
            gb[l] = dA.sum(0)
            dH = dA @ self.W[l].T
        return loss, gW, gb

    def fit(self, S, epochs, lr, alpha, beta, wd, verbose=0):
        X = S.astype(self.dtype)
        B = np.where(X > 0, beta, 1.0).astype(self.dtype)
        Lap = (np.diag(X.sum(1)) - X).astype(self.dtype)
        params = self.W + self.b
        m = [np.zeros_like(p) for p in params]; v = [np.zeros_like(p) for p in params]
        b1, b2, eps = 0.9, 0.999, 1e-8
        hist = []
        for t in range(1, epochs + 1):
            loss, gW, gb = self.loss_grads(X, B, Lap, alpha, wd)
            for p, g, mi, vi in zip(params, gW + gb, m, v):
                mi *= b1; mi += (1 - b1) * g
                vi *= b2; vi += (1 - b2) * g * g
                p -= lr * (mi / (1 - b1 ** t)) / (np.sqrt(vi / (1 - b2 ** t)) + eps)
            hist.append(float(loss))
            if verbose and (t % verbose == 0 or t == 1):
                print(f"   epoch {t:4d}  loss {loss:.4f}")
        return hist

    def embed(self, S):
        H, _ = self.forward(S.astype(self.dtype))
        return H[self.z_layer + 1]

def embed_sdne(G, dim, seed, hidden, alpha, beta, wd, lr, epochs, verbose=0):
    Nn = G.number_of_nodes()
    S = nx.to_numpy_array(G, nodelist=range(Nn), weight="weight")
    model = SDNE(Nn, hidden=hidden, dim=dim, seed=seed)
    model.legacy_report = True
    model.fit(S, epochs=epochs, lr=lr, alpha=alpha, beta=beta, wd=wd, verbose=verbose)
    return model.embed(S).astype(np.float32)

def gradient_check(seed=0, n=14, hidden=(9, 7), dim=4, alpha=0.3, beta=4.0, wd=0.01):
    rng = np.random.default_rng(seed)
    S = rng.random((n, n)) * (rng.random((n, n)) < .3); S = np.triu(S, 1); S = S + S.T
    net = SDNE(n, hidden=hidden, dim=dim, seed=seed, dtype=np.float64)
    B = np.where(S > 0, beta, 1.0); Lap = np.diag(S.sum(1)) - S
    _, gW, gb = net.loss_grads(S, B, Lap, alpha, wd)
    worst = 0.0
    for name, plist, glist in (("W", net.W, gW), ("b", net.b, gb)):
        for l, (p, g) in enumerate(zip(plist, glist)):
            for _ in range(6):
                idx = tuple(int(rng.integers(0, s)) for s in p.shape)
                old = p[idx]; h = 1e-6
                p[idx] = old + h; lp = net.loss_grads(S, B, Lap, alpha, wd)[0]
                p[idx] = old - h; lm = net.loss_grads(S, B, Lap, alpha, wd)[0]
                p[idx] = old
                num = (lp - lm) / (2 * h)
                rel = abs(num - g[idx]) / max(1e-8, abs(num) + abs(g[idx]))
                worst = max(worst, rel)
    return worst
