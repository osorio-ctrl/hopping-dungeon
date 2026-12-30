import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decode} from '../web/mage/skin.js';
import {pose,twist} from '../web/mage/procedural.js';
import {actions,sampleAction} from '../web/mage/handling.js';
import {actionGlb} from '../web/mage/export.js';
import {size,column,describe,sub} from '../web/mage/matching.js';
import {book,balls} from './fixtures/elemental/book.js';

const binary=readFileSync('web/mage/maga.glb');
const scale=rig=>size(column(rig.bones[31].global,0));
function player(){
 const rig=decode(binary),m=rig.bones.map(b=>b.local);
 return {rig,frame(name,t,walk){
   const visible=sampleAction(rig,m,name,t,twist,walk);
   rig.palette();
   const hand=describe(i=>rig.bones[i].global).slice(0,3);
   return {visible,hand};
 }};
}
test('Manos libres en locomoción y ataque físico, con balanceo al correr',()=>{
 const {rig,frame}=player();
 for(const action of ['Idle','Run','Walk','Jump','Attack','Dodge','Sit','Fly','Fall','Swim']){
   for(let i=0;i<=40;i++){
     const walk=action==='Walk';
     assert.equal(frame(walk?'Run':action,i/40,walk).visible,false);
     assert(scale(rig)<.0001,action);
   }
 }
 assert(frame('Run',.25).hand[2]-frame('Run',.75).hand[2]>.4);
});
test('Busca el mango en la espalda, lo trae al frente y lo guarda',()=>{
 const {frame}=player();
 assert(!frame('Draw',0).visible);
 const back=frame('Draw',.125);
 assert(!back.visible&&back.hand[2]<-.2&&back.hand[1]>.2);
 const ready=frame('Draw',.5);
 assert(ready.visible&&ready.hand[2]>.2);
 assert(size(sub(back.hand,frame('Draw',1-.32*.34).hand))<.001);
 assert(!frame('Draw',1).visible);
 for(const action of ['Charge','Spell','Shield']){
   assert(!frame(action,0).visible);
   assert(frame(action,.5).visible);
   assert(!frame(action,1).visible);
 }
});
test('Las recetas y las cuatro bolas sacan el bastón para lanzar y lo devuelven',()=>{
 const rig=decode(binary),step=pose(null,null,rig);
 for(const spell of [...book,...balls]){
   const c={spell,level:3,duration:1.2};
   for(const progress of [0,.19,.49,.84,1]){
     c.progress=progress;
     const result=step('Spell',progress,.03,{lon:0,lat:0,range:10},0,0,()=>0,null,c);
     assert.equal(result.staff,progress>0&&progress<1,spell.name);
     assert.equal(result.motion.handling,progress===.49?undefined:progress<.5?'draw':'stow');
   }
 }
});
test('El GLB descargable reproduce el gesto y la visibilidad del visor',()=>{
 const baked=decode(actionGlb(binary)),{rig,frame}=player();
 assert.deepEqual(Object.keys(baked.clips),Object.keys(actions));
 for(const name of Object.keys(actions)){
   for(const t of [0,.25,.5,.75,1]){
     frame(name,t);
     assert(baked.sample(name,t).every(Number.isFinite));
     assert(Math.abs(scale(baked)-scale(rig))<.015,name);
     for(const bone of [14,26,32]){
       const xyz=r=>column(r.bones[bone].global,12);
       assert(size(sub(xyz(rig),xyz(baked)))<.025,name+' '+t+' '+bone);
     }
   }
 }
});
