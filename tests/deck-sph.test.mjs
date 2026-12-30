import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from '../web/leviatham/geometry.js';
import {loadDorsal} from '../web/leviatham/dorsal.js';
import {migratingSpine} from '../web/leviatham/motion.js';
import {hydraulics} from '../web/leviatham/hydraulics.js';
import {deckSPH} from '../web/leviatham/deckSPH.js';
import {SPH} from '../web/ink/sph.js';

test('Globe uses the approved SPH solver, spills freely and recharges on emersion',async()=>{
 const model=build(await loadDorsal(f=>new Response(readFileSync('web/'+f)).body));
 const deck=deckSPH(model),flow=hydraulics(model,deck),spine=migratingSpine();
 assert(deck.water instanceof SPH);
 assert(!model.landscape.some(p=>p.name==='overflow'||p.name==='runoff'));
 assert(model.landscape.filter(p=>[4,5].includes(p.mesh.points[6])).every(p=>p.count===0));
 let clock=0;
 function advance(z,n){
   for(let j=0;j<n;j++)flow.update(1/60,spine(clock+=.01,.012),{z,pitch:.012,speed:22},[1,2]);
   assert(Math.abs(flow.inventory())<.01);
   assert(deck.pack({x:0,y:1},flow.parts).every(Number.isFinite));
 }
 advance(6000,270);
 assert(deck.stats.white>0&&deck.free.n>0);
 // The transparent deck must not submit its water, but attacks remain.
 const course={x:0,y:1},spray=[{x:5200,y:2500,z:0,u:0,v:0,w:0,m3:2000,stream:'pressure'}];
 const packed=deck.pack(course,spray).slice(),attack=packed.subarray(deck.end);
 assert.ok(deck.end>0&&attack.length===5);
 assert.deepEqual(deck.pack(course,spray,0,false),attack);
 assert.equal(deck.end,0);assert(Math.abs(flow.inventory())<.01);
 advance(-5500,90);assert.equal(deck.water.n,0);
 advance(6000,60);assert(deck.water.n>3000&&deck.stats.filled>0);
});

test('The spring refills a dry flying deck without dipping into the ocean',async()=>{
 const model=build(await loadDorsal(f=>new Response(readFileSync('web/'+f)).body));
 const deck=deckSPH(model),flow=hydraulics(model,deck),spine=migratingSpine();
 const {water,stats}=deck;
 water.n=0;
 const initialBalance=flow.inventory();
 for(let i=0;i<660;i++){
   flow.update(1/60,spine(i*.024,0),{z:83500,pitch:0,speed:4200},[8,-3]);
   assert(water.n+deck.free.n<=water.x.length);
 }
 assert.equal(stats.filled,0);
 assert.equal(stats.jets,220);
 assert(stats.generated>=water.initial);
 assert(water.n>water.initial*.8);
 assert(Math.abs(flow.inventory()-initialBalance)<.01);
 assert(deck.pack({x:0,y:1},flow.parts).every(Number.isFinite));
 const previous=stats.jets;
 for(let i=0;i<180;i++)flow.update(1/60,spine(i*.02,.8),{z:16000,pitch:.8,speed:1600},[18,5]);
 assert(stats.jets>previous);
 assert(Math.abs(flow.inventory()-initialBalance)<.01);
});
