"""CLI: python run.py [--through legacy|data|distance|graph|learn|analysis|export]."""
import os,sys,platform,time,argparse,importlib
for var in ['OPENBLAS_NUM_THREADS','OMP_NUM_THREADS','MKL_NUM_THREADS','NUMEXPR_NUM_THREADS']:
    os.environ[var]='1'
from src.common import ROOT,OUT,CFG,verify,save,load,sha,check

STAGES={
 'legacy':['legacy','baselines','newick'],
 'data':['data','newick'],
 'distance':['distance'],
 'graph':['graph'],
 'learn':['learn','features','neural','baselines'],
 'analysis':['analysis','clustering','anomaly'],
 'export':['export','evidence','figures']
}
def run():
    import psutil
    os.chdir(ROOT)
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--through',choices=list(STAGES),default='export')
    args=p.parse_args()
    prov=verify()
    ref=ROOT/'data/asjp/v21-reference'
    for file,info in load(ref/'checksums.json').items():
        check(sha(ref/file)==info['sha256'],'ASJP reference changed: '+file)
    OUT.mkdir(exist_ok=True,parents=True)
    os.environ['MPLCONFIGDIR']=str(ROOT/'.mplcache')
    state=OUT/'checkpoints.json'
    past=load(state) if state.exists() else {}
    import subprocess
    packages=subprocess.check_output([sys.executable,'-m','pip','freeze'],text=True).splitlines()
    check(sorted(packages)==sorted((ROOT/'requirements.lock').read_text().splitlines()),'environment differs from lock')
    for key,val in [('provenance',prov),('config',CFG)]:
        path=OUT/(key+'.json')
        if path.exists():
            check(load(path)==val,'input changed: use a new experiment_id')
        else: save(path,val)
    env=OUT/'environment.json'
    if not env.exists():
        save(env,dict(platform=platform.platform(),processor=platform.processor(),logical=os.cpu_count(),
                      memory_bytes=psutil.virtual_memory().total,python=sys.version,packages=packages,blas_threads=1))
    for stage,mods in STAGES.items():
        folder=OUT/stage
        signature={m:sha(ROOT/'src'/(m+'.py')) for m in mods+['common']}
        if stage in past:
            rec=past[stage]
            check(rec['source']==signature,'source changed for '+stage+', use new experiment_id')
            check(all(sha(folder/k)==v for k,v in rec['files'].items()),'artifact changed '+stage)
            print('cached',stage,flush=True)
        else:
            # Bind partial files (especially cached embeddings) to this source revision.
            pending=OUT/(stage+'.pending.json')
            if pending.exists():
                check(load(pending)==signature,'interrupted stage source changed: use a new experiment_id')
            else:
                check(not folder.exists() or not any(folder.iterdir()),'unverified partial results: use a new experiment_id')
                save(pending,signature)
            print('start',stage,flush=True)
            start=time.perf_counter()
            folder.mkdir(exist_ok=True)
            if stage=='legacy':
                importlib.import_module('src.legacy')
            else: importlib.import_module('src.'+stage).run()
            files={str(f.relative_to(folder).as_posix()):sha(f) for f in folder.rglob('*') if f.is_file()}
            check(files,'empty stage')
            past[stage]=dict(source=signature,files=files,seconds=time.perf_counter()-start,
                process_peak_bytes=getattr(psutil.Process().memory_info(),'peak_wset',None))
            save(state,past)
            pending.unlink()
            print('done',stage,past[stage]['seconds'],flush=True)
        if stage==args.through: break

if __name__=='__main__':
    run()
