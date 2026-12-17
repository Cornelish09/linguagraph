"""Concept-conditioned lexical features, independent of IDs and classification."""
from collections import Counter
import numpy as np
from sklearn.feature_extraction import DictVectorizer
from sklearn.preprocessing import normalize
from sklearn.utils.extmath import randomized_svd
from scipy.sparse import save_npz
from .common import CFG,save

def vectorize(obj):
    def vector(words):
        vect={}
        for concept,cell in zip(obj['core'],words):
            for word in cell:
                ts=['^',*word['tokens'],'#']
                counts=Counter(concept+'/'+' '.join(ts[i:i+n]) for n in [1,2]
                               for i in range(len(ts)-n+1) if n==2 or ts[i] not in ('^','#'))
                for k,v in counts.items():
                    vect[k]=vect.get(k,0)+v/(sum(counts.values())*len(cell))
        return vect
    encoder=DictVectorizer(dtype=np.float32)
    X=normalize(encoder.fit_transform(map(vector,obj['grid'])))
    return X,encoder.get_feature_names_out().tolist()

def features(obj,out):
    X,vocab=vectorize(obj)
    save(out/'vocabulary.json',vocab)
    save_npz(out/'lexical.npz',X)
    U,S,V=randomized_svd(X,n_components=CFG['svd'],random_state=42)
    Z=normalize(U*S)
    np.savez_compressed(out/'projection.npz',basis=V,features=Z,mask=np.array([[bool(t) for t in row] for row in obj['grid']]))
    return X,Z
