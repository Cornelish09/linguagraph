import csv, json, hashlib, os, re
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
CFG = json.loads((ROOT/'config.json').read_text(encoding='utf8'))
if not re.fullmatch(r'[a-z0-9][a-z0-9_-]+',CFG['experiment_id']):
    raise ValueError('unsafe id')
OUT = ROOT/'experiments'/CFG['experiment_id']
CANDIDATE = ROOT/'data/glottolog/5.4/tree_glottolog_newick.txt'
CLDF = ROOT/'data/asjp/cldf'
def check(test,why):
    if not test:
        raise ValueError(why)

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def read(path):
    with path.open(encoding='utf-8-sig',newline='') as f:
        yield from csv.DictReader(f)

def load(path):
    return json.loads(path.read_bytes())

def save(path,obj):
    path.parent.mkdir(parents=True,exist_ok=True)
    tmp=path.with_suffix(path.suffix+'.partial')
    tmp.write_text(json.dumps(obj,ensure_ascii=False,allow_nan=False,indent=2,
                              default=lambda v:v.tolist())+'\n',encoding='utf8')
    os.replace(tmp,path)

def table(path,rows):
    rows=iter(rows)
    first=next(rows)
    with path.open('w',encoding='utf-8',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=list(first))
        writer.writeheader()
        writer.writerow(first)
        writer.writerows(rows)

def verify():
    for key,value in load(ROOT/'original/sha256_manifest.json').items():
        check(sha(ROOT/key)==value,key)
    check(sha(CANDIDATE)=='c790f06e107a1283c3d398bfe653512e013351fbcb052a095e681b29b44a7ae9','Newick mismatch')
    hashes={}
    for name,expected in zip(['forms','languages','parameters'],['fdbf78a6b8a336585b48461b40c2fe9836fa221a','59bfa9f4ca4999fd86f647e762d0db790892321d','26a784b19561857014b5b933986e22102455f506']):
        f=CLDF/(name+'.csv')
        data=f.read_bytes().replace(b'\r\n',b'\n')
        check(hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()==expected,name)
        hashes[name]=dict(sha256=sha(f),git_blob_lf=expected)
    return dict(experiment_id=OUT.name,checked='2026-12-17',asjp=dict(version='v21',
        editors='Wichmann, Holman, Brown, Dryer & Ran (2025)',license='CC BY 4.0',
        url='https://github.com/lexibank/asjp/tree/v21',doi='10.5281/zenodo.16736409',
        commit='012795349540ba0dabfdcf2be16f2e77622f62d6',files=hashes),
        glottolog=dict(version='5.4',license='CC BY 4.0',citation='Hammarström, Forkel, Haspelmath & Bank, Glottolog 5.4',
        url='https://zenodo.org/records/24104033/files/tree_glottolog_newick.txt?download=1',
        sha256=sha(CANDIDATE),status='public reconstruction candidate, not authenticated as historical original'),
        historical_id='devika-legacy-38-concepts',legacy_manifest=sha(ROOT/'original/sha256_manifest.json'))
