export function findLanguages(nodes,query=''){
  const q=query.trim().toLowerCase();
  return nodes.filter(n=>`${n.name} ${n.gc}`.toLowerCase().includes(q)).sort((a,b)=>a.name.localeCompare(b.name)||a.id-b.id);
}
export function neighborsFor(dataset,id){
  const byId=new Map(dataset.nodes.map(n=>[n.id,n]));
  return dataset.edges.filter(e=>e.source===id||e.target===id).map(e=>({...e,node:byId.get(e.source===id?e.target:e.source)})).sort((a,b)=>a.distance-b.distance||a.node.id-b.node.id);
}
