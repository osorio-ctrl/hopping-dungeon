import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decode} from '../web/mage/skin.js';
import {pose} from '../web/mage/procedural.js';
import {errantGlb} from '../web/mage/errant.js';
import {bowLine} from '../web/mage/weapons.js';

const binary=errantGlb(readFileSync(new URL('../web/mage/maga.glb',import.meta.url)));
function swimmer(){
 const rig=decode(binary),step=pose(null,null,rig);
 let frame=0;
 return (id,x=0,y=0,pull=1)=>{
   const tool={id,x,y,pitch:.85*y,pull};
   const p=step('Swim',(++frame%60)/60,1/60,
     {lon:0,lat:0,range:9,tool,lookAt:id==='bow'?{x:Math.sin(.65*x),y:.85*y}:null},
     Math.PI/2,0,()=>0,{u:0,v:0},null,{action:'Swim',swimming:true,speed:1});
   rig.palette();
   return {head:rig.bones[4].global,joints:p.joints};
 };
}
test('Treading water keeps the head upright and facing the line between both bow grips',()=>{
 const tick=swimmer();
 for(const pull of [0,1])for(const x of [-1,0,1])for(const y of [-1,0,1]){
   const {head,joints}=tick('bow',x,y,pull);
   assert.ok(head[5]>.82);
   const [right,forward,up]=bowLine(joints[26],joints[14]);
   assert.ok(right*head[8]+up*head[9]+forward*head[10]>.89);
 }
});
test('Equipping and stowing the bow in water blends through the kick without snapping the neck',()=>{
 const tick=swimmer();
 let prev=tick('none').joints[4],low=Infinity,high=-Infinity;
 for(const id of ['bow','none'])for(let i=0;i<60;i++){
   const {joints}=tick(id);
   assert.ok(Math.hypot(...joints[4].map((v,k)=>v-prev[k]))<.24);
   prev=joints[4];
   if(id==='bow'&&i>15){low=Math.min(low,joints[9][1]);high=Math.max(high,joints[9][1])}
 }
 assert.ok(high-low>.04);
});
