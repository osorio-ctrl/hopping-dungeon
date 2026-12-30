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

const requested=[];
const model=build(await loadDorsal(path=>{
 requested.push(path);
 return new Response(readFileSync('web/'+path)).body;
}));
test('both live cameras use the uninhabited bed and load only the valley survey',()=>{
 assert.deepEqual(requested,['leviatham/valley.bin']);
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
