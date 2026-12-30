import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadDorsal} from '../web/leviatham/dorsal.js';
import {garden} from '../web/leviatham/garden.js';
import {streetMap} from '../web/leviatham/footing.js';
import {build} from '../web/leviatham/geometry.js';

const model=build(await loadDorsal(async path=>new Blob([await readFile('web/'+path)]).stream()));
const part=name=>model.landscape.find(p=>p.name.startsWith(name));
test('Londres, el valle y la cuenca comparten la columna de Leviatham',()=>{
 assert.equal(model.source,'AccuCities TQ3280');
 for(const name of ['Valle','Manantial','Lago de los Ecos','WATER','Barrios','ROAD','RAIL_BRIDGE']){
   const patch=part(name);
   assert(patch,name);
   assert.equal(patch.roots[5],-1);
   const {points,indices}=patch.mesh;
   assert(points.every(Number.isFinite));
   assert(indices.length>0&&indices.length%3===0);
   assert(indices.every(i=>i<points.length/11));
 }
 const shard=model.groups.find(g=>g.name.startsWith('The Shard'));
 let peak=0;
 for(const b of model.batches)b.indices.forEach((id,i)=>{
   if(id>=shard.start&&id<shard.end)peak=Math.max(peak,b.values[18*i+1]);
 });
 assert(peak>1900);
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
 let trees=0,urban=0;
 const channel=part('WATER').mesh.points;
 for(const {roots,name,from} of model.landscape){
   if(name!=='trees'||from)continue;
   for(let i=0;i<roots.length;i+=6){
     const [x,y,z]=roots.subarray(i,i+3);
     if(x>=3000&&x<=5600&&Math.abs(z)<=1300){
       const f=(x-3000)/20,i=Math.floor(f),t=f-i;
       const edge=j=>channel[(43*i+j)*11+2]*(1-t)+channel[(43*(i+1)+j)*11+2]*t;
       assert(y>1110 && (z<edge(0)||z>edge(42)),[x,y,z]);
       urban++;continue;
     }
     assert(Math.abs(model.floor(x,z)-y-.55)<.01);
     if(x>6750&&x<8200)assert(y>948);
     trees++;
   }
 }
 assert(urban>200&&urban===model.city.trees);
 assert(trees>800&&trees===model.trees);
});
test('Londres sustituye los bloques FBX por barrios, torres y calles de vóxeles',()=>{
 for(const name of ['Trees','The_shard','HIGH_DETAIL_BUILDINGS','Glass','Frame'])assert(!part(name));
 const {plots,chimneys,dormers,lamps,benches,signs,towers,paving}=model.city;
 assert(plots>1000&&chimneys>400&&dormers>400);
 assert(lamps>300&&benches>150&&signs>200&&paving>8500&&towers>=10);
 const {points:p}=part('Barrios').mesh,tones=new Set(),heights=new Set();
 for(let i=0;i<p.length;i+=11){
   assert.equal(p[i]%5,0);assert.equal(Math.abs(p[i+2]%5),0);
   if(p[i+6]===10)tones.add(p[i+3]);
   if(p[i+6]===11)heights.add(p[i+1]);
 }
 assert(tones.size>9&&heights.size>35);
 for(const name of ['London Bridge','Paseo ·','The Shard','Aguja ·']){
   const g=model.groups.find(g=>g.name.startsWith(name));
   assert(g&&g.end>g.start+80);
 }
 assert.equal(model.landscape.filter(p=>p.name.startsWith('WATER')).length,1);
});
test('El valle original conserva caras inclinadas y la cubierta de Londres',()=>{
 const {points:v,indices:t}=part('Valle').mesh;
 assert.ok(part('Acantilado')&&part('GREEN_SPACE')&&part('MAN_MADE_SURFACE'));
 let slopes=0;
 for(let i=0;i<t.length;i+=3){
   const a=t[i]*11,b=t[i+1]*11,c=t[i+2]*11;
   if(v[a+1]!==v[b+1]&&v[a]!==v[c]&&v[b+2]!==v[c+2])slopes++;
 }
 assert.ok(slopes>100);
 assert.equal(part('Valle').mesh.distant,undefined);
});

const stepped=build(await loadDorsal(async path=>new Blob([await readFile('web/'+path)]).stream(),false,true));
test('Exposed terrain is terraced and covers the original lake, valley and city survey only once',()=>{
 for(const name of ['Valle','TERRAIN']){
   const {points:v,indices:t,tiles}=stepped.landscape.find(p=>p.mesh.tiles&&p.name.startsWith(name)).mesh;
   assert.equal(tiles.reduce((sum,tile)=>sum+tile.count,0),t.length);
   let tops=0,walls=0;
   for(let i=0;i<t.length;i+=3){
     const a=11*t[i],b=11*t[i+1],c=11*t[i+2];
     if(v[a+1]===v[b+1]&&v[a+1]===v[c+1])tops++;
     else{
       assert(v[a]===v[b]&&v[b]===v[c]||v[a+2]===v[b+2]&&v[b+2]===v[c+2]);
       walls++;
     }
   }
   assert(walls>100&&tops>100);
 }
 assert.equal(stepped.landscape.find(p=>p.name.startsWith('Acantilado')),undefined);
 assert.equal(stepped.landscape.find(p=>p.name==='GREEN_SPACE'),undefined);
 assert(!stepped.landscape.some(p=>p.name==='MAN_MADE_SURFACE'));
});

test('Rider, meadow and voxel tree trunks share a moving rest frame outside London',()=>{
 const model=stepped;
 const streets=streetMap(model),g=garden(model),q={x:7630,z:890};
 q.y=streets.sample(q.x,q.z).height;
 assert.equal(q.y,model.floor(q.x,q.z));
 assert.equal(q.y,model.meadow(q.x,q.z));
 assert(g.select(q));assert(!g.select(q));
 assert(g.stats.herbs>30&&g.stats.grass>1000);
 const b=g.patches[0],v=b.roots;
 assert(b.mesh.indices.length>=30);
 for(let i=0;i<b.count*6;i+=6){
   const y=model.floor(v[i],v[i+2]);
   assert(Math.abs(v[i+1]-y)<.03);
 }
 const t=model.landscape.find(p=>p.name==='trees'&&!p.from&&p.x>6800).roots;
 const [x,y,z]=t;
 assert(streets.blocked(x,z,y+1,{x:x+10,z}));
 assert(!streets.blocked(x+1,z,y+1,{x,z}));
 assert(g.select({x:5100,z:1.52}));assert.equal(g.stats.grass,0);
});
