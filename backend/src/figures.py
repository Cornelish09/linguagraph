"""Static figures use the same run tables as the v2 data export."""
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
import numpy as np
from .common import OUT
BLUE='#233d67'
GREEN='#00776d'
ORANGE='#c4512d'
def save(fig,out,name):
    fig.text(.02,.018,'LinguaGraph     /     '+OUT.name+'     /     ASJP v21',color='#45566e',fontsize=9)
    fig.savefig(out/(name+'.png'),dpi=165,metadata={'Experiment':OUT.name})
    plt.close(fig)

def panel(ax,title):
    ax.set_title(title,loc='left',fontsize=12,pad=10,fontweight='bold')
    ax.set_xlim(0,1.04)
    ax.grid(axis='x',alpha=.13)
    ax.tick_params(length=0)
    ax.spines[:].set_visible(False)

def plots(out,bench,stable,labels,res,sage,top):
    plt.rcParams.update({'font.family':'DejaVu Sans','text.color':BLUE,'xtick.color':BLUE,
                         'ytick.color':BLUE,'axes.labelcolor':BLUE,'axes.titlecolor':BLUE})
    fig,axes=plt.subplots(1,3,figsize=(13,6))
    fig.subplots_adjust(left=.14,right=.96,top=.75,bottom=.15,wspace=.18)
    fig.text(.03,.90,'Rekonstruksi edge dan kesesuaian klaster',fontsize=18,fontweight='bold')
    fig.text(.03,.83,'Rata-rata dan simpangan baku sampel. Titik kosong berarti metrik tidak berlaku. ARI memakai grup Glottolog d3 setelah prediksi dibekukan.',fontsize=10)
    for col,(ax,key,title) in enumerate(zip(axes,['auc','ap','ari'],['AUC','Average precision','ARI eksternal'])):
        panel(ax,title)
        for i,row in enumerate(bench):
            v=row[key+'_mean']
            if v is None:continue
            color=GREEN if row['model']=='GraphSAGE' else BLUE
            ax.barh(i,v,height=.53,color=color,alpha=.93)
            ax.errorbar(v,i,xerr=row[key+'_std'] or 0,color=ORANGE,capsize=3)
            ax.text(v-.045,i,f'{v:.3f}',color='white',ha='right',va='center',fontsize=9)
        ax.set_yticks(range(len(bench)),[r['model'] if not col else '' for r in bench])
        ax.set_ylim(len(bench)-.4,-.6)
    save(fig,out,'benchmark')
    fig,axes=plt.subplots(1,3,figsize=(12,4.8))
    fig.subplots_adjust(left=.14,right=.96,bottom=.17,top=.7,wspace=.18)
    fig.text(.03,.87,'Konsistensi hasil antar-seed',fontsize=18,fontweight='bold')
    fig.text(.03,.79,f'Tiga pasangan seed per model. Jaccard membandingkan {top} peringkat teratas setiap detektor secara terpisah.',fontsize=10)
    for col,(ax,key,title) in enumerate(zip(axes,['ari','lof_j5','iforest_j5'],['ARI partisi','Jaccard LOF','Jaccard Isolation Forest'])):
        panel(ax,title)
        for i,r in enumerate(stable):
            v=r[key]
            ax.barh(i,v,height=.5,color=GREEN if r['model']=='GraphSAGE' else BLUE)
            ax.text(v-.03 if v>.21 else v+.03,i,f'{v:.3f}',color='white' if v>.21 else BLUE,
                    ha='right' if v>.21 else 'left',va='center')
        ax.set_yticks(range(len(stable)),[r['model'] if not col else '' for r in stable])
        ax.set_ylim(len(stable)-.4,-.6)
    save(fig,out,'stability')
    fig,axes=plt.subplots(1,2,figsize=(12,6))
    fig.subplots_adjust(left=.07,right=.97,bottom=.19,top=.78,wspace=.38)
    fig.text(.03,.90,'GraphSAGE pada graf penuh',fontsize=18,fontweight='bold')
    fig.text(.03,.835,f'Seed 0. Matriks diurutkan menurut {len(set(labels))} klaster Ward. Abu-abu menandai pasangan yang tidak cukup data.',fontsize=10)
    ax=axes[0]
    p=np.argsort(labels,kind='stable')
    cmap=LinearSegmentedColormap.from_list('lex',[BLUE,GREEN,'#fff6dc'])
    cmap.set_bad('#8993a3')
    h=ax.imshow(res['distance'][np.ix_(p,p)],cmap=cmap,interpolation='nearest')
    ax.set_title('Jarak LDND per pasangan')
    fig.colorbar(h,ax=ax,shrink=.85)
    ax=axes[1]
    a,b=sage['lof'][0],sage['iforest'][0]
    for mask,name,c in [(~((a<=top)|(b<=top)),'Di luar ambang','#aebbc9'),((a<=top)&(b>top),'LOF',GREEN),
                       ((b<=top)&(a>top),'Isolation Forest',ORANGE),((b<=top)&(a<=top),'Keduanya',BLUE)]:
        ax.scatter(a[mask],b[mask],s=16,label=f'{name} ({mask.sum()})',c=c)
    ax.set_xlabel('Peringkat LOF')
    ax.set_ylabel('Peringkat Isolation Forest')
    ax.set_title(f'Pencilan leksikal, ambang {top} teratas')
    ax.invert_yaxis()
    ax.legend(loc='upper center',bbox_to_anchor=(.5,-.16),ncol=2,frameon=False,fontsize=8)
    save(fig,out,'clusters')
