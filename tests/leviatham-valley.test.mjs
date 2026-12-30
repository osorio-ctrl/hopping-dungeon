import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from '../web/leviatham/geometry.js';
import {loadDorsal} from '../web/leviatham/wild.js';
import {streetMap} from '../web/leviatham/footing.js';
import {banks} from '../web/leviatham/riverBanks.js';
import {escort} from '../web/leviatham/escort.js';
import {deckSPH} from '../web/leviatham/deckSPH.js';
import {migratingSpine} from '../web/leviatham/motion.js';

import {deckLayers} from '../web/leviatham/landRenderer.js';
import {deckFade} from '../web/leviatham/deckFade.js';
import {streetFrame} from '../web/leviatham/footing.js';
import {deckDrops} from '../web/leviatham/inkSurface.js';

const requested=[];
const model=build(await loadDorsal(path=>{
 requested.push(path);
 return new Response(readFileSync('web/'+path)).body;
}));
test('both live cameras use the uninhabited bed and load the valley and the Earth elevation data',()=>{
 assert.deepEqual(requested,['leviatham/valley.bin','terrain/regions/aconcagua/metadata.json','terrain/regions/aconcagua/elevation.bin']);
 for(const f of ['viewer','world'])assert.match(readFileSync('web/leviatham/'+f+'.js','utf8'),/from '.\/wild.js'/);
 assert.equal(model.trees,0);
 assert.equal(model.count,28086);
 assert.ok(!model.city.blocks&&!model.city.lanes&&!model.traffic);
 assert.ok(escort(false).length>9&&escort(false).every(a=>!a.resident));
 for(const p of model.landscape){
   assert.doesNotMatch(p.name,/ROAD|RAIL|Barrios|trees|understory|grass|Acceso|Paseo|Bulevar/);
   assert.ok(p.mesh.points.every(Number.isFinite));
   assert.ok(p.mesh.indices.every(i=>i*11<p.mesh.points.length));
 }
});
test('the river follows the original banks, with continuous relief on both sides',()=>{
 const map=streetMap(model);
 for(let i=6;i<=124;i++){
   const x=3000+20*i,[lo,hi]=banks[i];
   assert.ok(model.floor(x,(lo+hi)/2)<1110);
   for(const z of [lo-240,hi+240]){
     const h=model.floor(x,z);
     assert.ok(h>1120);
     assert.equal(map.sample(x,z).height,h);
   }
   for(let z=-1240;z<=1240;z+=35)assert.ok(Number.isFinite(model.floor(x,z)));
 }
 assert.ok(model.floor(7310,0)<948&&model.floor(7300,980)>948);
});
test('the existing particle solver accepts the new bed through a dive and emersion',()=>{
 const sim=deckSPH(model),pose=migratingSpine();
 assert.ok(sim.water.initial>1000);
 for(const z of [6800,0,-2500,0,6800]){
   sim.update(1/60,pose(1,0),{z,pitch:0},[0,0],()=>{});
   assert.ok(sim.pack({x:0,y:1},[]).every(Number.isFinite));
 }
});

test('the central lattice meets the remaining survey on every edge',()=>{
 const {points:p,indices:idx}=model.landscape.find(part=>part.name.startsWith('Valle')).mesh;
 const edges=new Map();
 for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++){
   const a=idx[i+k],b=idx[i+(k+1)%3];
   if(p[a*11]<2900||p[a*11]>5700||Math.abs(p[a*11+2])>1390||
      p[b*11]<2900||p[b*11]>5700||Math.abs(p[b*11+2])>1390)continue;
   const key=Math.min(a,b)*p.length+Math.max(a,b);
   edges.set(key,(edges.get(key)??0)+1);
 }
 assert.ok(edges.size>50000);
 assert.equal([...edges.values()].filter(v=>v!==2).length,0);
 for(const x of [2939,2940,2941,5659,5660,5661]){
   for(let z=-1360;z<=1360;z+=2)assert.ok(Number.isFinite(model.floor(x,z)));
 }
});

