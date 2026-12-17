"""Standalone reconstruction from Devika cells. No notebook execution, installs, or Colab."""
import time, re
from pathlib import Path
from collections import Counter
import pandas as pd
import numpy as np
import networkx as nx
from rapidfuzz.process import cdist as rf_cdist
from rapidfuzz.distance import Levenshtein as rf_lev
from scipy.cluster.hierarchy import linkage, fcluster
from scipy.spatial.distance import squareform
from scipy.sparse.csgraph import minimum_spanning_tree
from scipy.stats import spearmanr
from sklearn.metrics import (roc_auc_score, average_precision_score, silhouette_score,
                             normalized_mutual_info_score, adjusted_rand_score)
from sklearn.neighbors import NearestNeighbors
from sklearn.preprocessing import normalize
from .baselines import embed_grarep, embed_sdne, embed_node2vec
from .newick import load_family_paths
from .common import OUT, CANDIDATE, save

HAVE_RAPIDFUZZ = True
def display(*args):
    pass

# cell 5
# ---------- LOKASI DATA ----------
DATA_DIR          = Path("data/asjp/cldf")                          # forms.csv, languages.csv, parameters.csv
GLOTTOLOG_NEWICK  = CANDIDATE
CLASSIF_SOURCE    = "glottolog_newick"        # "glottolog_newick" atau "asjp_column"
FAMILY_GLOTTOCODE = "aust1307"                # glottocode keluarga Austronesian
OUT_DIR           = OUT / "legacy"

# ---------- FILTER BAHASA ----------
BBOX = dict(lat_min=-11.5, lat_max=7.0, lon_min=94.5, lon_max=141.5)   # kotak 'Nusantara' (kasar)
MIN_CONCEPTS       = 28        # bahasa dengan < 28 dari 40 kata terisi dibuang (konvensi ASJP: min. 70%)
ONE_PER_GLOTTOCODE = True      # satu node per glottocode (ambil daftar kata terlengkap) -> kurangi kembaran dialek
EXCLUDE_NAME_REGEX = r"PROTO"  # buang nama yang cocok (proto-bahasa); None = tidak ada
DROP_LOANS         = False     # True = buang kata yang bertanda pinjaman (kehilangan sinyal kontak)

# ---------- JARAK ----------
MAX_SYNONYMS = 3               # maks. sinonim per konsep; jarak per konsep = minimum antar sinonim
MIN_SHARED   = 20              # pasangan bahasa harus berbagi >= 20 konsep
DISTANCE     = "LDND"          # "LDND" (disarankan) atau "LDN" (lebih cepat)
LDND_SHIFTS  = 10              # jumlah pergeseran konsep utk penyebut LDND (1..39); makin besar makin akurat & lambat
RNG_SEED     = 42

# ---------- GRAF ----------
K_NEIGHBORS = 15               # k pada kNN; sebaiknya lebih besar dari ukuran kelompok bahasa yang sangat rapat (coba 10/15/20)
KNN_MODE    = "union"          # "union" (A atau B saling memilih) atau "mutual" (keduanya)
ENSURE_CONNECTED = True        # tambahkan edge minimum-spanning-tree agar graf tidak pecah jadi pulau-pulau
WEIGHT_KERNEL    = "gaussian"  # bobot edge: "gaussian" exp(-(d/s)^2) atau "laplacian" exp(-d/s)
TEST_FRAC   = 0.15             # porsi edge yang disembunyikan utk link prediction

# ---------- MODEL ----------
SEEDS   = [0, 1, 2]            # ulang tiap model dengan beberapa seed
EMB_DIM = 64
N2V  = dict(walk_length=40, num_walks=10, window=10, p=1.0, q=0.5, epochs=5, negative=5)
GREP = dict(K=4, lam=1.0)                                  # dim per order = EMB_DIM // K
SDNE_CFG = dict(hidden=(512, 128), alpha=0.2, beta=5.0, wd=1e-5, lr=1e-3, epochs=300)

# ---------- EVALUASI ----------
LABEL_DEPTH = 3                # kedalaman klasifikasi Glottolog utk label utama (1=Austronesian, 2=Malayo-Polynesian, 3=subgrup ...)
EVAL_DEPTHS = [3, 4, 5]
MIN_GROUP   = 5                # grup referensi < 5 bahasa tidak ikut dinilai
K_MIN, K_MAX = 4, 40           # rentang jumlah klaster yang dicoba (dipilih lewat silhouette)
AGREE_K       = 10     # jumlah tetangga utk ukuran 'kesepakatan tetangga'
ANOM_QUANTILE = 0.05   # bahasa dengan margin centroid terendah 5% (per model) ditandai sebagai kandidat 'melompat'


OUT_DIR.mkdir(parents=True, exist_ok=True)


# cell 7
def read_csv_str(path):
    return pd.read_csv(path, dtype=str, keep_default_na=False, low_memory=False)

forms  = read_csv_str(DATA_DIR / "forms.csv")
langs  = read_csv_str(DATA_DIR / "languages.csv")
params = read_csv_str(DATA_DIR / "parameters.csv")

