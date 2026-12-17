"""LDND over common concepts, equal weight per meaning pair, Cartesian synonym means."""
import numpy as np
from rapidfuzz.process import cdist
from rapidfuzz.distance import Levenshtein
from scipy.stats import spearmanr
from .common import CFG, OUT, check, load, table, save
from .data import tokens

def variant(name):
    base={'subset':'main','omit':'main','held':'main'}.get(name,name)
    obj=load(OUT/'data'/(base+'.json'))
    g=obj['grid']
    if name in ('subset','held'):
        keep=[k for k in range(len(obj['core'])) if (k%5==4)==(name=='held')]
        obj['core']=[obj['core'][k] for k in keep]
        obj['grid']=[[row[k] for k in keep] for row in g]
    if name=='omit':
        rng=np.random.default_rng(42)
        for row in g:
            for i in range(len(row)):
                if rng.random()<.1:row[i]=[]
    return obj

def matrices(grid,minimum):
    # A lossless alphabet recoding allows RapidFuzz to operate on ASJP positions.
    n,m=len(grid),len(grid[0])
    alphabet=sorted({t for row in grid for cell in row for w in cell for t in w['tokens']})
    codes={t:chr(i+256) for i,t in enumerate(alphabet)}
    blocks=[]
    for col in zip(*grid):
        strings=[''.join(codes[t] for t in w['tokens']) for cell in col for w in cell]
        size=np.array([len(cell) for cell in col])
        rows=np.flatnonzero(size)
        blocks.append((strings,rows,size[rows],np.cumsum(size)[rows]-size[rows]))
    total=np.zeros((n,n))
    den=np.zeros_like(total)
    shared=np.zeros((n,n),dtype=np.int16)
    for k,(a,ix,na,start) in enumerate(blocks):
        if not len(ix):continue
        for j in range(k,m):
            b,iy,nb,stop=blocks[j]
            if not len(iy):continue
            # Both meanings must exist on both nodes for an off-diagonal term.
            ii,ia,ib=np.intersect1d(ix,iy,assume_unique=True,return_indices=True)
            if len(ii)<2:continue
            d=cdist(a,b,scorer=Levenshtein.normalized_distance,dtype=np.float64)
            d=np.add.reduceat(np.add.reduceat(d,start,axis=0),stop,axis=1)
            d/=na[:,None]*nb
            pair=np.ix_(ii,ii)
            d=d[np.ix_(ia,ib)]
            if k==j:
                total[pair]+=d
                shared[pair]+=1
            else:
                den[pair]+=d+d.T
    # shared diagonal includes even concepts observed on a single node
    np.fill_diagonal(shared,[sum(bool(x) for x in row) for row in grid])
    with np.errstate(divide='ignore',invalid='ignore'):
        ldn=total/shared
        divisor=den/(shared*(shared-1))
        distance=ldn/divisor
    valid=(shared>=minimum)&(divisor>0)&np.isfinite(distance)
    np.fill_diagonal(valid,False)
    for arr in (distance,ldn):
        arr[~valid]=np.nan
        np.fill_diagonal(arr,0)
    return dict(ldn=ldn,distance=distance,valid=valid,shared=shared,denominator=divisor)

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


def independent(a,b,minimum):
    common=[i for i,x in enumerate(a) if x and b[i]]
    def cost(i,j):
        return np.mean([_py_norm_lev(x['tokens'],y['tokens']) for x in a[i] for y in b[j]])
    if len(common)<max(2,minimum):return np.nan
    den=np.mean([cost(i,j) for i in common for j in common if i!=j])
    return np.mean([cost(i,i) for i in common])/den if den else np.nan

def gate(result,grid,minimum):
    D,V,S=[result[k] for k in ('distance','valid','shared')]
    check(np.array_equal(V,V.T) and np.allclose(D,D.T,equal_nan=True),'symmetry')
    check(np.all(D.diagonal()==0) and np.all(np.isfinite(D[V])) and np.all(D[V]>=0),'range')
    check(np.all(S[V]>=minimum) and V.any(),'coverage')
    if minimum==CFG['min_shared']:
        check(np.all(V.sum(1)>=max(CFG['graph_k'])),'insufficient peers for graph')
    checks=[]
    for i,j in [(0,1),(4,8),(27,103),np.unravel_index(np.nanargmax(D),D.shape)]:
        ans=independent(grid[i],grid[j],minimum)
        check(np.isclose(ans,D[i,j],atol=1e-11,rtol=0,equal_nan=True),'independent LDND')
        checks.append([int(i),int(j),float(ans) if np.isfinite(ans) else None])
    return checks

def compare(a,b):
    ok=np.triu(np.isfinite(a)&np.isfinite(b),1)
    def nearest(z):
        x=np.where(np.isfinite(z),z,np.inf)
        np.fill_diagonal(x,np.inf)
        return x.argmin(1)
    return dict(common=int(ok.sum()),mad=float(np.mean(abs(a[ok]-b[ok]))),
        spearman=float(spearmanr(a[ok],b[ok]).statistic),nearest_changed=int(np.sum(nearest(a)!=nearest(b))))

def run():
    out=OUT/'distance'
    rows=[]
    legacy=np.load(OUT/'legacy/distances.npz')['distance']
    legacy[~np.isfinite(legacy)]=np.nan
    matrices_by_name={'legacy':legacy}
    ids={'legacy':variant('legacy38')['ids']}
    for name in ['legacy38','mapping40','clean40','main','first','loans','subset','omit','held']:
        obj=variant(name)
        ids[name]=obj['ids']
        path=out/(name+'.npz')
        minimum=4 if name=='held' else CFG['min_shared']
        if not path.exists():
            res=matrices(obj['grid'],minimum)
            np.savez_compressed(path,**res)
        else:res=dict(np.load(path))
        checks=gate(res,obj['grid'],minimum)
        save(out/(name+'_validation.json'),checks)
        matrices_by_name[name]=res['distance']
        if name=='main':matrices_by_name['ldn']=res['ldn']; ids['ldn']=obj['ids']
        print('validated',name,flush=True)
    for key,d in matrices_by_name.items():
        x=d[np.triu(np.isfinite(d),1)]
        val=d[ids[key].index('RIKOU'),ids[key].index('LOLE')] if {'RIKOU','LOLE'}<=set(ids[key]) else np.nan
        rows.append(dict(name=key,n=len(d),pairs=len(x),mean=x.mean(),minimum=x.min(),
            median=np.median(x),maximum=x.max(),above_one=(x>1).sum(),rikou_lole=val))
    table(out/'distribution.csv',rows)
    comparisons=[]
    for a,b in [('legacy','legacy38'),('legacy38','mapping40'),('mapping40','clean40'),('legacy','clean40'),
                ('clean40','main'),('legacy','main')]+[('main',x) for x in ['first','loans','subset','omit','ldn']]:
        common=sorted(set(ids[a])&set(ids[b]))
        def align(k):
            order=[ids[k].index(i) for i in common]
            return matrices_by_name[k][np.ix_(order,order)]
        comparisons.append(dict(before=a,after=b,n=len(common),**compare(align(a),align(b))))
    table(out/'comparison.csv',comparisons)
