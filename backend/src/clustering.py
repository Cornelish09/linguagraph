"""Internal clustering. For incomplete distance data use observed-pair average linkage."""
import numpy as np
from scipy.cluster.hierarchy import linkage,fcluster
from scipy.spatial.distance import pdist,squareform
from sklearn.metrics import silhouette_score,davies_bouldin_score,calinski_harabasz_score
from .common import CFG,check

def available_linkage(D):
    n=len(D)
    finite=np.isfinite(D)
    sums=np.where(finite,D,0.)
    counts=finite.astype(int)
    idx=np.arange(n)
    sizes=np.ones(n,int)
    np.fill_diagonal(counts,0)
    merges=[]
    for t in range(n-1):
        avg=np.divide(sums,counts,out=np.full_like(D,np.inf),where=counts>0)
        i,j=np.unravel_index(avg.argmin(),avg.shape)
        check(np.isfinite(avg[i,j]),'no observed cross-cluster distance')
        merges.append([idx[i],idx[j],avg[i,j],sizes[i]+sizes[j]])
        for arr in (sums,counts):
            arr[i]+=arr[j]
            arr[:,i]=arr[i]
            arr[i,i]=0
            arr[j]=0
            arr[:,j]=0
        sizes[i]+=sizes[j]
        idx[i]=n+t
    return np.array(merges,float)

def observed_silhouette(D,y):
    groups=np.unique(y)
    means=np.full((len(D),len(groups)),np.inf)
    own=np.zeros(len(D))
    singleton=np.zeros(len(D),bool)
    for k,g in enumerate(groups):
        member=y==g
        block=D[:,member]
        count=np.isfinite(block).sum(1)-member.astype(int)
        means[:,k]=np.divide(np.nansum(block,axis=1),count,out=np.full(len(D),np.inf),where=count>0)
        own[member]=means[member,k]
        means[member,k]=np.inf
        singleton[member]=member.sum()==1
    other=means.min(1)
    eligible=np.isfinite(other)&np.isfinite(own)
    vals=np.zeros(len(D))
    vals[eligible]=((other-own)[eligible]/np.maximum(1e-12,np.maximum(own,other)[eligible]))
    return vals[eligible|singleton].mean(),int((eligible|singleton).sum())

def cluster(X=None,D=None):
    if X is None:
        Z=available_linkage(D)
    else:
        Z=linkage(X,'ward')
        D=squareform(pdist(X))
    curve=[]
    def scan(lo,hi):
        for k in range(lo,min(hi+1,len(D))):
            y=fcluster(Z,k,criterion='maxclust')
            if len(np.unique(y))<2:continue
            s,n=observed_silhouette(D,y) if X is None else (silhouette_score(D,y,metric='precomputed'),len(y))
            curve.append(dict(request=k,actual=len(np.unique(y)),silhouette=s,n=n))
    lo,hi=CFG['ward']
    scan(lo,hi)
    def winner():return max(curve,key=lambda a:(a['silhouette'],-a['request']))
    if winner()['request']==hi:scan(hi+1,2*hi)
    if winner()['request']==lo:scan(2,lo-1)
    best=winner()
    y=fcluster(Z,best['request'],criterion='maxclust')
    return y,dict(k=best['actual'],silhouette=best['silhouette'],sil_n=best['n'],
        boundary=best['request'] in (2,2*hi),
        db=davies_bouldin_score(X,y) if X is not None else None,
        ch=calinski_harabasz_score(X,y) if X is not None else None),curve
