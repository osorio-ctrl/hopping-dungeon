import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {errantGlb} from '../web/mage/errant.js';
import {decode} from '../web/mage/skin.js';
import {pose} from '../web/mage/procedural.js';
import {swimBearing} from '../web/mage/aquatic.js';
import {locomotion,advance} from '../web/mage/motion.js';
import {plantFeet,pushOff,swimOrigin,footing,bedFooting} from '../web/mage/wading.js';
import {buoyancy} from '../web/anywater/depth.js';

test('Seafloor steps and push-off keep root continuous at 30, 60 and 120 Hz',()=>{
 for(const fps of [30,60,120]){
   const b={...locomotion(),action:'Swim',depth:4,swimming:true,immersionBlend:1};
   const wet=footing(0,9,true),bed=bedFooting(wet,{floor:-Infinity,ceiling:Infinity});
   const dt=1/fps;
   for(let i=0;i<2*fps&&!b.onBed;i++){
     buoyancy(b,1,9,dt);
     const z=swimOrigin(wet,b);
     if(plantFeet(b,9,Infinity,1,dt))assert.ok(Math.abs(swimOrigin(bed,b)-z)<.014);
   }
   assert.ok(b.onBed&&!b.swimming);
   advance(b,{lon:0,lat:0},{direction:0,strength:1},dt,()=>bed);
   assert.equal(b.action,'Walk');
   b.immersionBlend=0;
   const y=swimOrigin(bed,b);
   pushOff(b);
   assert.equal(swimOrigin(wet,b),y);
   buoyancy(b,0,9,dt);
   assert.ok(b.swimming&&b.depth<7.5);
   assert.equal(plantFeet(b,9,Infinity,0,dt),false);
 }
});
test('The swimmer steers along the shorter arc, banks and keeps a continuous stroke',()=>{
 const b={action:'Swim',swimming:true,depth:3,speed:3.9};
 let a=swimBearing(Math.PI-.02,-Math.PI+.02,b,1/60);
 assert.ok(b.turnRate>0&&b.turnRate<.1);
 const rig=decode(errantGlb(readFileSync('web/mage/maga.glb')));
 const step=pose(null,null,rig);
 let prev,peak=0,rate=0;
 for(let i=0;i<300;i++){
   b.depth=i<100?0:3;
   const next=swimBearing(a,i<120?Math.PI:Math.PI*1.5,b,1/60);
   assert.ok(Math.abs(next-a)<.071);a=next;
   rate=Math.max(Math.abs(b.turnRate),rate);
   const j=step('Swim',0,1/60,{lon:0,lat:0,range:8},0,0,()=>0,{u:0,v:0},null,b).joints;
   if(prev)for(const id of [4,9,12,14,21,24,26])
     peak=Math.max(peak,Math.hypot(...prev[id].map((x,k)=>x-j[id][k])));
   prev=j;
 }
 assert.ok(rate>2&&Math.abs(b.turnRate)<.01);
 assert.ok(peak>.015&&peak<.16);
});
test('A swimmer cannot plant feet in open water, on the ceiling or in a cramped gap',()=>{
 const b={swimming:true,depth:7.5,sink:0};
 assert.equal(plantFeet(b,20,Infinity,1,.01),false);
 assert.equal(plantFeet(b,9,-7,1,.01),false);
 assert.equal(plantFeet(b,9,Infinity,-1,.01),false);
});

test('steering changes both limb chains in local space, including wrists, knees and ankles',()=>{
 const mesh=errantGlb(readFileSync('web/mage/maga.glb'));
 const ids=[1,3,4,7,8,9,11,12,13,19,20,21,23,24,25];
 function sample(fps,course,depth){
   const rig=decode(mesh),step=pose(null,null,rig);
   const body={action:'Swim',swimming:true,speed:3.6,depth,sink:depth?1.4:0};
   const focus={lon:0,lat:0,range:8};
   let bearing=0;
   for(let i=0;i<fps*1.4;i++){
     bearing=swimBearing(bearing,i<fps?0:course,body,1/fps);
     // Hold the root rotation fixed to measure articulation alone.
     step('Swim',0,1/fps,focus,0,0,()=>0,{u:0,v:0},null,body);
   }
   return ids.map(id=>Array.from(rig.bones[id].local.slice(0,12)));
 }
 const delta=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 for(const depth of [0,6]){
   const left=sample(60,-Math.PI/2,depth),right=sample(60,Math.PI/2,depth);
   for(const [i,id] of ids.entries())assert.ok(delta(left[i],right[i])>.025,'symmetric joint '+id);
   for(const fps of [30,120]){
     const again=sample(fps,Math.PI/2,depth);
     for(const [i,id] of ids.entries())assert.ok(delta(again[i],right[i])<.25,'unstable joint '+id);
   }
 }
});
