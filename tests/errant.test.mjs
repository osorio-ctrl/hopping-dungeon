import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {actions,errantGlb} from '../web/mage/errant.js';
import {decode} from '../web/mage/skin.js';
import {pose} from '../web/mage/procedural.js';
import {mageGrid} from '../web/combat/volume.js';
import {actionGlb} from '../web/mage/export.js';
const read=name=>readFileSync(new URL('../web/'+name,import.meta.url));
const original=read('mage/maga.glb'),binary=errantGlb(original);
const focus={lon:0,lat:0,range:9};
test('Only the anatomical mesh participates in wounds. The outfit has its own joints',()=>{
 const rig=decode(binary),{data,offset}=rig;
 assert.deepEqual(data.meshes.map(m=>m.name),['Asiento','Errante','Atuendo']);
 assert.equal(rig.bones.length,111);
 const grid=mageGrid(rig,binary);
 assert.ok(grid.heart&&grid.counts.armL&&grid.counts.legR);
 for(const cell of grid.cells.values())assert.ok(cell.joint<31);
 for(const mesh of data.meshes){
   const {attributes}=mesh.primitives[0];
   const attr=name=>{
     const v=data.bufferViews[data.accessors[attributes[name]].bufferView];
     return binary.subarray(offset+v.byteOffset,offset+v.byteOffset+v.byteLength);
   };
   const w=attr('WEIGHTS_0'),j=attr('JOINTS_0');
   for(let i=0;i<w.length;i+=4){
     assert.equal(w[i]+w[i+1]+w[i+2]+w[i+3],255);
     assert.ok(Math.max(j[i],j[i+1],j[i+2],j[i+3])<111);
   }
 }
});
test('Wind moves the hem and braids without changing the hands or moving a paused pose',()=>{
 function sample(v){
   const rig=decode(binary),step=pose(null,null,rig);
   let out;
   for(let i=0;i<75;i++)out=step('Idle',.3,1/60,focus,0,0,()=>0,{u:0,v});
   const before=rig.palette().slice();
   step('Idle',.3,0,focus,0,0,()=>0,{u:0,v:-v});
   assert.deepEqual(before,rig.palette());
   return {out,bones:rig.bones};
 }
 const a=sample(16),b=sample(-16);
 assert.deepEqual(a.out.hands,b.out.hands);
 assert.equal(a.out.staff,false);
 assert.equal(a.out.emitters.length,0);
 for(const i of [55,81,97,105,110])assert.ok(b.bones[i].local[12]-a.bones[i].local[12]>.003,'joint '+i);
});
test('Animation, landing, sudden turns and every inspector state stay finite',()=>{
 const rig=decode(binary),step=pose(null,null,rig);
 for(const action of Object.keys(actions))for(let i=0;i<32;i++){
   const body={action,speed:action==='Run'?6:2.5,lift:action==='Fall'?2:0,vy:action==='Fall'?-10:0,swimming:action==='Swim'};
   step(action,i/32,i===14?.22:1/60,focus,i*.2,0,(x,y)=>x*120+y*180,{u:14,v:-5},null,body);
   assert.ok(rig.palette().every(Number.isFinite));
   for(const b of rig.bones.slice(41))assert.ok(Math.hypot(...b.local.slice(12,15))<.6);
 }
});
test('Neither game nor inspector can equip magic. The export contains only unarmed actions',()=>{
 for(const name of ['app.js','index.html','menu.js','maga.html','mage/viewer.js','mage/world.js']){
   assert.doesNotMatch(read(name).toString(),/magic\/system|openMagic|grimoire|spellnote|query.get\(['"]magia|\.ink\.down/);
 }
 const out=decode(actionGlb(binary));
 assert.deepEqual(Object.keys(out.clips),Object.keys(actions));
 for(const action in actions)assert.ok(out.sample(action,.6).every(Number.isFinite));
 assert.equal(out.data.meshes.some(m=>/Vara|Gema|Efectos/.test(m.name)),false);
});
