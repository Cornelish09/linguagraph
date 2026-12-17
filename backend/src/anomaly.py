"""Label-free continuous scores and distinct post-hoc reference diagnostics."""
from collections import Counter
import numpy as np
from scipy.stats import spearmanr
from sklearn.preprocessing import normalize
from sklearn.metrics import normalized_mutual_info_score,adjusted_rand_score
from sklearn.neighbors import LocalOutlierFactor
from sklearn.ensemble import IsolationForest
from .common import CFG

def ranking(scores):
    ix=np.argsort(-scores,kind='stable')
    return 1+np.argsort(ix)

def detect(X,seed):
    lof=LocalOutlierFactor(n_neighbors=CFG['lof'],algorithm='brute').fit(X)
    forest=IsolationForest(n_estimators=CFG['trees'],random_state=seed,n_jobs=1).fit(X)
    return {'lof':-lof.negative_outlier_factor_,'iforest':-forest.score_samples(X)}

def stability(a,b):
    result=dict(ari=adjusted_rand_score(a['labels'],b['labels']))
    for det in ('lof','iforest'):
        x,y=a[det],b[det]
        result[det+'_rho']=spearmanr(x,y).statistic
        for cut in [1,5,10]:
            k=int(np.ceil(cut*len(x)/100))
            p,q=ranking(x)<=k,ranking(y)<=k
            result[f'{det}_j{cut}']=(p&q).sum()/(p|q).sum()
    return result

def external(paths,pred,depth=3):
    y=np.array([' > '.join(p[:depth]) if len(p)>depth else '' for p in paths])
    sizes=Counter(y)
    ok=np.array([bool(g) and sizes[g]>=5 for g in y])
    return dict(depth=depth,n=ok.sum(),groups=len(set(y[ok])),
        nmi=normalized_mutual_info_score(y[ok],pred[ok]),ari=adjusted_rand_score(y[ok],pred[ok])),y,ok

def discrepancy(X,labels,ok):
    groups=sorted(set(labels[ok]))
    sums=np.array([X[labels==g].sum(0) for g in groups])
    result=[]
    for i in np.flatnonzero(ok):
        j=groups.index(labels[i])
        center=sums.copy()
        center[j]-=X[i]
        if np.any(np.linalg.norm(center,axis=1)<1e-12):continue
        d=1-normalize(center)@X[i]
        own=d[j]
        d[j]=np.inf
        other=d.min()
        result.append(dict(index=i,reference=labels[i],other=groups[d.argmin()],
                           margin=(other-own)/max(own,other,1e-12)))
    return result
