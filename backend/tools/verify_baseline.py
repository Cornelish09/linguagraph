"""Verify preserved snapshot; no third-party dependencies or training."""
import csv, hashlib, json, math
from pathlib import Path
from collections import defaultdict
ROOT = Path(__file__).resolve().parents[1]
MODELS = ('Node2Vec', 'GraRep', 'SDNE')
def require(condition, message):
    if not condition:
        raise ValueError(message)
def read_csv(path):
    with path.open(encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))
def validate():
    manifest = json.loads((ROOT/'original/sha256_manifest.json').read_text(encoding='utf-8'))
    for name, expected in manifest.items():
        p = ROOT/name
        require(p.is_file() and hashlib.sha256(p.read_bytes()).hexdigest()==expected, f'Hash mismatch: {name}')
    result=ROOT/'hasil_topik5'
    nodes=read_csv(result/'nodes.csv'); edges=read_csv(result/'edges.csv')
    ids={int(n['node_id']) for n in nodes}; codes={n['gc'] for n in nodes}
    require(len(nodes)==len(ids)==len(codes)==453, 'Expected 453 unique nodes')
    seen=set(); adj=defaultdict(set)
    for e in edges:
        a,b=int(e['source']),int(e['target']); key=tuple(sorted((a,b)))
        require(a in ids and b in ids and a!=b and key not in seen,'Invalid edge')
        require(math.isfinite(float(e['jarak'])) and float(e['jarak'])>=0 and 0<float(e['weight'])<=1,'Invalid weight/distance')
        seen.add(key); adj[a].add(b); adj[b].add(a)
    require(len(seen)==5115,'Unexpected edge count')
    reached=set(); stack=[next(iter(ids))]
    while stack:
        a=stack.pop()
        if a not in reached: reached.add(a); stack.extend(adj[a]-reached)
    require(reached==ids,'Graph is not connected')
    for m in MODELS:
        emb=read_csv(result/f'embedding_{m}.csv')
        require([r[''] for r in emb]==[n['gc'] for n in nodes],f'{m}: row alignment')
        require(all(len(r)==65 and all(math.isfinite(float(r[str(i)])) for i in range(64)) for r in emb),f'{m}: invalid embedding')
    anomalies=read_csv(result/'bahasa_melompat.csv')
    require(len(anomalies)==43 and all(a['glottocode'] in codes for a in anomalies),'Anomaly snapshot mismatch')
    require(len(read_csv(ROOT/'data/asjp/cldf/forms.csv'))==568820,'Forms count mismatch')
    require(len(read_csv(ROOT/'data/asjp/cldf/languages.csv'))==11540,'Language count mismatch')
    require(len(read_csv(ROOT/'data/asjp/cldf/parameters.csv'))==100,'Parameters count mismatch')
    notebook=json.loads(next(ROOT.glob('*.ipynb')).read_text(encoding='utf-8'))
    require(len(notebook['cells'])==73,'Notebook cell count mismatch')
    return {'preserved_files':len(manifest),'nodes':len(nodes),'edges':len(edges),'connected':True,'models':list(MODELS),'embedding_dimensions':64,'reference_based_candidates':len(anomalies),'notebook_cells':len(notebook['cells']),'training_reproduced':False,'spatial_gnn_trained':False,'missing_glottolog_newick':not (ROOT/'data/glottolog/tree_glottolog_newick.txt').exists()}
if __name__=='__main__': print(json.dumps(validate(),indent=2))
