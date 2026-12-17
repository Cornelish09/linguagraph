"""Version 2 static bundle. One manifest and relative, checksummed JSON resources."""
import json
import numpy as np
import pandas as pd
import jsonschema
from .common import OUT,CFG,load,save,read,table,sha,check
from .evidence import modes,cards
from .figures import plots

def records(frame):
    return json.loads(frame.to_json(orient='records',double_precision=15))

def schema():
    string={'type':'string','minLength':1}
    integer={'type':'integer','minimum':0}
    def obj(**props):
        return dict(type='object',required=list(props),properties=props)
    def many(row):
        return dict(type='array',minItems=1,items=row)
    metric={'type':['number','null']}
    resource=obj(path=dict(type='string',pattern='^[a-z]+[.]json$'),sha256=dict(type='string',pattern='^[0-9a-f]{64}$'))
    defs=dict(manifest=obj(schema_version={'const':2},experiment_id=string,status=string,model_runs=many(string),
        provenance=obj(asjp=obj(version=string,license=string),glottolog=obj(status=string,sha256=string)),
        counts=obj(nodes=integer,edges=integer,concepts=integer),limitations=many(string),
        resources=obj(**{k:resource for k in ['nodes','edges','pairs','predictions','evidence','forms','metrics']})),
        nodes=many(obj(index=integer,id=string,name=string,gc=string,coverage=integer,path=many(string))),
        edges=many(obj(source=integer,target=integer,weight={'type':'number'},distance={'type':'number'})),
        pairs=obj(order=string,distance=many(metric),shared=many(integer)),
        predictions=many(obj(run=string,index=integer,id=string,cluster=integer,lof=metric,iforest=metric,lof_rank=metric,iforest_rank=metric)),
        evidence=many(obj(index=integer,id=string,neighbors=many(integer),comparisons=many(obj(index=integer,
            shared=integer,comparison=many(obj(parameter=string,ldn=metric,left={'type':'array'},right={'type':'array'})))),
            ranks=obj(lof=many(integer),iforest=many(integer)))),
        forms=obj(mapping=many(obj(ID=string,Name=string)),grid=many(many({'type':'array','items':obj(id=string,form=string,tokens=many(string),source={'type':'string'})}))),
        metrics=obj(benchmark=many(obj(model=string,auc_mean=metric,ari_mean=metric)),stability=many(obj(model=string,ari=metric)),
            clustering=many(obj(run=string,k=integer)),link=many(obj(model=string,auc=metric,ap=metric))))
    return {'$schema':'https://json-schema.org/draft/2020-12/schema','$defs':defs,'$ref':'#/$defs/manifest'}

