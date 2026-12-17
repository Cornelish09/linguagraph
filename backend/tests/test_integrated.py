"""Offline release checks on completed experiments. Never fit a research model."""
import re
import unittest
import openpyxl
import numpy as np
import pandas as pd
from PIL import Image
from scipy.cluster.hierarchy import linkage, fcluster
from scipy.spatial.distance import squareform
from sklearn.preprocessing import normalize
from src.common import ROOT, OUT, CFG, load, sha, verify
from src.learn import gradient_audit, scores, cosine
from src.neural import mean_matrix, forward
from src.evidence import modes
from src.anomaly import discrepancy, ranking
from src.clustering import available_linkage
from src.export import validate, records

MAIN=OUT/'learn/main'
EXPORT=OUT/'export'

class Release(unittest.TestCase):
    def test_inputs_and_lineage(self):
        self.assertEqual(len(load(ROOT/'original/sha256_manifest.json')),22)
        self.assertEqual(verify(),load(OUT/'provenance.json'))
        self.assertEqual(load(OUT/'config.json'),CFG)
        folder=ROOT/'data/asjp/v21-reference'
        for f,r in load(folder/'checksums.json').items():
            self.assertEqual(sha(folder/f),r['sha256'])
        bib=set(re.findall(r'^@\w+\{([^,]+),',(folder/'sources.bib').read_text(encoding='utf8'),re.M))
        data=load(OUT/'data/main.json')
        self.assertEqual(sorted(data['ids']),data['ids'])
        self.assertEqual(len(data['core']),40)
        self.assertTrue({'2','34'}<=set(data['core']))
        forms=[w for row in data['grid'] for c in row for w in c]
        self.assertFalse(any(w['loan'] for w in forms))
        self.assertTrue({w['source'] for w in forms if w['source']}<=bib)
        self.assertEqual(len(forms),len({w['id'] for w in forms}))
        self.assertEqual(len(forms),int(pd.read_csv(OUT/'data/comparison.csv').set_index('variant').loc['main','forms']))
        np.testing.assert_array_equal(np.load(MAIN/'projection.npz')['mask'],np.load(OUT/'data/mask.npy'))

    def test_real_splits_and_reconstruction(self):
        g=np.load(OUT/'graph/main.npz')
        w,v=g['weights'],g['valid']
        np.testing.assert_array_equal(v,np.load(OUT/'distance/main.npz')['valid'])
        self.assertTrue(v[w>0].all())
        links=pd.read_csv(OUT/'learn/link.csv')
        for seed in CFG['seeds']:
            sp=np.load(MAIN/f'split_{seed}.npz')
            seen=set()
            for key in ['test_pos','test_neg','val_pos','val_neg','train_neg']:
                pairs=sp[key]
                ix=tuple(pairs.T)
                self.assertTrue(v[ix].all() and not sp['train'][ix].any())
                self.assertTrue(((w[ix]>0)==key.endswith('pos')).all())
                self.assertTrue((pairs[:,0]<pairs[:,1]).all())
                before=len(seen)
                seen.update(map(tuple,pairs))
                self.assertEqual(len(seen)-before,len(pairs))
            self.assertEqual(np.count_nonzero(w-sp['train']),2*(len(sp['test_pos'])+len(sp['val_pos'])))
            for r in links[(links.variant=='main')&(links.seed==seed)].itertuples():
                a=(sp['train']>0).astype(float)
                if r.model=='CommonNeighbors':sim=a@a
                elif r.model=='AdamicAdar':sim=(a/np.log(np.maximum(2,a.sum(1))))@a
                else:
                    path=MAIN/f'{r.model}-{seed}'/'train/embedding.npy'
                    sim=cosine(np.load(MAIN/'raw.npy' if r.model=='Lexical' else path))
                got=scores(sim,sp)
                np.testing.assert_allclose([r.auc,r.ap],[got['auc'],got['ap']],atol=1e-10)

    def test_checkpoint_replay(self):
        x=np.load(MAIN/'projection.npz')['features'].astype(float)
        for seed in CFG['seeds']:
            folder=MAIN/f'GraphSAGE-{seed}'
            train=load(folder/'train/history.json')
            vals=[step['val_post_update'] for step in train['history']]
            self.assertLessEqual(vals[train['selected']-1],min(vals)+1e-6)
            for phase in ['train','full']:
                f=folder/phase
                h=load(f/'history.json')
                self.assertEqual(h['selected'],train['selected'])
                self.assertGreater(min(h['updates']),0)
                for step in h['history']:
                    self.assertTrue(np.isfinite(step['train_pre_update']+step['grad']) and step['grad']>0)
                p=np.load(f/'checkpoint.npz')
                w=np.load(MAIN/f'split_{seed}.npz')['train'] if phase=='train' else np.load(OUT/'graph/main.npz')['weights']
                z=forward(x,mean_matrix(w),[p[k] for k in p.files],False)[0]
                np.testing.assert_allclose(z,np.load(f/'embedding.npy'),atol=1e-10)
                self.assertEqual(np.linalg.matrix_rank(z),CFG['dim'])

    def test_sdne(self):
        stats=gradient_audit()
        self.assertGreater(stats['wd'],0)
        self.assertLess(stats['max_absolute'],1e-8)

    def test_predictions(self):
        folder=OUT/'analysis'
        self.assertEqual(sha(folder/'predictions.csv'),load(folder/'freeze.json')['predictions_sha256'])
        df=pd.read_csv(folder/'predictions.csv')
        for row in pd.read_csv(folder/'clustering.csv').itertuples():
            p=df[df.run==row.run].sort_values('index')
            self.assertEqual(p.cluster.nunique(),row.k)
            if row.model=='UPGMA':continue
            x=normalize(np.load(OUT/'learn'/row.variant/f'{row.model}-{row.seed}'/'full/embedding.npy').astype(float))
            np.testing.assert_array_equal(p.cluster,fcluster(linkage(x,'ward'),row.k,criterion='maxclust'))
            for det in ['lof','iforest']:
                self.assertTrue(np.isfinite(p[det]).all())
                np.testing.assert_array_equal(ranking(p[det].to_numpy()),p[det+'_rank'])

    def test_evidence_and_reference(self):
        grid=[[[{'form':v}],[]] for v in ['x','y']]
        tie,empty=modes(grid,['1','2'],np.ones(2))
        self.assertTrue(tie['tied'] and tie['support']==1 and tie['modes']=='x | y')
        self.assertIsNone(empty['proportion'])
        x=np.array([[1.,0.],[0.,1.],[1.,0.],[1.,0.]])
        r=discrepancy(x,np.array(['a','a','b','b']),np.ones(4,bool))
        self.assertAlmostEqual(r[0]['margin'],-1)
        d=np.array([[0.,1.,4.],[1.,0.,6.],[4.,6.,0.]])
        np.testing.assert_allclose(available_linkage(d)[:,2:],linkage(squareform(d),'average')[:,2:])
        d[0,2]=d[2,0]=np.nan
        self.assertEqual(available_linkage(d)[-1,2],6)

    def test_contract_and_figures(self):
        m=validate(EXPORT)
        metrics=load(EXPORT/'metrics.json')
        for key,f in [('link','learn/link'),('clustering','analysis/clustering'),('stability','export/seed_stability')]:
            actual=pd.DataFrame(metrics[key])
            pd.testing.assert_frame_equal(actual,pd.read_csv(OUT/(f+'.csv')),check_dtype=False,atol=1e-12)
        for name in ['benchmark','clusters','stability']:
            with Image.open(EXPORT/(name+'.png')) as im:
                self.assertEqual(im.info['Experiment'],OUT.name)
                im.verify()
        df=pd.read_csv(OUT/'analysis/predictions.csv')
        sage=df[df.run.str.startswith('main-GraphSAGE-')]
        ids=set(sage[(sage.lof_rank<=m['top'])|(sage.iforest_rank<=m['top'])].id)
        cards=load(EXPORT/'evidence.json')
        self.assertEqual(ids,{c['id'] for c in cards})
        for c in cards:
            for det in ['lof','iforest']:
                self.assertEqual(c['ranks'][det],sage[sage.id==c['id']].sort_values('run')[det+'_rank'].tolist())

    def test_workbook(self):
        file=OUT/'results.xlsx'
        if not file.exists() and OUT.name!='linguagraph-v1-001':self.skipTest('optional local companion')
        book=openpyxl.load_workbook(file,read_only=True,data_only=True)
        self.addCleanup(book.close)
        def compare(sheet,rows):
            ws=book[sheet]
            self.assertTrue(ws['A3'].value.startswith(OUT.name+' '))
            cells=list(ws.iter_rows(min_row=6,max_row=5+len(rows),max_col=len(rows[0]),values_only=True))
            self.assertEqual(len(cells),len(rows))
            for actual,expected in zip(cells,rows):
                for a,b in zip(actual,expected):
                    if isinstance(b,(float,int)): self.assertAlmostEqual(a,b,places=10)
                    else:self.assertEqual(a,b)
        for sheet,file,cols in [
            ('Benchmark','analysis/benchmark','model k_mean silhouette_mean nmi_mean ari_mean auc_mean ap_mean auc_std ap_std link_splits'),
            ('Stabilitas','export/seed_stability','model ari lof_rho lof_j5 iforest_rho iforest_j5')]:
            df=records(pd.read_csv(OUT/(file+'.csv'))[cols.split()])
            compare(sheet,[list(r.values()) for r in df])
        cards=sorted(load(EXPORT/'evidence.json'),key=lambda c:(-c['seed_hits']['lof'],-c['seed_hits']['iforest']))
        compare('Pencilan',[[c['id'],c['gc'],c['coverage'],c['seed_hits']['lof'],c['seed_hits']['iforest'],
            *c['ranks']['lof'],*c['ranks']['iforest']] for c in cards])
        link=pd.read_csv(OUT/'learn/link.csv')
        df=link[link.variant=='main'].merge(pd.read_csv(OUT/'analysis/clustering.csv'),how='left',on=['variant','model','seed'])
        compare('Per seed',[list(r.values()) for r in records(df['model seed k silhouette db ch nmi ari auc ap'.split()])])
