import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {findLanguages,neighborsFor} from './data.mjs';
const d=JSON.parse(readFileSync(new URL('../data/baseline.json',import.meta.url),'utf8'));
test('real snapshot size and provenance',()=>{assert.equal(d.nodes.length,453);assert.equal(d.edges.length,5115);assert.equal(d.status,'legacy_unreproduced');assert.equal(d.summary.spatial_gnn_trained,false);});
test('find exact Glottocode and no results',()=>{assert.equal(findLanguages(d.nodes,'KOLA1285')[0].name,'KOLA');assert.equal(findLanguages(d.nodes,'not-a-language-0000').length,0);});
test('neighbors resolve, sort, and count each edge twice',()=>{let count=0;for(const n of d.nodes){const a=neighborsFor(d,n.id);count+=a.length;assert.ok(a.every(e=>e.node&&e.node.id!==n.id));assert.ok(a.every((e,i)=>i===0||a[i-1].distance<=e.distance));}assert.equal(count,2*d.edges.length);});
