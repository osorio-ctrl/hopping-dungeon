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
 assert(!hasHair('Fall'));assert(hasHair('Idle'));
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
