"""Export ONLY existing baseline CSV records to a static frontend; no retraining."""
import argparse, json
from pathlib import Path
from verify_baseline import ROOT, MODELS, read_csv, validate

def export(output):
    summary=validate(); source=ROOT/'hasil_topik5'
    nodes=[{'id':int(n['node_id']),'name':n['name'],'gc':n['gc'],'lat':float(n['lat']),'lon':float(n['lon']),'concepts':int(float(n['n_concepts'])),'classification':n['jalur_glottolog'],'clusters':{m:int(n[f'klaster_{m}']) for m in MODELS}} for n in read_csv(source/'nodes.csv')]
    edges=[{'source':int(e['source']),'target':int(e['target']),'distance':float(e['jarak']),'weight':float(e['weight'])} for e in read_csv(source/'edges.csv')]
    result={'schema_version':1,'experiment_id':'devika-legacy-38-concepts','status':'legacy_unreproduced','summary':summary,'notes':['Snapshot asli, 38 dari 40 konsep diproses.','Belum ada model Spatial GNN terlatih.','Anomali berbasis referensi Glottolog, bukan detektor tanpa label.','Edge tersimpan saja; pasangan tanpa edge bukan berarti jarak nol.'], 'nodes':nodes,'edges':edges}
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(result,ensure_ascii=False,allow_nan=False,separators=(',',':'))+'\n',encoding='utf-8')
    return summary
if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('--output',type=Path,default=ROOT/'exports'/'baseline.json'); a=p.parse_args(); print(json.dumps(export(a.output),indent=2))