print(f"forms.csv      : {forms.shape[0]:>8,} baris, kolom = {list(forms.columns)}")
print(f"languages.csv  : {langs.shape[0]:>8,} baris, kolom = {list(langs.columns)}")
print(f"parameters.csv : {params.shape[0]:>8,} baris, kolom = {list(params.columns)}")
display(forms.head(3)); display(langs.head(3)); display(params.head(3))

# cell 9
def pick(df, names, required=True):
    low = {c.lower(): c for c in df.columns}
    for n in names:
        if n.lower() in low:
            return low[n.lower()]
    if required:
        raise KeyError(f"Kolom {names} tidak ditemukan. Kolom yang ada: {list(df.columns)}")
    return None

COL = dict(
    f_lang  = pick(forms,  ["Language_ID", "LanguageID"]),
    f_param = pick(forms,  ["Parameter_ID", "ParameterID"]),
    f_form  = pick(forms,  ["Form", "Value"]),
    f_loan  = pick(forms,  ["Loan"], required=False),
    l_id    = pick(langs,  ["ID", "Language_ID"]),
    l_name  = pick(langs,  ["Name"]),
    l_gc    = pick(langs,  ["Glottocode"]),
    l_lat   = pick(langs,  ["Latitude"]),
    l_lon   = pick(langs,  ["Longitude"]),
    p_id    = pick(params, ["ID"]),
    p_name  = pick(params, ["Name"], required=False),
    p_gloss = pick(params, ["Concepticon_Gloss"], required=False),
)
# kolom klasifikasi Glottolog bawaan ASJP (dipakai hanya bila CLASSIF_SOURCE = "asjp_column")
COL["l_class"] = next((c for c in langs.columns if "glottolog" in c.lower() and "class" in c.lower()), None)
for k, v in COL.items():
    print(f"{k:8s} -> {v}")

# cell 11
ASJP40 = ["I","you","we","one","two","person","fish","dog","louse","tree","leaf","skin","blood","bone","horn",
          "ear","eye","nose","tooth","tongue","knee","hand","breast","liver","drink","see","hear","die","come",
          "sun","star","water","stone","fire","path","mountain","night","full","new","name"]
ASJP40_NUM = dict(zip([1,2,3,11,12,18,19,21,22,23,25,28,30,31,34,39,40,41,43,44,47,48,51,53,54,57,58,61,66,
                       72,74,75,77,82,85,86,92,95,96,100], ASJP40))

def norm_name(s):
    s = s.strip().lower()
    return re.sub(r"^\d+[\s_.\-]*", "", s)          # buang awalan nomor, mis. "22_louse" -> "louse"

want = {c.lower(): c for c in ASJP40}
pmap = {}                                           # Parameter_ID -> nama konsep kanonik
for _, r in params.iterrows():
    pid = r[COL["p_id"]]
    cands = [r[COL[k]] for k in ("p_name", "p_gloss") if COL[k]] + [pid]
    for cand in cands:
        key = norm_name(cand)
        if key in want:
            pmap[pid] = want[key]
            break

if len(set(pmap.values())) < 38:                    # cadangan: cocokkan lewat nomor ASJP
    print("Pencocokan nama kurang lengkap -> mencoba lewat nomor konsep ...")
    for _, r in params.iterrows():
        pid = r[COL["p_id"]]
        m = re.match(r"^(\d+)", pid) or (COL["p_name"] and re.match(r"^(\d+)", r[COL["p_name"]]))
        if m and int(m.group(1)) in ASJP40_NUM and pid not in pmap:
            pmap[pid] = ASJP40_NUM[int(m.group(1))]

concepts = [c for c in ASJP40 if c in set(pmap.values())]
missing  = [c for c in ASJP40 if c not in concepts]
print(f"Konsep inti ditemukan: {len(concepts)}/40   hilang: {missing}")
assert len(concepts) >= 30, "Terlalu banyak konsep tidak cocok. Periksa parameters.csv dan ubah pencocokan di sel ini."
display(pd.Series(pmap, name="konsep").rename_axis("Parameter_ID").reset_index().head(8))

# cell 13
f = forms[[COL["f_lang"], COL["f_param"], COL["f_form"]] + ([COL["f_loan"]] if COL["f_loan"] else [])].copy()
f.columns = ["lang", "pid", "form"] + (["loan"] if COL["f_loan"] else [])
f["order"] = np.arange(len(f))
n0 = len(f)
f = f[f.pid.isin(pmap)].copy()
f["concept"] = f.pid.map(pmap)
print(f"Baris 40 konsep inti: {len(f):,} dari {n0:,}")

# peringatan bila kolom kata ternyata bukan ASJPcode (mis. IPA)
nonascii = f.form.str.contains(r"[^\x00-\x7F]").mean()
if nonascii > 0.05:
    print(f"PERINGATAN: {nonascii:.0%} kata mengandung karakter non-ASCII; apakah kolom '{COL['f_form']}' berisi ASJPcode?")

