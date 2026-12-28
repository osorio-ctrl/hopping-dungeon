import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {decode} from '../web/mage/skin.js';
import {pose} from '../web/mage/procedural.js';
import {tails} from '../web/mage/hair.js';
import {actionGlb} from '../web/mage/export.js';
import {pos,size,sub} from '../web/mage/matching.js';

const bytes=readFileSync('web/mage/maga.glb');
function setup(hz=60){
 const rig=decode(bytes),step=pose(null,null,rig),global=i=>rig.bones[i].global;
 const offset=i=>sub(pos(global(i+3)),pos(global(i)));
 let frame=0;
 function run(frames,side,forward=0,speed=0){
   for(let i=0;i<frames;i++){
     const phase=(++frame/hz/1.25)%1;
     step('Fall',phase,1/hz,{lon:0,lat:0,range:10},0,0,()=>0,
       {u:forward,v:-side},null,{action:'Fall',speed,direction:Math.PI/2,vy:-8});
     rig.palette();
   }
   return [offset(15),offset(27)];
 }
 return {rig,run,global};
}

test('Caer descarta las rotaciones del clip y deja libres los huesos en el GLB',()=>{
 const rig=decode(bytes);
 for(const t of [0,.15,.55,.89,1]){
   rig.sample('Fly',.41);rig.sample('Fall',t);
   for(const i of tails)assert.deepEqual(rig.bones[i].rotation,[0,0,0,1]);
 }
 const animations=decode(actionGlb(bytes)).data.animations;
 const hasHair=name=>animations.find(a=>a.name===name).channels.some(c=>tails.includes(c.target.node));
 assert(!hasHair('Fall'));assert(!hasHair('Jump'));assert(hasHair('Idle'));
});

test('En calma ambas puntas cuelgan y la cadena conserva sus longitudes con ráfagas',()=>{
 const {rig,run,global}=setup();
 for(let i=0;i<180;i++){
   for(const v of run(1,0))assert(v[1]<-.54);
 }
 for(let i=0;i<180;i++){
   for(const v of run(1,i<90?-50:50,-40))assert(v[1]<-.1);
   for(const j of [16,17,18,28,29,30]){
     const length=size(sub(pos(global(j)),pos(global(j-1))));
     assert(Math.abs(length-size(rig.bones[j].translation))<1e-5);
   }
 }
});
test('El viento mueve ambas coletas con inercia y la gravedad las vuelve a centrar',()=>{
 const {run}=setup();
 const still=run(75,0),right=run(75,15),turn=run(1,-15),left=run(74,-15),rest=run(150,0);
 for(const i of [0,1]){
   assert(right[i][0]>still[i][0]+.1);
   assert(turn[i][0]>still[i][0]+.08);
   assert(left[i][0]<still[i][0]-.1);
   assert(size(sub(still[i],rest[i]))<.015);
 }
});
test('El aire relativo depende del movimiento y converge a distintas tasas de refresco',()=>{
 const calm=setup().run(60,0),matched=setup().run(60,0,6,6),moving=setup().run(60,0,0,6);
 const low=setup(30).run(30,9),high=setup(120).run(120,9);
 for(const i of [0,1]){
   assert(size(sub(matched[i],calm[i]))<.001);
   assert(moving[i][2]<calm[i][2]-.1);
   assert(size(sub(low[i],high[i]))<.02);
 }
});

// Measure positions relative to the ties. The body changes pose at the apex,
// so local joint angles and world-space tip heights alone can be misleading.
function trajectory(){
 const rig=decode(bytes),step=pose(null,null,rig);
 return (action,vy,wind,phase=.5,dt=1/60)=>{
   step(action,phase,dt,{lon:0,lat:0,range:10},0,0,()=>0,
     {u:0,v:-wind},null,{action,speed:0,direction:0,vy});
   rig.palette();
   return [15,27].map(i=>sub(pos(rig.bones[i+3].global),pos(rig.bones[i].global)));
 };
}
test('El cambio de clip conserva el impulso incluso con una ráfaga contraria en el ápice',()=>{
 const run=trajectory();
 for(let i=0;i<20;i++)run('Idle',0,0);
 for(let i=0;i<30;i++)run('Jump',8-i*.25,0);
 const a=run('Jump',.5,9),b=run('Jump',.25,9);
 const paused=run('Fall',0,-4,0,0);
 const c=run('Fall',0,-4,0);
 let later;
 for(let i=1;i<=23;i++)later=run('Fall',-i*.25,-4,i/75);
 for(const j of [0,1]){
   assert(size(sub(paused[j],b[j]))<1e-6);
   assert(b[j][0]>a[j][0]);
   assert(c[j][0]>b[j][0]);
   assert(later[j][0]<c[j][0]);
 }
});
test('El salto y el viento tienen efectos simultáneos y el aterrizaje amortigua el impulso',()=>{
 function sample(jump,wind){
   const run=trajectory();
   for(let i=0;i<20;i++)run('Idle',0,0);
   for(let i=0;i<32;i++)run('Jump',jump?8-i*.25:0,wind);
   const apex=run('Fall',0,wind,0);
   for(let i=1;i<32;i++)run('Fall',jump?-i*.25:0,wind,i/75);
   const landing=run('Idle',0,0);
   let rest;
   for(let i=0;i<180;i++)rest=run('Idle',0,0);
   return {apex,landing,rest};
 }
 const both=sample(true,6),wind=sample(false,6),jump=sample(true,0);
 for(const i of [0,1]){
   assert(size(sub(both.apex[i],wind.apex[i]))>.02);
   assert(both.apex[i][0]-jump.apex[i][0]>.07);
   assert(size(sub(both.landing[i],jump.landing[i]))>.06);
   assert(size(sub(both.rest[i],jump.rest[i]))<.002);
 }
});
