import unittest
import numpy as np
from rapidfuzz.distance import Levenshtein
from src.distance import matrices,independent
from src.data import mapping,tokens,forms_for
from src.common import CLDF,read

def cell(*words):
    return [dict(tokens=tokens(w)) for w in words]

class DistanceTest(unittest.TestCase):
    def test_core(self):
        p=list(read(CLDF/'parameters.csv'))
        self.assertEqual(len(mapping(p)),40)
        with self.assertRaises(ValueError):mapping(p[1:])
    def test_tokens(self):
        self.assertEqual(tokens('nd~iki k" a* ndy$'),('nd~','i','k','i','k"','a*','ndy$'))
        self.assertNotEqual(tokens('Nan'),tokens('nan'))
        with self.assertRaises(ValueError):tokens('~')
        rows=[dict(ID=w,Language_ID='a',Parameter_ID='1',Form=w,Loan='false',Source='') for w in ['na','Nan']]
        self.assertEqual(len(forms_for(rows)['a','1']),2)
    def test_edits(self):
        for a,b,d in [('a','a',0),('ab','a',.5),('a','ab',.5),('ab','ac',.5),('nd~','n',1)]:
            self.assertEqual(Levenshtein.normalized_distance(tokens(a),tokens(b)),d)
    def test_synonyms(self):
        a=[cell('n','m'),cell('w'),cell('f')]
        b=[cell('m'),cell('w'),[]]
        r=matrices([a,b],2)
        self.assertAlmostEqual(r['distance'][0,1],.25)
        self.assertAlmostEqual(r['distance'][0,1],independent(a,b,2))
        np.testing.assert_allclose(r['distance'],r['distance'].T)
        self.assertEqual(r['distance'].trace(),0)
    def test_invalid(self):
        r=matrices([[cell('a'),cell('a')],[cell('a'),cell('a')],[[],cell('b')]],2)
        self.assertFalse(r['valid'].any())
        self.assertTrue(np.isnan(r['distance'][0,1]))
    def test_above_one(self):
        r=matrices([[cell('a'),cell('b'),cell('k')],[cell('b'),cell('a'),cell('d')]],2)
        self.assertGreater(r['distance'][0,1],1)