if DROP_LOANS and "loan" in f.columns:
    is_loan = f.loan.str.strip().str.lower().isin(["true", "1", "yes"])
    print(f"Membuang {is_loan.sum():,} kata pinjaman")
    f = f[~is_loan]

def clean_alternatives(x):
    out = []
    for part in re.split(r"[,;/]", x):
        part = re.sub(r"[^A-Za-z0-9!]", "", part)       # ASJPcode: huruf, angka 3/4/5/7/8, dan '!'
        if part and part.lower() not in {"na", "nan"}:
            out.append(part)
    return out

f["alt"] = f.form.map(clean_alternatives)
f = f.explode("alt").dropna(subset=["alt"]).sort_values(["lang", "concept", "order"], kind="stable")
f = f.drop_duplicates(["lang", "concept", "alt"])
f = f.groupby(["lang", "concept"], sort=False).head(MAX_SYNONYMS)
wl = f.rename(columns={"alt": "word"})[["lang", "concept", "word"]].reset_index(drop=True)

print(f"Setelah dibersihkan: {len(wl):,} kata dari {wl.lang.nunique():,} varietas bahasa")
display(wl.sample(8, random_state=0))

# cell 15
PATHS = load_family_paths(GLOTTOLOG_NEWICK, FAMILY_GLOTTOCODE)

# cell 17
cnt = wl.groupby("lang").concept.nunique().rename("n_concepts")
L = langs[[COL["l_id"], COL["l_name"], COL["l_gc"], COL["l_lat"], COL["l_lon"]]].copy()
L.columns = ["lang", "name", "gc", "lat", "lon"]
L["lat"] = pd.to_numeric(L.lat, errors="coerce")
L["lon"] = pd.to_numeric(L.lon, errors="coerce")
L = L.merge(cnt, on="lang", how="left").fillna({"n_concepts": 0})

funnel = [("Semua varietas di languages.csv", len(L))]
L = L[L.gc.isin(PATHS)];                                            funnel.append(("Austronesian (ada di pohon Glottolog)", len(L)))
L = L.dropna(subset=["lat", "lon"])
L = L[L.lat.between(BBOX["lat_min"], BBOX["lat_max"]) & L.lon.between(BBOX["lon_min"], BBOX["lon_max"])]
funnel.append(("Di dalam kotak Nusantara", len(L)))
if EXCLUDE_NAME_REGEX:
    L = L[~L.name.str.contains(EXCLUDE_NAME_REGEX, case=False, regex=True)]
funnel.append(("Bukan proto-bahasa", len(L)))
L = L[L.n_concepts >= MIN_CONCEPTS];                                funnel.append((f"Kata terisi >= {MIN_CONCEPTS}", len(L)))
if ONE_PER_GLOTTOCODE:
    L = L.sort_values(["n_concepts", "lang"], ascending=[False, True]).drop_duplicates("gc")
    funnel.append(("Satu daftar per glottocode", len(L)))

L["path"] = L.gc.map(PATHS)
L = L.sort_values("path", key=lambda s: s.map(tuple)).reset_index(drop=True)   # urut mengikuti pohon
display(pd.DataFrame(funnel, columns=["Tahap saringan", "Jumlah bahasa"]))
assert len(L) >= 50, "Bahasa terlalu sedikit; longgarkan filter (BBOX, MIN_CONCEPTS, dst.)"
display(L.head())

# cell 21
def _py_norm_lev(a, b):
    la, lb = len(a), len(b)
    prev = list(range(lb + 1))
    for i in range(1, la + 1):
        cur = [i] + [0] * lb
        ai = a[i - 1]
        for j in range(1, lb + 1):
            cur[j] = min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ai != b[j - 1]))
        prev = cur
    return prev[lb] / max(la, lb)

def norm_lev_matrix(A, B):
    # matriks jarak Levenshtein ternormalisasi, ukuran len(A) x len(B), float32
    if HAVE_RAPIDFUZZ:
        return rf_cdist(A, B, scorer=rf_lev.normalized_distance, dtype=np.float32, workers=-1)
    M = np.zeros((len(A), len(B)), np.float32)
    for i, a in enumerate(A):
        for j, b in enumerate(B):
            M[i, j] = _py_norm_lev(a, b)
    return M

# Struktur data per konsep: daftar kata unik + indeks kata tiap bahasa (maks. MAX_SYNONYMS, -1 = kosong)
lang_index = {lid: i for i, lid in enumerate(L.lang)}
n = len(L)
wl_sel = wl[wl.lang.isin(lang_index)]
CDATA = {}
for c in concepts:
    sub = wl_sel[wl_sel.concept == c]
    forms_c = sorted(sub.word.unique())
    fid = {w: i for i, w in enumerate(forms_c)}
    idx = -np.ones((n, MAX_SYNONYMS), np.int32)
    k_used = np.zeros(n, int)
    for lg, w in zip(sub.lang, sub.word):
        i = lang_index[lg]
        if k_used[i] < MAX_SYNONYMS:
            idx[i, k_used[i]] = fid[w]; k_used[i] += 1
    CDATA[c] = (forms_c, idx)

