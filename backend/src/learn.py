"""Frozen graph protocols. Only lexical features and graph structure reach the encoders."""
import time
import numpy as np
import networkx as nx
import psutil
from scipy.stats import spearmanr
from sklearn.metrics import roc_auc_score,average_precision_score
from sklearn.preprocessing import normalize
from .common import CFG,OUT,check,save,load,table
from .distance import variant
from .features import features
from .graph import split
from .baselines import SDNE,embed_node2vec,embed_grarep,gradient_check
from .neural import fit,mean_matrix

PRIMARY=['GraphSAGE','FeatureOnly','FixedMean','Lexical','Node2Vec','GraRep','SDNE']
PROBES=['subset','omit','alt_k','ldn','two_layers']
NEURAL={'GraphSAGE','FeatureOnly'}

def graph(name):
    return dict(np.load(OUT/'graph'/((name if name not in ['two_layers'] else 'main')+'.npz')))

def scores(sim,sp):
    pos,neg=sp['test_pos'],sp['test_neg']
    values=np.concatenate([sim[tuple(x.T)] for x in [pos,neg]])
    truth=np.repeat([1,0],[len(pos),len(neg)])
    return dict(auc=roc_auc_score(truth,values),ap=average_precision_score(truth,values),n_positive=len(pos),n_negative=len(neg))

def cosine(Z):
    X=normalize(Z)
    return X@X.T

def lexical_coords(X):
    # Exact isometry on this finite cohort to avoid a dense n x vocabulary matrix.
    K=(X@X.T).toarray().astype(float)
    s,U=np.linalg.eigh(K)
    return U*np.sqrt(np.maximum(0,s))

class MaskedSDNE(SDNE):
    def loss_grads(self,X,B,Lap,alpha,wd=0.0):
        return super().loss_grads(X,B*self.mask,Lap,alpha,wd)

def encode(model,W,valid,seed,X,raw,folder,negative,validation=None,epochs=None,depth=1):
    dim=CFG['dim']
    hist={}
    if model in NEURAL:
        Z,P,hist=fit(X,W,negative,seed,depth,model=='FeatureOnly',validation,epochs)
        np.savez(folder/'checkpoint.npz',*P)
    elif model=='Lexical':
        Z=raw
    elif model=='FixedMean':
        F=normalize(X[:,:dim])
        Z=normalize(F+mean_matrix(W)@F)
    elif model=='Node2Vec':
        Z=embed_node2vec(nx.from_numpy_array(W),dim,seed,**CFG['walk'])
    elif model=='GraRep':
        Z=embed_grarep(nx.from_numpy_array(W),dim,seed,**CFG['grarep'])
    elif model=='SDNE':
        options=CFG['sdne'].copy()
        net=MaskedSDNE(len(W),hidden=options.pop('hidden'),dim=dim,seed=seed)
        net.mask=valid
        hist['train_pre_update']=net.fit(W,**options)
        check(np.isfinite(hist['train_pre_update']).all(),'SDNE loss')
        Z=net.embed(W)
        np.savez(folder/'checkpoint.npz',*(net.W+net.b))
    else: raise KeyError(model)
    check(Z.shape==(len(W),len(W) if model=='Lexical' else dim) and np.isfinite(Z).all(),'invalid embedding')
    normalized=normalize(Z)
    var=normalized.var(0).sum()
    check(var>1e-5 and np.all(np.linalg.norm(Z,axis=1)>0),'collapse')
    sim=normalized@normalized.T
    local=(sim*(W>0)).sum(1)/(W>0).sum(1)
    return Z,hist,dict(variance=var,mean_cosine=sim[np.triu_indices(len(W),1)].mean(),
         neighbor_cosine=local.mean(),degree_local_rho=spearmanr(local,(W>0).sum(1)).statistic,
         effective_rank=np.linalg.matrix_rank(Z))

