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
 advance(-5500,90);assert.equal(deck.water.n,0);
 advance(6000,60);assert(deck.water.n>3000&&deck.stats.filled>0);
});