cover = np.mean([(CDATA[c][1][:, 0] >= 0).mean() for c in concepts])
print(f"{n} bahasa x {len(concepts)} konsep; rata-rata kelengkapan {cover:.1%}")

# cell 22
def compute_ldn():
    S = np.zeros((n, n), np.float64); C = np.zeros((n, n), np.int32)
    for c in concepts:
        forms_c, idx = CDATA[c]
        Du = norm_lev_matrix(forms_c, forms_c)                       # jarak antar kata unik
        Dc = np.full((n, n), np.inf, np.float32)
        for a in range(idx.shape[1]):
            va = idx[:, a] >= 0
            if not va.any(): continue
            for b in range(idx.shape[1]):
                vb = idx[:, b] >= 0
                if not vb.any(): continue
                blk = np.full((n, n), np.inf, np.float32)
                blk[np.ix_(va, vb)] = Du[np.ix_(idx[va, a], idx[vb, b])]
                Dc = np.minimum(Dc, blk)                             # minimum antar sinonim
        ok = np.isfinite(Dc)
        S += np.where(ok, Dc, 0.0); C += ok
    with np.errstate(invalid="ignore", divide="ignore"):
        LDN = np.where(C > 0, S / np.maximum(C, 1), np.nan)
    return LDN, C

t0 = time.time()
prior_cache=OUT_DIR/'distances.npz'
if prior_cache.exists():
    cache=np.load(prior_cache)
    LDN, C_SHARED = cache['ldn'],cache['shared']
else:
    LDN, C_SHARED = compute_ldn()
print(f"LDN selesai dalam {time.time()-t0:.1f} dtk; median konsep bersama per pasangan = {np.median(C_SHARED[np.triu_indices(n,1)]):.0f}")

# cell 23
def compute_den(shifts, seed):
    rng = np.random.default_rng(seed)
    m = len(concepts)
    shift_list = rng.choice(np.arange(1, m), size=min(shifts, m - 1), replace=False)
    S = np.zeros((n, n), np.float64); C = np.zeros((n, n), np.int32)
    for i, ci in enumerate(concepts):
        fi, idxi = CDATA[ci]; pi = idxi[:, 0]; vi = pi >= 0
        for s in shift_list:
            fj, idxj = CDATA[concepts[(i + s) % m]]; pj = idxj[:, 0]; vj = pj >= 0
            Dij = norm_lev_matrix(fi, fj)
            M = np.zeros((n, n), np.float32)
            M[np.ix_(vi, vj)] = Dij[np.ix_(pi[vi], pj[vj])]
            S += M; C += np.outer(vi, vj)
    S = S + S.T; C = C + C.T                                          # (A,konsep i ; B,konsep j) dan sebaliknya
    with np.errstate(invalid="ignore", divide="ignore"):
        return np.where(C > 0, S / np.maximum(C, 1), np.nan)

if prior_cache.exists():
    DIST_RAW = cache['distance']
elif DISTANCE == "LDND":
    t0 = time.time()
    DEN = compute_den(LDND_SHIFTS, RNG_SEED)
    with np.errstate(invalid="ignore", divide="ignore"):
        DIST_RAW = LDN / DEN
    print(f"LDND selesai dalam {time.time()-t0:.1f} dtk")
else:
    DIST_RAW = LDN.copy()

DIST_RAW = (DIST_RAW + DIST_RAW.T) / 2                               # pastikan simetris
valid = (C_SHARED >= MIN_SHARED) & np.isfinite(DIST_RAW)
DIST_ALL = np.where(valid, DIST_RAW, np.inf)
np.fill_diagonal(DIST_ALL, 0.0)

iu = np.triu_indices(n, 1)
fin = DIST_ALL[iu][np.isfinite(DIST_ALL[iu])]
print(f"Pasangan valid: {len(fin):,} dari {len(iu[0]):,}; jarak {DISTANCE}: min {fin.min():.3f}, median {np.median(fin):.3f}, maks {fin.max():.3f}")

if not prior_cache.exists():
    np.savez(prior_cache, ldn=LDN, distance=DIST_ALL, shared=C_SHARED, valid=valid)


# cell 25
def build_knn_graph(D, k, mode, connect=True):
    N = len(D)
    Dk = D.copy(); np.fill_diagonal(Dk, np.inf)
    nn = np.argsort(Dk, axis=1)[:, :k]
    directed = np.zeros((N, N), bool)
    for i in range(N):
        for j in nn[i]:
            if np.isfinite(Dk[i, j]):
                directed[i, j] = True
    A = (directed | directed.T) if mode == "union" else (directed & directed.T)
    n_knn = int(np.triu(A, 1).sum())
    if connect:                                              # jembatan: MST dari seluruh matriks jarak
        Wm = np.where(np.isfinite(Dk), Dk + 1e-9, 0.0)       # 0 = tidak ada edge bagi csgraph
        mst = minimum_spanning_tree(Wm).tocoo()
        for i, j in zip(mst.row, mst.col):
            A[i, j] = A[j, i] = True
    kth = Dk[np.arange(N), nn[:, -1]]
    sigma = float(np.median(kth[np.isfinite(kth)]))
    G = nx.Graph(); G.add_nodes_from(range(N))
    for i, j in zip(*np.where(np.triu(A, 1))):
        G.add_edge(int(i), int(j), weight=float(max(np.exp(-(Dk[i, j] / sigma) ** 2) if WEIGHT_KERNEL == "gaussian" else np.exp(-Dk[i, j] / sigma), 1e-4)), dist=float(Dk[i, j]))
    print(f"edge kNN = {n_knn}, edge setelah penyambung MST = {G.number_of_edges()}")
    return G, sigma

