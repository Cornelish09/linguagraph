import unittest
import numpy as np
import networkx as nx
from src.neural import forward,backward,initialize,mean_matrix
from src.graph import build,split
from src.baselines import gradient_check,node2vec_walks,embed_grarep,embed_node2vec
from src.features import vectorize

class Models(unittest.TestCase):
    def setUp(self):
        self.D=np.abs(np.arange(40)[:,None]-np.arange(40)).astype(float)
        self.ids=[str(i) for i in range(40)]
        self.D[0,3]=self.D[3,0]=np.nan
        self.W=build(self.D,self.ids,4,'union')[0]
    def test_permutation(self):
        p=np.random.default_rng(2).permutation(40)
        for mode in ('union','mutual'):
            a=build(self.D,self.ids,3,mode,True)[0]
            b=build(self.D[np.ix_(p,p)],np.array(self.ids)[p],3,mode,True)[0]
            np.testing.assert_array_equal(a[np.ix_(p,p)],b)
    def test_split(self):
        s=split(self.W,np.isfinite(self.D),0)
        for name in ['test_pos','test_neg','val_pos','val_neg','train_neg']:
            i,j=s[name].T
            self.assertTrue(np.isfinite(self.D[i,j]).all())
            self.assertFalse(s['train'][i,j].any())
    def test_controls(self):
        G=nx.from_numpy_array(self.W)
        def repeat():return node2vec_walks(G,2,5,1,.5,np.random.default_rng(0))
        self.assertEqual(repeat(),repeat())
        def small():return embed_node2vec(G,8,1,6,2,3,1,.5,2,3)
        np.testing.assert_array_equal(small(),small())
        self.assertEqual(8,embed_grarep(G,8,0,2,1).shape[1])
        self.assertLess(gradient_check(wd=.01),1e-4)
    def test_mean_and_grad(self):
        A=mean_matrix(np.array([[0,4,1],[4,0,0],[1,0,0]]))
        X=np.random.default_rng(7).normal(size=(3,4))
        np.testing.assert_allclose((A@X)[0],(X[1]+X[2])/2)
        params=initialize(4,2,2)
        for control in (True,False):
            def fun():return backward(X,A,params,np.array([[0,1]]),np.array([[1,2]]),control)
            grad=fun()[1]
            for w,g in zip(params,grad):
                v=w.flat[0]
                w.flat[0]=v+1e-6
                a=fun()[0]
                w.flat[0]=v-1e-6
                b=fun()[0]
                w.flat[0]=v
                self.assertAlmostEqual((a-b)/2e-6,g.flat[0],places=6)
    def test_features_ignore_identity(self):
        obj=dict(core=['2'],grid=[[[dict(tokens=['n','a'],source='x')]]],ids=['A'])
        a=vectorize(obj)
        obj.update(ids=['B'],path=['zzz'],lat=12)
        self.assertEqual(a[1],vectorize(obj)[1])
