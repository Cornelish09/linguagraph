from collections import Counter
from statistics import mean
from rapidfuzz.distance import Levenshtein
import numpy as np

def modes(grid,core,clusters):
    """Support = number of observed varieties using the form among retained synonyms."""
    for label in sorted(set(clusters)):
        members=np.flatnonzero(clusters==label)
        for k,pid in enumerate(core):
            cells=[grid[i][k] for i in members if grid[i][k]]
            freq=Counter(form for cell in cells for form in sorted({w['form'] for w in cell}))
            highest=max(freq.values(),default=0)
            winners=sorted(x for x,count in freq.items() if count==highest)
            yield dict(cluster=label,parameter=pid,size=len(members),observed=len(cells),
                missing=len(members)-len(cells),support=highest,proportion=highest/len(cells) if cells else None,
                tied=len(winners)>1,modes=' | '.join(winners))

def cards(obj,meta,ranks,W,res,top):
    grid,core=obj['grid'],obj['core']
    ids=obj['ids']
    for i,name in enumerate(ids):
        votes={m:int(sum(r[i]<=top for r in rr)) for m,rr in ranks.items()}
        if not any(votes.values()):continue
        neighbors=sorted(np.flatnonzero(W[i]>0),key=lambda j:(res['distance'][i,j],ids[j]))
        peers=[]
        for j in neighbors[:3]:
            comparison=[]
            for k,c in enumerate(core):
                a,b=grid[i][k],grid[j][k]
                dist=mean(Levenshtein.normalized_distance(x['tokens'],y['tokens']) for x in a for y in b) if a and b else None
                comparison.append(dict(parameter=c,ldn=dist,left=[x['id'] for x in a],right=[y['id'] for y in b]))
            peers.append(dict(index=int(j),id=ids[j],distance=res['distance'][i,j],
                shared=int(res['shared'][i,j]),comparison=comparison))
        yield dict(index=i,id=name,gc=meta[i]['gc'],coverage=meta[i]['coverage'],
            missing=[c for c,x in zip(core,grid[i]) if not x],neighbors=[int(x) for x in neighbors],
            comparisons=peers,seed_hits=votes,ranks={m:[int(a[i]) for a in rr] for m,rr in ranks.items()})