G0, SIGMA = build_knn_graph(DIST_ALL, K_NEIGHBORS, KNN_MODE, ENSURE_CONNECTED)
comps = sorted(nx.connected_components(G0), key=len, reverse=True)
keep = np.array(sorted(comps[0]))
print(f"Graf awal: {G0.number_of_nodes()} node, {G0.number_of_edges()} edge, {len(comps)} komponen; sigma = {SIGMA:.3f}")
print(f"Komponen terbesar dipertahankan: {len(keep)} node (membuang {n-len(keep)})")

nodes = L.iloc[keep].reset_index(drop=True).copy()                   # tabel node (indeks 0..N-1 = indeks graf)
DIST  = DIST_ALL[np.ix_(keep, keep)]
G = nx.convert_node_labels_to_integers(G0.subgraph(keep).copy(), ordering="sorted")
N = G.number_of_nodes()
deg = np.array([d for _, d in G.degree()])
print(f"Graf akhir: N = {N}, edge = {G.number_of_edges()}, derajat min/median/maks = {deg.min()}/{int(np.median(deg))}/{deg.max()}, kepadatan = {nx.density(G):.4f}")
display(nodes[["name", "gc", "lat", "lon", "n_concepts"]].head())

# cell 27
def group_labels(paths, depth):
    # label grup pada kedalaman tertentu; bahasa itu sendiri tidak ikut (path[:-1])
    return np.array([" > ".join(p[:-1][:depth]) for p in paths], dtype=object)

def label_names(paths, depth):
    return np.array([(p[:-1][:depth][-1] if len(p) > 1 else p[0]) for p in paths], dtype=object)

PATHS_NODE = list(nodes.path)
LAB = {d: group_labels(PATHS_NODE, d) for d in sorted(set(EVAL_DEPTHS + [LABEL_DEPTH]))}
LAB_OK = {}
for d, lab in LAB.items():
    sizes = Counter(lab)
    LAB_OK[d] = np.array([sizes[x] >= MIN_GROUP for x in lab])
    print(f"kedalaman {d}: {len(set(lab[LAB_OK[d]]))} grup (>= {MIN_GROUP} bahasa), {LAB_OK[d].sum()} bahasa dinilai")


names3=label_names(PATHS_NODE,LABEL_DEPTH)

# cell 29
def split_edges(G, test_frac, seed):
    rng = np.random.default_rng(seed)
    tree = {frozenset(e) for e in nx.maximum_spanning_tree(G, weight="weight").edges()}
    cand = [e for e in G.edges() if frozenset(e) not in tree]
    n_test = min(int(round(test_frac * G.number_of_edges())), len(cand))
    pos = [cand[i] for i in rng.choice(len(cand), size=n_test, replace=False)]
    G_train = G.copy(); G_train.remove_edges_from(pos)
    neg, seen = [], set()
    Nn = G.number_of_nodes()
    while len(neg) < n_test:                                  # pasangan yang TIDAK ada di graf penuh
        i, j = (int(x) for x in rng.integers(0, Nn, 2))
        key = (min(i, j), max(i, j))
        if i != j and not G.has_edge(i, j) and key not in seen:
            seen.add(key); neg.append(key)
    return G_train, np.array(pos), np.array(neg)

G_TRAIN, POS_TEST, NEG_TEST = split_edges(G, TEST_FRAC, seed=RNG_SEED)
print(f"Edge penuh {G.number_of_edges()} | latih {G_TRAIN.number_of_edges()} | uji (+) {len(POS_TEST)} | uji (-) {len(NEG_TEST)} | "
      f"komponen graf latih = {nx.number_connected_components(G_TRAIN)}")

def link_prediction_scores(emb):
    # skor = kemiripan kosinus antar-embedding; sama untuk semua model
    Xn = normalize(emb)
    pairs = np.vstack([POS_TEST, NEG_TEST])
    s = (Xn[pairs[:, 0]] * Xn[pairs[:, 1]]).sum(1)
    y = np.r_[np.ones(len(POS_TEST)), np.zeros(len(NEG_TEST))]
    return roc_auc_score(y, s), average_precision_score(y, s)

# cell 40
MODELS = {
    "Node2Vec": lambda g, s: embed_node2vec(g, EMB_DIM, s, **N2V),
    "GraRep":   lambda g, s: embed_grarep(g, EMB_DIM, s, **GREP),
    "SDNE":     lambda g, s: embed_sdne(g, EMB_DIM, s, **SDNE_CFG),
}
EMB, LINKRES = {m: {} for m in MODELS}, []

