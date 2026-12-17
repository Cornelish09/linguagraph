"""Fit internal analyses first. Read reference labels only after predictions freeze."""
from itertools import combinations
import pandas as pd
import numpy as np
from sklearn.preprocessing import normalize
from scipy.stats import spearmanr
from .common import CFG,OUT,table,load,save,check,sha
from .learn import graph,PRIMARY,PROBES
from .graph import matrix
from .anomaly import detect,ranking,stability,external,discrepancy
from .clustering import cluster

def run():
    out=OUT/'analysis'
    data=load(OUT/'data/main.json')
    ids=data['ids']
    n=len(ids)
    k=int(np.ceil(CFG['top_fraction']*n))
    runs={}
    internal=[]
    cuts=[]
    sweep=[]
    links=pd.read_csv(OUT/'learn/link.csv')
    diagnostics=pd.read_csv(OUT/'learn/diagnostics.csv')
    for path in sorted((OUT/'learn').glob('*/*/full/embedding.npy')):
        info=load(path.with_name('metrics.json'))
        name,model,seed=[info[a] for a in ('variant','model','seed')]
        run=f'{name}-{model}-{seed}'
        X=normalize(np.load(path).astype(float))
        y,stats,curve=cluster(X)
        tag=dict(run=run,variant=name,model=model,seed=seed)
        internal.append({**tag,**stats})
        sweep.extend(dict(run=run,**a) for a in curve)
        scores=detect(X,seed)
        rec=dict(labels=y,**scores)
        runs[run]=rec
        W=graph(name)['weights']
        mask=OUT/'learn'/(name if name in ('omit','subset') else 'main')/'projection.npz'
        coverage=np.load(mask)['mask'].mean(1)
        for det,values in scores.items():
            check(np.isfinite(values).all(),det)
            ranks=ranking(values)
            rec[det+'_rank']=ranks
            for frac in [.01,.05,.1]:
                m=int(np.ceil(n*frac))
                cuts.append(dict(**tag,detector=det,fraction=frac,top=m,score_cutoff=values[ranks==m][0],
                    coverage_rho=spearmanr(values,coverage).statistic,degree_rho=spearmanr(values,(W>0).sum(1)).statistic,
                    candidate_mean_coverage=coverage[ranks<=m].mean(),mean_coverage=coverage.mean()))
        if name=='subset':
            held=matrix('held')
            ok=np.triu(np.isfinite(held),1)
            sub=matrix('subset')
            ok &= np.isfinite(sub)
            save(out/'held.json',dict(n_pairs=ok.sum(),n_nodes=np.any(ok|ok.T,axis=0).sum(),
                sage_rho=spearmanr((1-X@X.T)[ok],held[ok]).statistic,
                ldnd_rho=spearmanr(sub[ok],held[ok]).statistic,
                note='conditional on full cohort and screened topology settings, exploratory'))
    labels,stats,curve=cluster(D=matrix('main'))
    internal.append(dict(run='main-UPGMA-0',variant='main',model='UPGMA',seed=0,**stats))
    sweep.extend(dict(run='main-UPGMA-0',**a) for a in curve)
    runs['main-UPGMA-0']=dict(labels=labels)
    table(out/'sweep.csv',sweep)
    table(out/'thresholds.csv',cuts)
    predictions=[dict(run=run,index=i,id=ids[i],cluster=r['labels'][i],
        **{a:r[a][i] if a in r else None for a in ('lof','iforest','lof_rank','iforest_rank')})
        for run,r in runs.items() for i in range(n)]
    table(out/'predictions.csv',predictions)
    save(out/'freeze.json',dict(predictions_sha256=sha(out/'predictions.csv'),main='GraphSAGE',k=k))
    stable=[]
    for model in PRIMARY:
        names=[a for a in runs if a.startswith('main-'+model+'-')]
        for a,b in combinations(names,2):
            stable.append(dict(model=model,a=a,b=b,**stability(runs[a],runs[b])))
    a='main-GraphSAGE-0'
    for b in [x+'-GraphSAGE-0' for x in PROBES]+['main-FeatureOnly-0','main-FixedMean-0']:
        stable.append(dict(model='probe',a=a,b=b,**stability(runs[a],runs[b])))
    table(out/'stability.csv',stable)
    # Frozen assignment and ranking tables now exist. External labels are read only here.
    paths=[a['path'] for a in load(OUT/'data/metadata.json')]
    ext=[]
    ref=[]
    for tag in internal:
        run=tag['run']
        for depth in [3,4,5]:
            metrics,lab,ok=external(paths,runs[run]['labels'],depth)
            ext.append(dict(run=run,**metrics))
            if depth==3:
                tag.update(d3_n=metrics['n'],nmi=metrics['nmi'],ari=metrics['ari'])
                if tag['model']!='UPGMA' and tag['variant']=='main':
                    X=normalize(np.load(OUT/'learn/main'/f"{tag['model']}-{tag['seed']}"/'full/embedding.npy').astype(float))
                    disc=discrepancy(X,lab,ok)
                    cutoff=np.quantile([r['margin'] for r in disc],.05)
                    ref.extend(dict(run=run,id=ids[r['index']],**r,bottom_05=r['margin']<=cutoff) for r in disc)
    table(out/'external.csv',ext)
    table(out/'reference_only.csv',ref)
    table(out/'clustering.csv',internal)
    def aggregate(df,cols):
        grp=df[df.variant=='main'].groupby('model')
        agg=grp[cols].agg(['mean','std'])
        agg.columns=['_'.join(c) for c in agg.columns]
        return agg
    cdf=pd.DataFrame(internal)
    summary=aggregate(cdf,['k','silhouette','db','ch','nmi','ari']).join(aggregate(links,['auc','ap']),how='outer')
    runtime=diagnostics[(diagnostics.phase=='full')&(diagnostics.variant=='main')].groupby('model').seconds
    summary['full_seconds']=runtime.mean()
    summary['full_runs']=cdf[cdf.variant=='main'].groupby('model').size()
    summary['link_splits']=links[links.variant=='main'].groupby('model').size()
    summary.to_csv(out/'benchmark.csv')
    print(summary[['k_mean','silhouette_mean','ari_mean','auc_mean','ap_mean']])
