import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadDorsal} from '../web/leviatham/dorsal.js';
import {build} from '../web/leviatham/geometry.js';

const model=build(await loadDorsal(async path=>new Blob([await readFile('web/'+path)]).stream()));
const part=name=>model.landscape.find(p=>p.name.startsWith(name));
test('Londres, el valle y la cuenca comparten la columna de Leviatham',()=>{
 assert.equal(model.source,'AccuCities TQ3280');
 for(const name of ['Valle','Manantial','Lago de los Ecos','WATER','The_shard','ROAD','RAIL_BRIDGE','HIGH_DETAIL_BUILDINGS_2']){
   const patch=part(name);
   assert(patch,name);
   assert.equal(patch.roots[5],-1);
   const {points,indices}=patch.mesh;
   assert(points.every(Number.isFinite));
   assert(indices.length>0&&indices.length%3===0);
   assert(indices.every(i=>i<points.length/11));
 }
 const peak=part('The_shard').mesh.points.filter((_,i)=>i%11===1);
 assert(Math.max(...peak)>1900);
 assert(model.floor(7310,0)<948&&model.floor(7300,980)>948);
 for(const [edge,x] of [['Manantial',3000],['Lago de los Ecos',5600]]){
   const span=name=>{
     const p=part(name).mesh.points,z=[];
     for(let i=0;i<p.length;i+=11)if(p[i]===x&&p[i+1]===1110)z.push(p[i+2]);
     assert(z.length>=2);
     return [Math.min(...z),Math.max(...z)];
   };
   const a=span(edge),b=span('WATER');
   assert(a.every((v,i)=>Math.abs(v-b[i])<.2));
 }
});
test('Las aletas siguen la transparencia del manto y los ojos conservan su capa',()=>{
 const layer=new Uint8Array(model.count);
 for(const b of model.batches){
   assert(b.values.every(Number.isFinite));
   for(const i of b.indices)layer[i]=b.layer;
 }
 for(const [name,id] of [['Aletas',1],['Iris',12],['Órbita',10]]){
   const groups=model.groups.filter(g=>g.name.startsWith('01 · '+name));
   assert.equal(groups.length,2);
   for(const {start,end} of groups)assert(end>start&&layer.slice(start,end).every(v=>v===id));
 }
});
test('Las raíces del bosque siguen el suelo y dejan libre el Támesis',()=>{
 let trees=0;
 for(const {roots,name,from} of model.landscape){
   if(name!=='trees'||from)continue;
   for(let i=0;i<roots.length;i+=6){
     const [x,y,z]=roots.subarray(i,i+3);
     assert(x<3000||x>5600||Math.abs(z)>1300);
     assert(Math.abs(model.floor(x,z)-y-.55)<.01);
     if(x>6750&&x<8200)assert(y>948);
     trees++;
   }
 }
 assert(trees>800&&trees===model.trees);
});