for name, fn in MODELS.items():
    for seed in SEEDS:
        cached = OUT_DIR/f"{name}-{seed}.npz"
        if cached.exists():
            previous=np.load(cached)
            e_tr,e_full,t_full=previous['train'],previous['full'],float(previous.get('seconds',np.nan))
        else:
            e_tr = fn(G_TRAIN, seed)
            t0 = time.time(); e_full = fn(G, seed); t_full = time.time() - t0
            np.savez(cached,train=e_tr,full=e_full,seconds=t_full)
        auc, ap = link_prediction_scores(e_tr)
        EMB[name][seed] = e_full
        LINKRES.append(dict(model=name, seed=seed, AUC=auc, AP=ap, waktu_detik=t_full))
        print(f"{name:9s} seed {seed}: AUC {auc:.3f}  AP {ap:.3f}  waktu latih penuh {t_full:5.1f} dtk")

# cell 42
# ---- jarak pohon Glottolog untuk sampel pasangan bahasa (dipakai utk korelasi) ----
rng_pairs = np.random.default_rng(RNG_SEED)
n_pairs = min(200_000, N * (N - 1) // 2)
I = rng_pairs.integers(0, N, n_pairs * 2); J = rng_pairs.integers(0, N, n_pairs * 2)
sel = I != J; I, J = I[sel][:n_pairs], J[sel][:n_pairs]

def tree_distance(pa, pb):
    l = 0
    for x, y in zip(pa, pb):
        if x != y: break
        l += 1
    return len(pa) + len(pb) - 2 * l

TREE_D = np.array([tree_distance(PATHS_NODE[i], PATHS_NODE[j]) for i, j in zip(I, J)], dtype=float)
print(f"{len(I):,} pasangan sampel untuk korelasi dengan jarak pohon")

# ---- fungsi bantu ----
def knn_indices_from_embedding(emb, k):
    nn = NearestNeighbors(n_neighbors=min(k + 1, len(emb)), metric="cosine").fit(emb)
    idx = nn.kneighbors(emb, return_distance=False)
    out = np.zeros((len(emb), k), int)
    for i in range(len(emb)):
        row = [j for j in idx[i] if j != i][:k]
        out[i] = row
    return out

def knn_indices_from_distance(D, k):
    Dk = D.copy(); np.fill_diagonal(Dk, np.inf)
    return np.argsort(Dk, axis=1)[:, :k]

def neighbor_agreement(nbr, lab, ok):
    # per bahasa: porsi tetangga (yang punya label) dengan grup Glottolog sama; NaN bila tidak ada
    out = np.full(len(lab), np.nan)
    for i in range(len(lab)):
        if not ok[i]: continue
        nb = nbr[i][ok[nbr[i]]]
        if len(nb): out[i] = np.mean(lab[nb] == lab[i])
    return out

def pick_k_silhouette(Xn, Z):
    best = (-2.0, None, None)
    for k in range(K_MIN, min(K_MAX, len(Xn) - 1) + 1):
        pred = fcluster(Z, t=k, criterion="maxclust")
        if len(set(pred)) < 2: continue
        s = silhouette_score(Xn, pred)
        if s > best[0]: best = (s, k, pred)
    return best

def score_vs_glottolog(pred, depth):
    ok = LAB_OK[depth]; y = LAB[depth][ok]
    return normalized_mutual_info_score(y, pred[ok]), adjusted_rand_score(y, pred[ok])

def evaluate_embedding(emb):
    Xn = normalize(emb); Z = linkage(Xn, "ward")
    sil, k_sil, pred = pick_k_silhouette(Xn, Z)
    r = dict(K_silhouette=k_sil, silhouette=sil)
    for d in EVAL_DEPTHS:
        r[f"NMI_d{d}"], r[f"ARI_d{d}"] = score_vs_glottolog(pred, d)
    k_or = len(set(LAB[LABEL_DEPTH][LAB_OK[LABEL_DEPTH]]))
    pred_or = fcluster(Z, t=k_or, criterion="maxclust")
    r["K_oracle"] = k_or
    r["NMI_oracleK"], r["ARI_oracleK"] = score_vs_glottolog(pred_or, LABEL_DEPTH)
    agree = neighbor_agreement(knn_indices_from_embedding(emb, AGREE_K), LAB[LABEL_DEPTH], LAB_OK[LABEL_DEPTH])
    r["kNN_agreement"] = float(np.nanmean(agree))
    cosd = 1 - (Xn[I] * Xn[J]).sum(1)
    r["Spearman_pohon"] = float(spearmanr(cosd, TREE_D).statistic)
    return r, pred

# cell 43
rows, PRED = [], {m: {} for m in MODELS}
for name in MODELS:
    for seed in SEEDS:
        r, pred = evaluate_embedding(EMB[name][seed])
        np.save(OUT_DIR/f"{name}-{seed}-clusters.npy",pred)
        PRED[name][seed] = pred
        rows.append(dict(model=name, seed=seed, **r))
EVAL = pd.DataFrame(rows).merge(pd.DataFrame(LINKRES), on=["model", "seed"])

# ---- baseline: UPGMA dari matriks jarak mentah ----
Dfin = np.where(np.isfinite(DIST), DIST, np.nanmax(DIST[np.isfinite(DIST)]) * 1.05)
np.fill_diagonal(Dfin, 0.0)
Zb = linkage(squareform(Dfin, checks=False), "average")
best = (-2, None, None)
for k in range(K_MIN, min(K_MAX, N - 1) + 1):
    pr = fcluster(Zb, t=k, criterion="maxclust")
    if len(set(pr)) < 2: continue
    s = silhouette_score(Dfin, pr, metric="precomputed")
    if s > best[0]: best = (s, k, pr)
sil_b, k_b, pred_b = best
base = dict(model="Baseline (UPGMA, jarak mentah)", seed=-1, K_silhouette=k_b, silhouette=sil_b)
for d in EVAL_DEPTHS:
    base[f"NMI_d{d}"], base[f"ARI_d{d}"] = score_vs_glottolog(pred_b, d)
k_or = len(set(LAB[LABEL_DEPTH][LAB_OK[LABEL_DEPTH]]))
base["K_oracle"] = k_or
base["NMI_oracleK"], base["ARI_oracleK"] = score_vs_glottolog(fcluster(Zb, t=k_or, criterion="maxclust"), LABEL_DEPTH)
base["kNN_agreement"] = float(np.nanmean(neighbor_agreement(knn_indices_from_distance(Dfin, AGREE_K), LAB[LABEL_DEPTH], LAB_OK[LABEL_DEPTH])))
base["Spearman_pohon"] = float(spearmanr(Dfin[I, J], TREE_D).statistic)
BASE_ROW = base
print("Baseline selesai: K =", k_b, "| silhouette =", round(sil_b, 3))

# cell 45
def mean_std(df, col):
    g = df.groupby("model")[col]
    return g.mean(), g.std(ddof=0)

cols = [("AUC", "AUC link pred."), ("AP", "AP link pred."), ("silhouette", "Silhouette"),
        (f"NMI_d{LABEL_DEPTH}", f"NMI vs Glottolog (K silhouette, d{LABEL_DEPTH})"),
        (f"ARI_d{LABEL_DEPTH}", f"ARI vs Glottolog (K silhouette, d{LABEL_DEPTH})"),
        ("NMI_oracleK", "NMI (K oracle)"), ("ARI_oracleK", "ARI (K oracle)"),
        ("kNN_agreement", f"Kesepakatan {AGREE_K}-tetangga"), ("Spearman_pohon", "Spearman vs jarak pohon"),
        ("waktu_detik", "Waktu latih (dtk)")]
table = pd.DataFrame(index=list(MODELS))
for c, label in cols:
    m, s = mean_std(EVAL, c)
    table[label] = [f"{m[k]:.3f} ± {s[k]:.3f}" if c != "waktu_detik" else f"{m[k]:.1f}" for k in table.index]
table.insert(0, "K terpilih (rata2)", [f"{EVAL[EVAL.model == k].K_silhouette.mean():.1f}" for k in table.index])
brow = {label: ("-" if c in ("AUC", "AP", "waktu_detik") else f"{BASE_ROW[c]:.3f}") for c, label in cols}
brow["K terpilih (rata2)"] = f"{BASE_ROW['K_silhouette']}"
table.loc["Baseline (UPGMA, jarak mentah)"] = pd.Series(brow)
display(table.T)
table.to_csv(OUT_DIR / "tabel_perbandingan_model.csv")
EVAL.to_csv(OUT_DIR / "metrik_per_seed.csv", index=False)

# cell 48
def haversine_km(lat1, lon1, lat2, lon2):
    p = np.pi / 180
    a = np.sin((lat2 - lat1) * p / 2) ** 2 + np.cos(lat1 * p) * np.cos(lat2 * p) * np.sin((lon2 - lon1) * p / 2) ** 2
    return 12742 * np.arcsin(np.sqrt(a))

SEED0 = SEEDS[0]
lab, ok = LAB[LABEL_DEPTH], LAB_OK[LABEL_DEPTH]
groups = sorted(set(lab[ok]))
assert len(groups) >= 2, "Butuh minimal 2 grup referensi; turunkan MIN_GROUP atau ubah LABEL_DEPTH"
gi = {g: i for i, g in enumerate(groups)}
own_idx = np.array([gi.get(lab[i], -1) for i in range(N)])

MARG, DGRP, FLAG = {}, {}, {}
for m in MODELS:
    X = normalize(EMB[m][SEED0])
    Cen = normalize(np.vstack([X[(lab == g) & ok].mean(0) for g in groups]))
    Dg = 1 - X @ Cen.T                                           # jarak kosinus ke tiap centroid grup (N x G)
    marg = np.full(N, np.nan)
    for i in np.where(ok)[0]:
        own = Dg[i, own_idx[i]]; other = np.delete(Dg[i], own_idx[i]).min()
        marg[i] = (other - own) / max(own, other, 1e-12)
    MARG[m], DGRP[m] = marg, Dg
    FLAG[m] = ok & (marg <= np.nanquantile(marg[ok], ANOM_QUANTILE))

marg_df = pd.DataFrame(MARG)
mean_margin = marg_df.mean(axis=1)
flag_count = sum(FLAG[m].astype(int) for m in MODELS)
AGR_RAW = neighbor_agreement(knn_indices_from_distance(Dfin, AGREE_K), lab, ok)   # pembanding tanpa embedding

# grup tujuan = grup lain dengan jarak centroid rata-rata terkecil (lintas model)
Dmean = np.mean([DGRP[m] for m in MODELS], axis=0)
rows = []
for i in np.where(flag_count >= 1)[0]:
    Dm = Dmean[i].copy(); Dm[own_idx[i]] = np.inf
    dest = groups[int(np.argmin(Dm))]
    def nearest_km(group):
        idx = np.where((lab == group) & (np.arange(N) != i))[0]
        return float(haversine_km(nodes.lat[i], nodes.lon[i], nodes.lat.values[idx], nodes.lon.values[idx]).min()) if len(idx) else np.nan
    rows.append(dict(bahasa=nodes.name[i], glottocode=nodes.gc[i], grup_glottolog=lab[i].split(" > ")[-1],
                     grup_tujuan=dest.split(" > ")[-1],
                     **{f"margin_{m}": round(MARG[m][i], 3) for m in MODELS}, margin_rata2=round(float(mean_margin[i]), 3),
                     agree_jarak_mentah=round(float(AGR_RAW[i]), 2),
                     model_menandai=int(flag_count[i]),
                     tingkat="konsensus (>=2 model)" if flag_count[i] >= 2 else "kandidat (1 model)",
                     km_ke_grup_tujuan=round(nearest_km(dest), 1), km_ke_grup_sendiri=round(nearest_km(lab[i]), 1),
                     lat=nodes.lat[i], lon=nodes.lon[i], node=i))
ANOM = pd.DataFrame(rows)
if len(ANOM):
    ANOM["lebih_dekat_ke_tujuan"] = ANOM.km_ke_grup_tujuan < ANOM.km_ke_grup_sendiri
    ANOM = ANOM.sort_values(["model_menandai", "margin_rata2"], ascending=[False, True]).reset_index(drop=True)
    display(ANOM.drop(columns=["lat", "lon", "node"]).head(30))
print(f"{len(ANOM)} bahasa ditandai, {int((ANOM.model_menandai >= 2).sum()) if len(ANOM) else 0} di antaranya konsensus (dari {int(ok.sum())} bahasa yang dinilai)")
ANOM.to_csv(OUT_DIR / "bahasa_melompat.csv", index=False)

# cell 54
nodes_out = nodes[["name", "gc", "lat", "lon", "n_concepts"]].copy()
nodes_out.insert(0, "node_id", range(N))
nodes_out["jalur_glottolog"] = [" > ".join(p) for p in nodes.path]
for m in MODELS:
    nodes_out[f"klaster_{m}"] = PRED[m][SEED0]
nodes_out.to_csv(OUT_DIR / "nodes.csv", index=False)

edges_out = pd.DataFrame([(i, j, d["weight"], d["dist"]) for i, j, d in G.edges(data=True)], columns=["source", "target", "weight", "jarak"])
edges_out.to_csv(OUT_DIR / "edges.csv", index=False)

for m in MODELS:
    pd.DataFrame(EMB[m][SEED0], index=nodes.gc.values).to_csv(OUT_DIR / f"embedding_{m}.csv")


np.savez(OUT_DIR/'split.npz', positive=POS_TEST, negative=NEG_TEST)
orig = Path("hasil_topik5")
prior = pd.read_csv(orig/'metrik_per_seed.csv')
delta = EVAL.set_index(['model','seed']).sort_index() - prior.set_index(['model','seed']).sort_index()
delta.to_csv(OUT_DIR/'delta_vs_historical.csv')
old_nodes = pd.read_csv(orig/'nodes.csv')
old_edges = pd.read_csv(orig/'edges.csv')
def pairs(df):
    return set(zip(df.source,df.target))
summary = dict(historical_id='devika-legacy-38-concepts', experiment_id=OUT.name+'/legacy',
               input_status='candidate Glottolog 5.4, historical environment unknown',
               nodes=len(nodes), edges=len(edges_out), concepts=len(concepts),
               node_order_match=nodes.gc.tolist()==old_nodes.gc.tolist(),
               edge_symmetric_difference=len(pairs(old_edges)^pairs(edges_out)),
               invalid_negatives=int(sum(C_SHARED[i,j]<20 for i,j in NEG_TEST)),
               candidates=len(ANOM), seed0_cluster_id_matches={m:int((nodes_out['klaster_'+m]==old_nodes['klaster_'+m]).sum()) for m in MODELS},
               max_abs_deltas=delta.abs().max().to_dict())
save(OUT_DIR/'reconstruction.json',summary)
print(summary)
