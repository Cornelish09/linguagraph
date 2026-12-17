import {findLanguages,neighborsFor} from './data.mjs';
const $=id=>document.getElementById(id);const el=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
try {
  const response=await fetch('./data/baseline.json');if(!response.ok)throw new Error(`HTTP ${response.status}`);
  const data=await response.json();if(data.schema_version!==1)throw new Error('Versi skema tidak didukung');
  $('status').textContent=[data.experiment_id,data.status,...data.notes].join(' · ');
  for(const [label,value] of [['Bahasa',data.nodes.length],['Edge',data.edges.length],['Model embedding',data.summary.models.length],['Dimensi',data.summary.embedding_dimensions]]){
    const s=el('div','');s.className='stat';s.append(el('strong',value.toLocaleString('id-ID')),el('small',label));$('stats').append(s);
  }
  const search=$('search'),select=$('language');
  function render(){
    const n=data.nodes.find(x=>x.id===Number(select.value));$('details').replaceChildren();$('neighbors').replaceChildren();if(!select.value||!n){$('details').append(el('p','Tidak ada bahasa yang cocok.'));return;}
    const d=el('dl','');for(const [k,v] of [['Bahasa',n.name],['Glottocode',n.gc],['Konsep tersedia',String(n.concepts)],['Klasifikasi referensi',n.classification],['Klaster baseline',Object.entries(n.clusters).map(([m,c])=>`${m}: ${c}`).join(' · ')],['Jumlah tetangga graf',neighborsFor(data,n.id).length]]){d.append(el('dt',k),el('dd',v));}$('details').append(d);
    for(const e of neighborsFor(data,n.id)){const tr=el('tr','');for(const v of [e.node.name,e.node.gc,e.distance.toFixed(6),e.weight.toFixed(6)])tr.append(el('td',v));$('neighbors').append(tr);}
  }
  function filter(){const previous=select.value;const matches=findLanguages(data.nodes,search.value);select.replaceChildren();for(const n of matches){const opt=el('option',`${n.name} (${n.gc})`);opt.value=String(n.id);select.append(opt);}select.disabled=!matches.length;if(matches.some(n=>String(n.id)===previous))select.value=previous;render();}
  search.addEventListener('input',filter);select.addEventListener('change',render);filter();
}catch(e){$('status').textContent=`Gagal memuat data: ${e.message}. Jalankan melalui HTTP server (lihat README).`;}
