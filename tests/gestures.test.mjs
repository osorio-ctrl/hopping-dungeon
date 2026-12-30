import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decode} from '../web/mage/skin.js';
import {pose} from '../web/mage/procedural.js';
import {styleOf} from '../web/mage/gestures.js';
import {book} from './fixtures/elemental/book.js';
import {point} from '../web/magic/field.js';
import {pos,sub,size,cross,unit,column,add} from '../web/mage/matching.js';

const data=readFileSync('web/mage/maga.glb');
const focus={lon:6,lat:45,range:16},air={u:0,v:0};
function setup(){
 const rig=decode(data),step=pose(null,null,rig);
 const bone=i=>rig.bones[i].global;
 const run=(name,t,cast,surface=()=>0)=>{
   const report=step(name,t,1/48,focus,0,0,surface,air,cast,{action:name,speed:name==='Run'?5:0});
   rig.palette();
   return report;
 };
 return {bone,run};
}
function spellAt(id){
 return {spell:book.find(x=>x.id===id),level:3,duration:1.2,progress:0,target:point(focus,12,0)};
}
test('El fragmento de entrada depende de la carrera previa para el mismo haz',()=>{
 const found=['Run','Idle'].map(action=>{
   const {run}=setup();
   run(action,.22);run(action,.25);
   const m=run('Spell',0,spellAt(10)).motion;
   assert.equal(m.count,258);
   return [m.source,m.frame];
 });
 assert.notDeepEqual(found[0],found[1]);
});
test('Los 14 gestos mantienen el agarre durante la preparación, el ataque y la vuelta',()=>{
 const styles=new Map(book.map(p=>[styleOf(p),p.id]));
 assert.equal(styles.size,14);
 const {bone,run}=setup();
 const axisAngle=Math.atan2(13,28)-Math.atan2(1.6,36.6);
 for(const [style,id] of styles){
   const cast=spellAt(id);
   run('Idle',.1);
   let searches=0;
   for(let i=0;i<=58;i++){
     cast.progress=i/58;
     const {motion:m,origin}=run('Spell',cast.progress,cast);
     if(i===0)searches=m.searches;
     assert.equal(m.style,style);
     assert(Number.isFinite(origin.h)&&Number.isFinite(m.cost));
     const shaft=unit(add(column(bone(31),0),column(bone(31),4),Math.tan(axisAngle)));
     if(!m.hover)for(const hand of m.grip?[14,26]:[14]){
       const offset=size(cross(shaft,sub(pos(bone(hand)),pos(bone(31)))));
       assert(offset<.00001,style+' '+hand+' '+offset);
     }
     if(i===29){
       assert(Math.abs(pos(bone(9))[1]-.16)<.012,style);
       assert.equal(m.weight,1);
     }
     if(i===58){assert(m.searches>searches+5);assert.equal(m.weight,0)}
   }
 }
});
test('La altura de la diana cambia el haz y la canalización sigue viva con el reloj de impacto detenido',()=>{
 const {bone,run}=setup(),cast=spellAt(10);
 cast.channel=true;
 function target(h){
   cast.progress=.81;
   for(let j=0;j<30;j++){
     const m=run('Spell',.81,cast,x=>x>focus.lon+.00004?h:0).motion;
     assert.equal(m.weight,1);
   }
   return pos(bone(32));
 }
 const low=target(-7),high=target(12),later=target(12);
 assert(high[1]>low[1]+.45);
 assert(size(sub(later,high))>.002);
});
test('Cada hechizo del grimorio tiene una pose de lanzamiento válida en sus tres formas',()=>{
 const {run,bone}=setup();
 assert.equal(book.length,136);
 for(const spell of book)for(const level of [1,2,3]){
   const cast={...spellAt(spell.id),level,progress:1/2.03};
   const {motion,origin}=run('Spell',cast.progress,cast);
   assert(Number.isFinite(motion.cost)&&Number.isFinite(origin.h));
   for(let i=0;i<=32;i++)assert(bone(i).every(Number.isFinite),spell.name);
 }
});

test('The legs keep walking, running and swimming during charge and release',()=>{
  for(const action of ['Walk','Run','Swim']){
    const rig=decode(data),step=pose(null,null,rig);
    const body={action,swimming:action==='Swim',speed:3,rate:1};
    for(const cast of [null,spellAt(10)]){
      const samples=[];
      for(let i=0;i<24;i++){
        if(cast)cast.progress=i/24;
        step(cast?'Spell':'Charge',i/24,1/48,focus,0,0,()=>0,air,cast,body);
        rig.palette();
        samples.push(Array.from(rig.bones[9].global));
      }
      assert(samples.flat().every(Number.isFinite));
      assert.notDeepEqual(samples[11],samples[22]);
    }
  }
});
