import test from 'node:test';
import assert from 'node:assert/strict';
import {castsIsland} from '../web/leviatham/shadow.js';
import {hydraulics} from '../web/leviatham/hydraulics.js';
import {migratingSpine} from '../web/leviatham/motion.js';
import {loadDorsal} from '../web/leviatham/dorsal.js';
import {build} from '../web/leviatham/geometry.js';
import {readFileSync} from 'node:fs';

test('Only the solid island and city enter the anatomical shadow pass',async()=>{
 const model=build(await loadDorsal(f=>new Response(readFileSync('web/'+f)).body));
 const casters=model.landscape.filter(castsIsland);
 assert(casters.some(p=>p.name.startsWith('Valle')));
 assert(casters.some(p=>p.name.startsWith('Barrios')));
 for(const p of model.landscape){
   if([4,5,7,30,31,32].includes(p.mesh.points[6])||['jet','falls','displacement'].includes(p.name))
     assert(!castsIsland(p),p.name);
 }
});

test('Repeated waterfall impacts conserve mass without raising a second sea',()=>{
 const deck={water:{initial:0,n:0},free:{n:0},stats:{filled:0,generated:0},
   update(dt,bones,pose,wind,hit){
     for(let j=0;j<10;j++){this.stats.generated++;hit(0,0)}
   }};
 const flow=hydraulics({landscape:[]},deck),spine=migratingSpine()(.5,0);
 for(let i=0;i<18;i++)flow.update(.08,spine,{z:2700,pitch:0,speed:0},[0,0]);
 assert.equal(flow.stats.returned,180*30**3);
 assert(Math.abs(flow.inventory())<.01);
 assert(flow.sea.foam.some(x=>x>0));
 assert(Math.abs(flow.seaAt(0,0)[0])<.001);
});
