"""Full batch mean GraphSAGE and a matched self-only control with manual differentiation."""
import numpy as np
from scipy.special import expit
from scipy.sparse import csr_matrix
from .common import CFG,check

def mean_matrix(W):
    adj=(W>0).astype(np.float64)
    return csr_matrix(adj/np.maximum(1,adj.sum(axis=1,keepdims=True)))

def initialize(dim,depth,seed):
    rng=np.random.default_rng(seed)
    params=[]
    for _ in range(depth):
        params.extend([rng.normal(0,1/np.sqrt(dim),(dim,CFG['dim'])) for j in range(2)])
        params.append(np.zeros(CFG['dim']))
        dim=CFG['dim']
    return params

def forward(X,A,params,self_only):
    caches=[]
    for i in range(0,len(params),3):
        ws,wn,b=params[i:i+3]
        # Control: same parameters, second channel sees only unsigned local features.
        neigh=np.abs(X) if self_only else A@X
        H=np.tanh(X@ws+neigh@wn+b)
        caches.append((X,neigh,H))
        X=H
    scale=np.sqrt((X*X).sum(1,keepdims=True)+1e-12)
    return X/scale,scale,caches

def objective(z,pos,neg):
    pairs=np.vstack([pos,neg])
    i,j=pairs.T
    labels=np.arange(len(i))<len(pos)
    t=CFG['neural']['temperature']
    scores=t*(z[i]*z[j]).sum(1)
    loss=np.mean(np.logaddexp(0,scores)-scores*labels)
    edge_grad=csr_matrix(((expit(scores)-labels)*t/len(i),(i,j)),shape=(len(z),len(z)))
    return loss,(edge_grad+edge_grad.T)@z

def backward(X,A,params,pos,neg,self_only=False):
    z,scale,cache=forward(X,A,params,self_only)
    loss,g=objective(z,pos,neg)
    g=(g-z*(z*g).sum(1,keepdims=True))/scale
    grads=[None]*len(params)
    wd=CFG['neural']['l2']
    for level in reversed(range(len(cache))):
        i=3*level
        x,m,h=cache[level]
        ws,wn=params[i:i+2]
        g=g*(1-h*h)
        grads[i:i+3]=[x.T@g+wd*ws,m.T@g+wd*wn,g.sum(0)]
        loss+=.5*wd*((ws*ws).sum()+(wn*wn).sum())
        if level:
            gm=g@wn.T
            g=g@ws.T+(np.sign(x)*gm if self_only else A.T@gm)
    return loss,grads

def fit(X,W,negative,seed,depth=1,self_only=False,validation=None,epochs=None):
    cfg=CFG['neural']
    A=mean_matrix(W)
    X=X.astype(float)
    pos=np.argwhere(np.triu(W>0,1))
    check(len(negative)==len(pos) and not W[tuple(negative.T)].any(),'incorrect corruption set')
    params=initialize(X.shape[1],depth,seed)
    initial=[w.copy() for w in params]
    m,v=([np.zeros_like(w) for w in params] for _ in range(2))
    hist=[]
    best=np.inf
    selected=0
    for step in range(1,(epochs or cfg['max_epochs'])+1):
        loss,grads=backward(X,A,params,pos,negative,self_only)
        grad_norm=np.sqrt(sum((g*g).sum() for g in grads))
        check(np.isfinite(loss+grad_norm) and grad_norm>0,'training divergence')
        for i,(w,g) in enumerate(zip(params,grads)):
            m[i]=.9*m[i]+.1*g
            v[i]=.999*v[i]+.001*g*g
            w-=cfg['lr']*(m[i]/(1-.9**step))/(np.sqrt(v[i]/(1-.999**step))+1e-8)
        z=forward(X,A,params,self_only)[0]
        score=objective(z,*validation)[0] if validation is not None else None
        hist.append(dict(epoch=step,train_pre_update=loss,val_post_update=score,grad=grad_norm))
        if score is None or score<best-1e-6:
            best=score
            selected=step
            checkpoint=[w.copy() for w in params]
        elif step-selected>=cfg['patience']:break
    z=forward(X,A,checkpoint,self_only)[0]
    updates=[float(np.linalg.norm(w-o)) for w,o in zip(checkpoint,initial)]
    check(min(updates)>0 and np.isfinite(z).all() and z.var(0).sum()>1e-4,'collapsed/frozen')
    return z,checkpoint,dict(selected=selected,history=hist,updates=updates)