def gradient_audit():
    """Central differences over every weight/bias, including very small gradients."""
    rng=np.random.default_rng(0)
    S=rng.random((14,14))*(rng.random((14,14))<.3)
    S=np.triu(S,1)
    S=S+S.T
    net=SDNE(14,hidden=(9,7),dim=4,seed=0,dtype=np.float64)
    args=(S,np.where(S>0,4.,1.),np.diag(S.sum(1))-S,.3,CFG['sdne']['wd'])
    _,gw,gb=net.loss_grads(*args)
    numerical=[]
    analytic=[]
    for w,g in zip(net.W+net.b,gw+gb):
        for ix in np.ndindex(w.shape):
            before=w[ix]
            w[ix]=before+1e-6
            plus=net.loss_grads(*args)[0]
            w[ix]=before-1e-6
            minus=net.loss_grads(*args)[0]
            w[ix]=before
            numerical.append((plus-minus)/2e-6)
            analytic.append(g[ix])
    np.testing.assert_allclose(numerical,analytic,atol=1e-8,rtol=1e-4)
    return dict(n=len(analytic),max_absolute=np.max(np.abs(np.subtract(analytic,numerical))),
                sampled_relative=gradient_check(wd=CFG['sdne']['wd']),wd=CFG['sdne']['wd'])

def run():
    out=OUT/'learn'
    error=gradient_audit()
    print(error,flush=True)
    rows=[]
    for variant_name in ['main']+PROBES:
        label=variant_name if variant_name in ('subset','omit') else 'main'
        folder=out/label
        folder.mkdir(exist_ok=True)
        if not (folder/'raw.npy').exists():
            sparse,X=features(variant(label),folder)
            np.save(folder/'raw.npy',lexical_coords(sparse))
        X=np.load(folder/'projection.npz')['features']
        raw=np.load(folder/'raw.npy')
        g=graph(variant_name)
        W,V=g['weights'],g['valid']
        base=out/variant_name
        base.mkdir(exist_ok=True)
        for seed in CFG['seeds'] if variant_name=='main' else [0]:
            sp=split(W,V,seed)
            np.savez_compressed(base/f'split_{seed}.npz',**sp)
            train=sp['train']
            if variant_name=='main':
                A=(train>0).astype(float)
                for model,sim in [('CommonNeighbors',A@A),('AdamicAdar',(A/np.log(np.maximum(A.sum(1),2)))@A)]:
                    rows.append(dict(variant=variant_name,seed=seed,model=model,**scores(sim,sp)))
            for model in PRIMARY if variant_name=='main' else ['GraphSAGE']:
                if seed and model in ('Lexical','FixedMean'):
                    # Only fixed mean changes across held-out graphs. Full embeddings are shared.
                    if model=='Lexical':
                        rows.append(dict(variant='main',seed=seed,model=model,**scores(cosine(raw),sp)))
                        continue
                epochs=None
                for phase in ['train','full']:
                    if seed and model=='FixedMean' and phase=='full':continue
                    dest=base/f'{model}-{seed}'/phase
                    dest.mkdir(parents=True,exist_ok=True)
                    record=dest/'metrics.json'
                    if record.exists():
                        info=load(record)
                    else:
                        held=phase=='train'
                        if held: negative=sp['train_neg']
                        else:
                            pairs=np.argwhere(np.triu((W==0)&V,1))
                            negative=np.random.default_rng(seed+70).permutation(pairs)[:np.count_nonzero(W)//2]
                            if model in NEURAL:np.save(dest/'negative.npy',negative)
                        start=time.perf_counter()
                        Z,hist,diag=encode(model,train if held else W,V,seed,X,raw,dest,
                            negative,(sp['val_pos'],sp['val_neg']) if held else None,
                            epochs,2 if variant_name=='two_layers' else 1)
                        runtime=time.perf_counter()-start
                        np.save(dest/'embedding.npy',Z)
                        if hist:save(dest/'history.json',hist)
                        info=dict(variant=variant_name,model=model,seed=seed,phase=phase,
                            seconds=runtime,rss_bytes=psutil.Process().memory_info().rss,selected=hist.get('selected'),**diag)
                        if held:info.update(scores(cosine(Z),sp))
                        save(record,info)
                    if phase=='train':
                        epochs=info['selected']
                        rows.append({k:info[k] for k in ['variant','seed','model','auc','ap','n_positive','n_negative']})
                print(variant_name,seed,model,phase,flush=True)
                if variant_name=='main' and seed==0 and model=='GraphSAGE':
                    save(out/'pilot.json',dict(full=info,sdne_gradient_error=error,
                         available_bytes=psutil.virtual_memory().available,plan='CPU, 3 primary seeds, 5 single-factor probes'))
    table(out/'link.csv',rows)
    diagkeys='variant model seed phase seconds rss_bytes selected variance mean_cosine neighbor_cosine degree_local_rho effective_rank'.split()
    table(out/'diagnostics.csv',({k:item[k] for k in diagkeys} for item in
            (load(p) for p in sorted(out.glob('*/*/*/metrics.json')))))