def validate(out):
    spec=load(out/'schema.json')
    m=load(out/'manifest.json')
    jsonschema.validate(m,spec)
    check(m['experiment_id']==OUT.name,'experiment')
    resources={}
    for key,info in m['resources'].items():
        f=out/info['path']
        check(sha(f)==info['sha256'],key)
        payload=load(f)
        jsonschema.validate(payload,spec['$defs'][key])
        resources[key]=payload
    n=m['counts']['nodes']
    nodes=resources['nodes']
    check(nodes==load(OUT/'data/metadata.json') and n==len(nodes),'metadata')
    check(resources['forms']['grid']==load(OUT/'data/main.json')['grid'],'forms')
    check(len(resources['forms']['mapping'])==m['counts']['concepts'],'concepts')
    d=np.load(OUT/'distance/main.npz')
    pairs=resources['pairs']
    ix=np.triu_indices(n,1)
    np.testing.assert_allclose(np.array(pairs['distance'],float),d['distance'][ix],equal_nan=True)
    np.testing.assert_array_equal(pairs['shared'],d['shared'][ix])
    W=np.load(OUT/'graph/main.npz')['weights']
    E=resources['edges']
    check(len(E)==m['counts']['edges']==np.count_nonzero(W)//2,'edge count')
    check(len({(a['source'],a['target']) for a in E})==len(E),'edge keys')
    for a in E:
        i,j=a['source'],a['target']
        check(i<j and W[i,j]>0 and np.isclose(a['weight'],W[i,j]) and np.isclose(a['distance'],d['distance'][i,j]),'edge')
    pred=resources['predictions']
    check(pred==records(pd.read_csv(OUT/'analysis/predictions.csv')),'prediction CSV')
    check(all(nodes[a['index']]['id']==a['id'] for a in pred),'identity')
    check(resources['metrics']['benchmark']==records(pd.read_csv(OUT/'analysis/benchmark.csv')),'benchmark')
    for card in resources['evidence']:
        i=card['index']
        check(nodes[i]['id']==card['id'] and set(card['neighbors'])==set(np.flatnonzero(W[i])),'evidence')
        for comp in card['comparisons']:
            check(comp['shared']==d['shared'][i,comp['index']],'shared')
            costs=[x['ldn'] for x in comp['comparison'] if x['ldn'] is not None]
            check(len(costs)==comp['shared'] and np.isclose(np.mean(costs),d['ldn'][i,comp['index']]),'lexical evidence')
    return m

def run():
    out=OUT/'export'
    src=OUT/'analysis'
    meta=load(OUT/'data/metadata.json')
    obj=load(OUT/'data/main.json')
    pred=pd.read_csv(src/'predictions.csv')
    sage=pred[pred.run.str.startswith('main-GraphSAGE-')]
    ranks={key:[sage[sage.run==f'main-GraphSAGE-{seed}'][key+'_rank'].to_numpy() for seed in CFG['seeds']]
           for key in ('lof','iforest')}
    top=load(src/'freeze.json')['k']
    labels=sage[sage.run=='main-GraphSAGE-0'].cluster.to_numpy()
    table(out/'modes.csv',modes(obj['grid'],obj['core'],labels))
    W=np.load(OUT/'graph/main.npz')['weights']
    res=dict(np.load(OUT/'distance/main.npz'))
    edges=records(pd.read_csv(OUT/'graph/main_edges.csv'))
    ix=np.triu_indices(len(meta),1)
    dist=res['distance'][ix]
    payloads=dict(nodes=meta,edges=edges,
       pairs=dict(order='i<j row major, invalid = null, diagonal = 0 implicit',shared=res['shared'][ix],
                  distance=[float(v) if np.isfinite(v) else None for v in dist]),
       forms=dict(mapping=list(read(OUT/'data/mapping.csv')),grid=obj['grid']),
       evidence=list(cards(obj,meta,ranks,W,res,top)),predictions=records(pred))
    stable=pd.read_csv(src/'stability.csv')
    avg=stable[stable.model!='probe'].groupby('model').mean(numeric_only=True).reset_index()
    avg.to_csv(out/'seed_stability.csv',index=False)
    benchmark=records(pd.read_csv(src/'benchmark.csv'))
    payloads['metrics']=dict(benchmark=benchmark,stability=records(avg),comparisons=records(stable),
        clustering=records(pd.read_csv(src/'clustering.csv')),link=records(pd.read_csv(OUT/'learn/link.csv')),
        held=load(src/'held.json'),sensitivity=records(pd.read_csv(src/'thresholds.csv')))
    resources={}
    for key,content in payloads.items():
        file=out/(key+'.json')
        file.write_text(json.dumps(content,ensure_ascii=False,separators=(',',':'),allow_nan=False,
                                   default=lambda v:v.tolist()),encoding='utf8')
        resources[key]=dict(path=file.name,sha256=sha(file))
    manifest=dict(experiment_id=OUT.name,status='local_research',schema_version=2,
        counts=dict(nodes=len(meta),edges=len(edges),concepts=len(obj['core']),valid_pairs=int(res['valid'].sum()//2)),
        provenance=load(OUT/'provenance.json'),model_runs=sorted(pred.run.unique()),models=[x['model'] for x in benchmark],
        primary='main-GraphSAGE-0',top=top,selection=load(OUT/'graph/choice.json'),
        limitations=['Kandidat rekonstruksi Glottolog 5.4.','Jarak leksikal tidak membuktikan kekerabatan atau kontak.',
                     'Peringkat pencilan terpisah tanpa ground truth. Isolation Forest sensitif terhadap seed.',
                     'LDND dapat melebihi satu. Bobot Gaussian bukan persentase.',
                     'ID klaster lokal per run. K lexical mencapai batas.'],resources=resources)
    save(out/'schema.json',schema())
    save(out/'manifest.json',manifest)
    validate(out)
    plots(out,benchmark,records(avg),labels,res,ranks,top)
    print(manifest['counts'],len(payloads['evidence']),'evidence cards')