test('the same Earth terrain model follows its measured guide, independently of the camera',async()=>{
 const {earthBed}=await import('../web/leviatham/earthBed.js');
 const read=name=>new Response(readFileSync('web/'+name)).body;
 const sample=await earthBed(read);
 // At this distance from the channel, only the regional relief controls height.
 for(const x of [3300,4100,4900,5400]){
   const z=1060;
   assert.ok(Math.abs(model.floor(x,z)-(1128+470*sample(x,z)))<.001);
 }
 const flat=await earthBed(name=>name.endsWith('.bin')
   ?new Response(new Uint8Array(readFileSync('web/'+name).length)).body:read(name));
 assert.ok(Math.abs(flat(4100,1060)-sample(4100,1060))>.01);
});

test('the two cameras reuse the actual wet meshes while SPH keeps its original seeds',()=>{
 const sim=deckSPH(model);
 const sheets=deckLayers(model).filter(p=>p.mesh.points[6]===4);
 assert.equal(sheets.length,3);
 for(const p of sheets){
   assert.match(p.name,/^(Manantial|Lago|WATER)/);
   const seed=model.landscape.find(q=>q.mesh===p.mesh);
   assert.equal(seed.count,0);
   assert.equal(p.count,seed.mesh.indices.length);
   assert.ok(p.count>0);
 }
 assert.ok(sim.water.initial>1000);
});
test('boarding hides only the deck draw packet, not sea spray, pressure jets or physics',()=>{
 const sim=deckSPH(model);
 sim.update(1/60,migratingSpine()(1,0),{z:6800,pitch:0},[0,0],()=>{});
 const course={x:0,y:1};
 const spray=['pressure','tidal'].map(stream=>({stream,x:1,y:500,z:1,u:0,v:0,w:0,m3:10}));
 const pack=()=>sim.pack(course,spray);
 const original=pack().slice(),end=sim.end;
 assert.ok(end>0);
 assert.equal(original.length,end+10);
 const half=deckDrops(pack(),end,.5);
 assert.deepEqual(half,original); // opacity only, never shrink the drops
 assert.deepEqual(half.subarray(end),original.subarray(end));
 assert.deepEqual(deckDrops(pack(),end,0),original.subarray(end));
 assert.deepEqual(deckDrops(pack(),end,1),original);
});

test('camera proximity alone fades SPH smoothly on the moving river in both directions',()=>{
 const fade=deckFade(deckLayers(model));
 const spine=migratingSpine()(1,.4);
 const eye=metres=>streetFrame(spine,4380,1110+metres,(banks[69][0]+banks[69][1])/2).pos;
 const near=eye(20),far=eye(3200);
 assert.equal(fade.update(spine,far,null,false,0),1);
 for(const [camera,target] of [[near,0],[far,1]]){
   let last=1-target;
   for(let i=0;i<65;i++){
     const value=fade.update(spine,camera,null,false,1/60);
     assert.ok(Math.abs(value-last)<.031);
     assert.ok(target?value>=last:value<=last);
     last=value;
   }
   assert.equal(last,target);
   assert.equal(fade.changing,false);
 }
 assert.ok(fade.update(spine,near,null,false,5)>.95);
 for(let i=0;i<12;i++)fade.update(spine,far,near,false,.1);
 assert.equal(fade.update(spine,far,near,false,.1),0);
 assert.equal(fade.update(spine,far,null,true,.1),0);
});
test('an intermediate zoom holds a partial opacity even with time paused',()=>{
 const fade=deckFade(deckLayers(model)),pose=migratingSpine()(0,0);
 const eye=streetFrame(pose,4380,1885,(banks[69][0]+banks[69][1])/2).pos;
 const value=fade.update(pose,eye,null,false,0);
 assert.ok(value>.3&&value<.7);
 assert.equal(fade.update(pose,eye,null,false,0),value);
});
