import test from 'node:test';
import assert from 'node:assert/strict';
import {encounter,advance,geo,local,ramContact,start,steer,stepArena,resolve,travel} from '../web/leviatham/battle.js';
import {collideHull} from '../web/leviatham/collision.js';
import {bindBody} from '../web/combat/injury.js';
import {migratingSpine} from '../web/leviatham/motion.js';
import {impactCue} from '../web/leviatham/phenomena.js';
import {seaPressure,pressureHeight} from '../web/water/pressure.js';
import {simulateWater} from '../web/water/simulation.js';
const point={lon:12,lat:5,z:0};
test('Hull probes distinguish spray, seabed, actual land and non-destructive previews',()=>{
 const actor={},cell={id:1,x:0,y:0,z:0},grid={cells:new Map([[1,cell]]),step:1,width:4,origin:[0,0,0]};
 let altitude=-7,wet=true,writes=0;
 bindBody(actor,grid,point,1,()=>[0,0,altitude]);
 const env={field:{earth:{crush(){writes++}}},strike(){writes++},surface:()=>({wet,z:0,depth:30})};
 const probe=preview=>collideHull(actor,{speed:100,heading:0},env,.016,true,preview);
 assert.equal(probe(false),undefined);
 altitude=-31;assert.equal(probe(false).q.z,-30);
 wet=false;altitude=1;assert.equal(probe(true),undefined);
 altitude=.4;assert.ok(probe(true));assert.equal(writes,0);
 const hit=probe(false);assert.equal(writes,2);
 const arena=encounter(),a={id:'ram',age:-.1,strength:0,arena};
 assert.equal(ramContact(a,hit.q),false);
 a.age=.65;a.strength=1;
 assert.equal(ramContact(a,hit.q),true);
 assert.deepEqual(impactCue(a,arena,true),[1,1,1]);
 stepArena(arena,.2);
 assert.equal(ramContact(a,hit.q),false);
 assert.equal(impactCue(a,arena,true)[1],0);
});
test('Pressure lowers the channel, raises the banks and follows the world after recentering',()=>{
 const pressure=seaPressure(),a=geo(point,[-450,0,0]),b=geo(point,[450,0,0]);
 pressure.push(a,b,100,1);
 pressure.update(.02,point,0);
 const trough=pressureHeight(pressure,0,0);
 assert.ok(trough<-.4&&pressureHeight(pressure,0,145)>0);
 const q=geo(point,[0,139,0]);
 pressure.update(0,q,0);
 assert.ok(Math.abs(pressureHeight(pressure,...local(q,point))-trough)<1e-6);
 pressure.update(0,q,30);assert.equal(pressure.count,0);
 pressure.update(3,q,0);assert.equal(pressure.count,0);
 const sea=simulateWater({ground:()=>-5,lakes:{},shore:{},runoff:()=>({})});
 sea.output.anchor=point;sea.pressure.push(point,point,280,2,1);sea.pressure.update(.1,point,0);
 assert.ok(sea.height(point)<-.5);
});
function run(id,preview,wet=true,z=1500){
 const e=encounter(),dt=.05,base={...point,z,pitch:0,heading:0,beat:0};
 const target=geo(base,[0,13000,-z]),a=start(id,base,target,preview,e,()=>.4),solve=migratingSpine();
 const events=[],env={surface:()=>({wet,z:0,depth:3500})};
 for(const op of ['pressure','splash','divide','drench','impact','shaft'])
   env[op]=(...args)=>events.push([op,...args]);
 for(let i=0;i<410;i++){
   const p={...base,beat:i*dt};stepArena(e,dt);
   const active=steer(a,p,null,dt);
   travel(e,p,active?a:null,dt,env);
   if(active)resolve(a,p,solve(p.beat,p.pitch,p),null,dt,env);
   advance(e,null,dt,env);
   if(id!=='beam')assert.equal(e.flash,0);
 }
 return events;
}
test('Beam, vortex and independent tails displace real water while preview remains read only',()=>{
 for(const id of ['beam','vortex','dragons']){
   const events=run(id,false);
   assert.ok(events.some(([op])=>op==='pressure'),id);
   if(id==='beam')assert.ok(events.some(([op])=>op==='divide'));
   if(id==='dragons')assert.ok(events.some(([op])=>op==='splash'));
   assert.deepEqual(run(id,true),[]);
 }
 const land=run('vortex',false,false);
 assert.ok(land.some(([op])=>op==='drench'));
 assert.ok(!land.some(([op])=>op==='pressure'||op==='splash'));
});
test('A dragon timing out in the sky does not generate a ground impact',()=>{
 const e=encounter(),at={...point,z:3100};
 e.entities.push({kind:'wyrm',age:1.2,life:1.22,seed:0,at,link:110,nodes:[at,geo(at,[0,-110,0])],
   velocity:[0,500,0],target:geo(at,[0,4000,0])});
 advance(e,null,.05,{surface:()=>({wet:false,z:0}),impact:()=>assert.fail('phantom hit')});
 assert.ok(e.entities.some(b=>b.kind==='blast'&&b.at.z>3000));
});
