"""Label-free topology screening. Stable order by ASJP ID, never by taxonomy."""
import networkx as nx
import numpy as np
from .common import CFG, OUT, check, load, table, save

def build(D, ids, k, mode, bridge=False):
    n=len(ids)
    check(mode in ('union','mutual') and len(set(ids))==n,'mode/IDs')
    keys=np.argsort(np.argsort(ids))
    d=np.where(np.isfinite(D),D,np.inf)
    np.fill_diagonal(d,np.inf)
    near=np.lexsort((np.broadcast_to(keys,d.shape),d),axis=1)[:,:k]
    radius=d[np.arange(n),near[:,-1]]
    sigma=np.median(radius)
    check(np.all(np.isfinite(radius)) and sigma>0,'not enough valid neighbors')
    directed=np.zeros_like(d,bool)
    directed[np.arange(n)[:,None],near]=True
    A=directed|directed.T if mode=='union' else directed&directed.T
    added=np.zeros_like(A)
    if bridge:
        comps=nx.number_connected_components(nx.from_numpy_array(A))
        if comps>1:
            uf=nx.utils.UnionFind(range(n))
            for i,j in zip(*np.where(np.triu(A,1))):uf.union(i,j)
            i,j=np.where(np.triu(np.isfinite(d)&~A,1))
            for z in np.lexsort((np.maximum(keys[i],keys[j]),np.minimum(keys[i],keys[j]),d[i,j])):
                a,b=i[z],j[z]
                if uf[a]!=uf[b]:
                    uf.union(a,b)
                    added[a,b]=added[b,a]=True
                    comps-=1
                    if comps==1:break
    A |= added
    check(np.all(np.isfinite(d[A])),'invalid pair')
    W=np.zeros_like(d)
    W[A]=np.maximum(np.exp(-(d[A]/sigma)**2),1e-12)
    return W,added,sigma

def matrix(name):
    file='main' if name=='ldn' else name
    obj=np.load(OUT/'distance'/(file+'.npz'))
    return obj['ldn' if name=='ldn' else 'distance']

def jaccard(a,b):
    return np.count_nonzero(a&b)/np.count_nonzero(a|b)

def run():
    out=OUT/'graph'
    ids=load(OUT/'data/main.json')['ids']
    d=matrix('main')
    sub=matrix('subset')
    rows=[]
    for mode in ('union','mutual'):
        for k in CFG['graph_k']:
            for bridge in (False,True):
                w,extra,sigma=build(d,ids,k,mode,bridge)
                ws=build(sub,ids,k,mode,bridge)[0]
                graph=nx.from_numpy_array(w)
                deg=(w>0).sum(1)
                rows.append(dict(k=k,mode=mode,bridge=bridge,sigma=sigma,n=len(ids),
                    edges=graph.number_of_edges(),components=nx.number_connected_components(graph),
                    isolates=nx.number_of_isolates(graph),density=nx.density(graph),min_degree=deg.min(),
                    median=np.median(deg),mean=deg.mean(),p95=np.percentile(deg,95),max_degree=deg.max(),
                    hub_ratio=deg.max()/deg.mean(),added=extra.sum()//2,
                    stability=jaccard(w>0,ws>0)))
    table(out/'screen.csv',rows)
    eligible=[r for r in rows if not r['bridge'] and r['components']==1 and r['min_degree']>=5 and r['density']<=.06]
    best=min(eligible,key=lambda r:(-r['stability'],r['edges'],r['k'])) if eligible else min(
        (r for r in rows if r['bridge'] and r['components']==1),key=lambda r:(r['added'],r['isolates'],-r['stability']))
    save(out/'choice.json',dict(rule=CFG['selection'],choice=best))
    print(best)
    k=best['k']
    alternative=k+5 if k<30 else k-5
    for name in ['main','subset','alt_k','omit','ldn']:
        D=matrix('main' if name=='alt_k' else name)
        args=(alternative if name=='alt_k' else k,best['mode'])
        W,B,s=build(D,ids,*args,True)
        check(nx.is_connected(nx.from_numpy_array(W)),name)
        if name=='main':
            p=np.random.default_rng(77).permutation(len(ids))
            perm=build(d[np.ix_(p,p)],np.array(ids)[p],*args,True)[0]
            check(np.array_equal(perm,W[np.ix_(p,p)]),'permutation failure')
        np.savez(out/(name+'.npz'),weights=W,bridge=B,k=args[0],sigma=s,valid=np.isfinite(D)&~np.eye(len(D),dtype=bool))
        table(out/(name+'_edges.csv'),(dict(source=i,target=j,distance=D[i,j],weight=W[i,j],bridge=B[i,j])
             for i,j in zip(*np.where(np.triu(W>0,1)))))

def split(W,valid,seed):
    """Hold out disjoint positives and matched-count negatives. Never sample invalid links."""
    rng=np.random.default_rng(seed+42)
    G=nx.from_numpy_array(W)
    tree=nx.maximum_spanning_tree(G)
    reserved=nx.to_numpy_array(tree,nodelist=range(len(W)))>0
    pos=rng.permutation(np.argwhere(np.triu((W>0)&~reserved,1)))
    neg=rng.permutation(np.argwhere(np.triu((W==0)&valid,1)))
    a,b=[round(G.number_of_edges()*CFG['split'][s]) for s in ['test','val']]
    check(len(pos)>=a+b and len(neg)>=G.number_of_edges(),'split size')
    train=W.copy()
    i,j=pos[:a+b].T
    train[i,j]=train[j,i]=0
    check(nx.is_connected(nx.from_numpy_array(train)),'split disconnected')
    return dict(train=train,test_pos=pos[:a],test_neg=neg[:a],val_pos=pos[a:a+b],
                val_neg=neg[a:a+b],train_neg=neg[a+b:a+b+np.count_nonzero(train)//2])
