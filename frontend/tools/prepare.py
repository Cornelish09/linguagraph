"""Offline frontend adapter. Never imports the training pipeline or writes to backend."""
import csv, hashlib, json, os, shutil
from pathlib import Path
os.environ['OPENBLAS_NUM_THREADS']='1'
import numpy as np
import networkx as nx
import jsonschema

root=Path(__file__).resolve().parents[1]
experiment='linguagraph-v1-001'
src=root.parent/'backend'/'experiments'/experiment
out=root/'public'/experiment
out.mkdir(parents=True,exist_ok=True)
def load(p):
    return json.loads(p.read_bytes())
def sha(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()
def write(name,x):
    (out/name).write_text(json.dumps(x,allow_nan=False,ensure_ascii=False,separators=(',',':')),encoding='utf8')
def check(ok,reason):
    if not ok:raise ValueError(reason)

manifest=load(src/'export/manifest.json')
check(manifest['experiment_id']==experiment and manifest['schema_version']==2,'version')
for stage,info in load(src/'checkpoints.json').items():
    if stage not in ['learn','analysis','export','graph','distance','data']:continue
    for path,digest in info['files'].items():
        check(sha(src/stage/path)==digest,path)
schema=load(src/'export/schema.json')
jsonschema.validate(manifest,schema)
for key,r in manifest['resources'].items():
    path=src/'export'/r['path']
    check(sha(path)==r['sha256'],key)
    jsonschema.validate(load(path),schema['$defs'][key])
    shutil.copyfile(path,out/path.name)
for name in ['schema.json','manifest.json']:
    shutil.copyfile(src/'export'/name,out/name)
nodes=load(out/'nodes.json')
edges=load(out/'edges.json')
n=len(nodes)
g=nx.Graph()
g.add_nodes_from(range(n))
g.add_weighted_edges_from((e['source'],e['target'],e['weight']) for e in edges)
pos=nx.spring_layout(g,dim=3,iterations=145,seed=42)
p=np.array([pos[i] for i in range(n)])
def pca(z):
    x=z-z.mean(0)
    u,s,v=np.linalg.svd(x,full_matrices=False)
    axis=v[:3]
    sign=np.sign(axis[np.arange(3),abs(axis).argmax(1)])
    return (x@axis.T)*sign,((s[:3]**2)/(s**2).sum())
loc,_=pca(p)
write('layout.json',loc.round(6).tolist())
cfg=load(src/'config.json')
check(cfg['experiment_id']==experiment,'config')
write('config.json',cfg)
runs={}
for row in load(out/'metrics.json')['clustering']:
    if row['variant']!='main' or row['model']=='UPGMA':continue
    run=row['run']
    name=run.removeprefix('main-')
    folder=src/'learn/main'/name
    z=np.load(folder/'full/embedding.npy').astype(float)
    check(z.shape[0]==n and np.isfinite(z).all(),run)
    coord,var=pca(z)
    item=dict(points=coord.round(8).tolist(),variance=var.tolist(),dimensions=z.shape[1],source=sha(folder/'full/embedding.npy'))
    runs[run]=dict(dim=z.shape[1],variance=var.tolist(),source=item['source'])
    if row['model']=='GraphSAGE':
        hist={f:load(folder/f/'history.json') for f in ['train','full']}
        w=np.load(folder/'full/checkpoint.npz')
        x=np.load(src/'learn/main/projection.npz')['features'].astype(float)
        a=(np.load(src/'graph/main.npz')['weights']>0).astype(float)
        m=(a/a.sum(1,keepdims=True))@x
        self_proj=x@w['arr_0']
        agg=m@w['arr_1']
        h=np.tanh(self_proj+agg+w['arr_2'])
        actual=h/np.sqrt((h*h).sum(1,keepdims=True)+1e-12)
        np.testing.assert_allclose(actual,z,rtol=0,atol=1e-10)
        write('neural-'+str(row['seed'])+'.json',dict(history=hist,self=self_proj.round(9).tolist(),
            bias=w['arr_2'].tolist(),weights=w['arr_1'].round(10).tolist(),embedding=z.round(9).tolist()))
        if row['seed']==0:write('features.json',x.round(10).tolist())
    write(run+'.json',item)

ldn=np.load(src/'distance/main.npz')['ldn'][np.triu_indices(n,1)]
write('ldn.json',[float(v) if np.isfinite(v) else None for v in ldn])
with (src/'analysis/reference_only.csv').open(encoding='utf8') as f:
    reference=[dict(run=r['run'],index=int(r['index']),reference=r['reference'],other=r['other'],
        margin=float(r['margin']),low=r['bottom_05']=='True') for r in csv.DictReader(f)]
write('reference.json',reference)
write('catalog.json',dict(experiment_id=experiment,runs=runs,files={p.name:sha(p) for p in sorted(out.glob('*.json')) if p.name!='catalog.json'}))
print(experiment,n,len(edges),len(runs),'PCA projections, full GraphSAGE states verified')
