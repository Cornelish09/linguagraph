"""Explicit cohort, raw-form lineage and deterministic ASJP transcription policies."""
from collections import defaultdict,Counter
import re
import numpy as np
from .common import CFG,ROOT,OUT,CLDF,CANDIDATE,check,read,save,table
from .newick import load_family_paths

def mapping(params):
    p={r['ID']:r for r in params if r['Name'].startswith('*')}
    check(len(p)==40 and {i:int(r['Concepticon_ID']) for i,r in p.items()}==CFG['concepts'],'invalid core/Concepticon')
    check(p['2']['Name']=='*you' and p['34']['Name']=='*horn','missing core')
    return [p[k] for k in sorted(p,key=int)]

def tokens(form):
    """One ASJP position per token. Keep modifiers as part of the token."""
    result=[]
    for word in form.split():
        part=[]
        for ch in word:
            if ch in '~$*"':
                count={'~':2,'$':3}.get(ch,1)
                check(len(part)>=count,'malformed ASJP: '+form)
                part[-count:]=[''.join(part[-count:])+ch]
            else:
                check(ch.isascii() and (ch.isalnum() or ch=='!'),'unknown token '+form)
                part.append(ch)
        result.extend(part)
    return tuple(result)

def forms_for(rows,legacy=False,loans=False,cap=None):
    words=defaultdict(list)
    for r in rows:
        if not legacy and not loans and r['Loan']=='true':continue
        form=r['Form']
        if legacy:
            form=re.sub('[^A-Za-z0-9!]','',form)
            if form.lower() in {'na','nan'}:continue
            tok=tuple(form)
        else: tok=tokens(form)
        group=words[r['Language_ID'],r['Parameter_ID']]
        if tok and not any(x['tokens']==tok for x in group) and len(group)<(cap or (3 if legacy else CFG['max_synonyms'])):
            group.append(dict(id=r['ID'],tokens=tok,form=r['Form'],source=r['Source'],loan=r['Loan']=='true'))
    return words

def grid(ids,core,words):
    return [[words.get((i,c),[]) for c in core] for i in ids]

def run():
    out=OUT/'data'
    params=mapping(list(read(CLDF/'parameters.csv')))
    table(out/'mapping.csv',params)
    core=[a['ID'] for a in params]
    paths=load_family_paths(CANDIDATE,'aust1307')
    lat0,lat1,lon0,lon1=CFG['bbox']
    langs={a['ID']:a for a in read(CLDF/'languages.csv') if a['Glottocode'] in paths
           and a['Latitude'] and lat0<=float(a['Latitude'])<=lat1 and a['Longitude']
           and lon0<=float(a['Longitude'])<=lon1 and 'PROTO' not in a['Name'].upper()}
    old=list(read(ROOT/'hasil_topik5/nodes.csv'))
    fixed=[a['name'] for a in old]
    check(all(' > '.join(paths[langs[a['name']]['Glottocode']])==a['jalur_glottolog'] for a in old),'legacy paths')
    rows=[r for r in read(CLDF/'forms.csv') if r['Language_ID'] in langs and r['Parameter_ID'] in core]
    check(set(r['Loan'] for r in rows)<={'true','false'},'invalid loan')
    legacy= forms_for(rows,legacy=True)
    clean=forms_for(rows)
    modern=[i for i,a in langs.items() if a['long_extinct']==a['recently_extinct']=='False']
    count={i:sum(bool(clean.get((i,c))) for c in core) for i in langs}
    by_code={}
    for i in sorted(modern,key=lambda i:(-count[i],i)):
        if count[i]>=CFG['min_concepts']: by_code.setdefault(langs[i]['Glottocode'],i)
    final=sorted(by_code.values())
    check(len(final)>CFG['svd'],'cohort too small')
    table(out/'selection.csv',(dict(id=i,glottocode=a['Glottocode'],historical=i not in modern,
        coverage=count[i],selected=i in final) for i,a in langs.items()))
    nodes=[dict(index=j,id=i,name=langs[i]['Name'],gc=langs[i]['Glottocode'],
        lat=float(langs[i]['Latitude']),lon=float(langs[i]['Longitude']),coverage=count[i],
        path=paths[langs[i]['Glottocode']]) for j,i in enumerate(final)]
    save(out/'metadata.json',nodes)
    table(out/'nodes.csv',({**a,'path':' > '.join(a['path'])} for a in nodes))
    chosen={w['id'] for (i,c),group in clean.items() if i in final for w in group}
    table(out/'form_audit.csv',({**r,'tokens':' '.join(tokens(r['Form'])),'retained':r['ID'] in chosen} for r in rows))
    oldcore=[c for c in core if c not in ('2','34')]
    variants=[('legacy38',fixed,oldcore,legacy),('mapping40',fixed,core,legacy),
        ('clean40',fixed,core,clean),('main',final,core,clean),
        ('loans',final,core,forms_for(rows,loans=True)),('first',final,core,forms_for(rows,cap=1))]
    summaries=[]
    for key,ids,cols,words in variants:
        vals=grid(ids,cols,words)
        mask=np.array([[len(t)>0 for t in row] for row in vals],int)
        shared=mask@mask.T
        if key=='legacy38':
            check(np.array_equal(mask.sum(1),[float(a['n_concepts']) for a in old]),'legacy coverage')
        if key=='main':np.save(out/'mask.npy',mask.astype(bool))
        save(out/(key+'.json'),dict(ids=ids,core=cols,grid=vals))
        summaries.append(dict(variant=key,n=len(ids),concepts=len(cols),forms=sum(len(t) for r in vals for t in r),
          observed=mask.sum(),coverage=mask.mean(),min=mask.sum(1).min(),median=np.median(mask.sum(1)),
          max=mask.sum(1).max(),valid_pairs=np.triu(shared>=CFG['min_shared'],1).sum()))
        table(out/(key+'_coverage.csv'),(dict(concept=c,observed=k,total=len(ids)) for c,k in zip(cols,mask.sum(0))))
    table(out/'comparison.csv',summaries)
    def forms(d):
        return {w['id'] for (i,c),g in d.items() if i in fixed for w in g}
    audit=dict(bbox=CFG['bbox'],in_box=len(langs),modern=len(modern),eligible=sum(count[i]>=CFG['min_concepts'] for i in modern),
        entered=sorted(set(final)-set(fixed)),left=sorted(set(fixed)-set(final)),
        added_forms_fixed=sorted(forms(clean)-forms(legacy)),removed_forms_fixed=sorted(forms(legacy)-forms(clean)),
        retained_na_nan=sum(r['ID'] in chosen and r['Form'].lower() in {'na','nan'} for r in rows),
        loan_rows=sum(r['Loan']=='true' for r in rows),blank_source_selected=sum(not r['Source'] and r['ID'] in chosen for r in rows),
        modifier_rows_selected=sum(bool(set(r['Form'])&set('~$*"')) and r['ID'] in chosen for r in rows),
        phrases_selected=sum(' ' in r['Form'] and r['ID'] in chosen for r in rows))
    save(out/'audit.json',audit)
    print(summaries)
