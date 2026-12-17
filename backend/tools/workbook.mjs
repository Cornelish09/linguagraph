// Optional snapshot companion. Run from backend with the bundled Artifact Tool.
import fs from 'node:fs/promises';
import path from 'node:path';
import { Workbook, SpreadsheetFile } from '@oai/artifact-tool';
const read = async p => JSON.parse(await fs.readFile(p, 'utf8'));
const id=(await read('config.json')).experiment_id;
const base=path.join('experiments',id);
const get=name=>read(path.join(base,'export',name+'.json'));
const man=await get('manifest');
if (man.experiment_id!==id) throw Error('ID');
const {benchmark,stability,link,clustering}=await get('metrics');
const evidence=await get('evidence');
const nodes=await get('nodes');
const wb=Workbook.create();
function sheet(name,title,source,headers,rows,widths,decimal=[]){
  const sh=wb.worksheets.add(name);
  sh.showGridLines=false;
  const block=(r,n)=>sh.getRangeByIndexes(r,0,n,headers.length);
  block(1,1).format.font={bold:true,size:15,color:'#19365D'};
  block(1,1).format.rowHeight=26;
  sh.getRange('A2').values=[[title]];
  sh.getRange('A3').values=[[id+'     /     '+source]];
  block(2,1).format.font={size:10,color:'#40617B'};
  block(2,1).format.rowHeight=22;
  block(4,1).values=[headers];
  block(4,1).format={fill:'#1C426A',font:{color:'#FFFFFF',bold:true},rowHeight:25,horizontalAlignment:'center',verticalAlignment:'center'};
  block(5,rows.length).values=rows;
  block(5,rows.length).format.rowHeight=20;
  widths.forEach((w,i)=>sh.getRangeByIndexes(4,i,rows.length+1,1).format.columnWidth=w);
  for (const col of decimal) sh.getRangeByIndexes(5,col,rows.length,1).setNumberFormat('0.0000');
  rows.forEach((r,i)=>{
    if (r[0]==='GraphSAGE') block(5+i,1).format.fill='#DDF1EB';
    else if (i%2) block(5+i,1).format.fill='#F0F5F9';
  });
  sh.freezePanes.freezeRows(5);
  return sh;
}
const main=sheet('Benchmark','Kemiripan leksikal pada '+nodes.length+' varietas Austronesia',
 'ASJP v21 dan Glottolog 5.4 (rekonstruksi)     /     analysis/benchmark.csv',
 ['Model','K rata-rata','Silhouette','NMI d3','ARI d3','AUC','AP','SD AUC','SD AP','Split'],
 benchmark.map(r=>[r.model,r.k_mean,r.silhouette_mean,r.nmi_mean,r.ari_mean,r.auc_mean,r.ap_mean,r.auc_std,r.ap_std,r.link_splits]),
 [26,15,15,13,13,13,13,13,13,10],[1,2,3,4,5,6,7,8]);
main.getRange('A18:A21').values=[
 ['AUC dan AP mengukur rekonstruksi edge. Tiga split berpasangan, simpangan baku sampel. Sel kosong berarti metrik tidak berlaku.'],
 ['Ward memakai vektor penuh. Silhouette bergantung pada ruang masing-masing. Lexical mencapai batas pencarian K.'],
 ['NMI dan ARI memakai '+clustering[0].d3_n+' varietas yang memenuhi syarat pada kedalaman 3 setelah prediksi dibekukan.'],
 ['Sumber data tersedia di https://github.com/lexibank/asjp/tree/v21 dan https://glottolog.org/meta/downloads'] ];
main.getRange('A18:A21').format.rowHeight=20;
sheet('Stabilitas','Konsistensi antar-seed','export/seed_stability.csv     /     Rerata tiga pasangan seed. Jaccard pada '+man.top+' peringkat teratas.',
 ['Model','ARI partisi','ρ LOF','Jaccard LOF','ρ Isolation Forest','Jaccard Isolation Forest'],
 stability.map(r=>[r.model,r.ari,r.lof_rho,r.lof_j5,r.iforest_rho,r.iforest_j5]),[24,16,16,18,24,28],[1,2,3,4,5]);
sheet('Pencilan','Kandidat pencilan leksikal GraphSAGE','export/evidence.json     /     Frekuensi masuk '+man.top+' teratas dari tiga seed. Peringkat 1 menunjukkan skor tertinggi.',
 ['Varietas ASJP','Glottocode','Konsep','Frekuensi LOF','Frekuensi IF','LOF 0','LOF 1','LOF 2','IF 0','IF 1','IF 2'],
 evidence.map(r=>[r.id,r.gc,r.coverage,r.seed_hits.lof,r.seed_hits.iforest,...r.ranks.lof,...r.ranks.iforest]).sort((a,b)=>b[3]-a[3]||b[4]-a[4]),
 [40,17,12,19,18,10,10,10,10,10,10]);
sheet('Per seed','Pengukuran graf utama per seed','learn/link.csv dan analysis/clustering.csv     /     Kontrol deterministik memakai satu partisi graf penuh.',
 ['Model','Seed','K','Silhouette','DB','CH','NMI d3','ARI d3','AUC','AP'],
 link.filter(r=>r.variant==='main').map(r=>{
 const x=clustering.find(x=>x.variant==='main'&&x.model===r.model&&x.seed===r.seed);
 return [r.model,r.seed,x?.k??null,x?.silhouette??null,x?.db??null,x?.ch??null,x?.nmi??null,x?.ari??null,r.auc,r.ap];
 }),[24,10,9,15,12,16,13,13,13,13],[3,4,5,6,7,8,9]);
wb.recalculate();
console.log((await wb.inspect({kind:'table',range:'Benchmark!A5:J7',include:'values',tableMaxRows:3,tableMaxCols:10})).ndjson);
console.log((await wb.inspect({kind:'match',searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME[?]|#N/A|#NUM!|#NULL!',options:{useRegex:true,maxResults:10}})).ndjson);
if(process.argv[2]){
  for(const [name,range] of [['Benchmark','A1:J22'],['Stabilitas','A1:F11'],['Pencilan','A1:K12'],['Per seed','A1:J14']]){
    const png=await wb.render({sheetName:name,range,scale:1,format:'png'});
    await fs.writeFile(path.join(process.argv[2],name+'.png'),new Uint8Array(await png.arrayBuffer()));
  }
}
await (await SpreadsheetFile.exportXlsx(wb)).save(path.join(base,'results.xlsx'));
