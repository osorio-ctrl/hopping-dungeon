import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {decode as character} from '../web/mage/skin.js';
import {pose as playerPose} from '../web/mage/procedural.js';
import {errantGlb} from '../web/mage/errant.js';
import {bowLine,forward,swordGrip} from '../web/mage/weapons.js';
import {catalog,ghostCatalog} from '../web/fauna/species.js';
import {pose,decode,bones} from '../web/fauna/rig.js';
import {beginAttack,attackStep,threaten,techniques} from '../web/fauna/attacks.js';
const read=p=>readFileSync(new URL('../web/'+p,import.meta.url));
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const hero=()=>playerPose(null,null,character(errantGlb(read('mage/maga.glb'))));
test('Sword grip, bow axis and limb lengths survive changes of yaw, elevation and draw',()=>{
 const step=hero(),links=[[11,12],[12,13],[13,14],[23,24],[24,25],[25,26]];
 let lengths;
 for(const id of ['none','bow','sword'])for(const x of [-1,-.4,0,.4,1])for(const y of [-1,0,.45,1])for(const pull of [0,.7,1]){
   const tool={id,x,y,pitch:y*1.2,pull,preview:true};
   const j=step('Idle',0,.016,{lon:0,lat:0,range:8,tool},Math.PI/2,0,()=>0,{u:0,v:0}).joints;
   const next=links.map(([a,b])=>distance(j[a],j[b]));
   lengths??=next;
   assert.ok(distance(lengths,next)<.00001,id);
   if(id==='bow'){
     assert.ok(distance(bowLine(j[26],j[14]),forward(x*.65,y*1.2))<.001);
     assert.ok(distance(j[14],j[26])>.45);
   }
   if(id==='sword'){
     assert.ok(Math.abs(distance(j[14],j[26])-.131*2.15)<.0001);
     assert.ok(distance(swordGrip(j).axis,forward(x*1.33,Math.min(1.43,.39+y*1.25)))<.0001);
   }
 }
});
test('Damage occurs exactly once after warning, with directional shield and dodge immunity',()=>{
 function run(bearing,block,roll,retreat){
   const a={variation:0},player={body:{},heading:0,tool:{shield:true,block}};
   let early=false,urgent=false,hits=0;
   for(let i=0;i<79;i++){
     player.danger=null;
     threaten(a,catalog[1],player,1/60,true,retreat&&i>20?7:1,2,bearing,()=>{hits++;assert.ok(urgent)});
     if(player.danger?.left>.245)early=true;
     else if(player.danger){urgent=true;if(roll)player.body.roll=.42}
   }
   assert.ok(early);return hits;
 }
 assert.equal(run(0,false,false),1);assert.equal(run(0,true,false),0);
 assert.equal(run(Math.PI,true,false),1);assert.equal(run(0,false,true),0);
 assert.equal(run(0,false,false,true),0);
});
test('Both moves articulate every animal rig, including those used by spirits',()=>{
 assert.ok(ghostCatalog.every(s=>techniques(s)?.length===2));
 for(const s of catalog){
   let bytes;
   if(!s.procedural){
     const b=gunzipSync(read('fauna/models/'+s.id+'.bin'));
     bytes=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
   }
   const {rig}=decode(bytes,s);
   assert.equal(new Set(techniques(s)).size,2,s.id);
   const sample=index=>{
     const a={phase:1.4,turn:0,pitch:0,speed:.55,variation:.37,action:'explorar',dry:s.body==='crab',legScale:s.size};
     beginAttack(a,s,index);
     const buf=new Float32Array(bones*12);
     for(let n=0;n<15;n++){
       attackStep(a,a.attack.wind/15);
       pose(s,rig,a,n/60,buf,0,1/60);
       assert.ok(buf.every(Number.isFinite),s.id);
     }
     if(s.body==='crab'){
       assert.ok(a.legsIK.feet.filter(Boolean).length>=6);
       for(const [i,j] of rig.joints.entries())if(j.toe){
         const at=k=>[0,4,8].map(r=>buf[k+r]*j.x+buf[k+r+1]*j.y+buf[k+r+2]*j.z+buf[k+r+3]);
         assert.ok(distance(at(12*j.parent),at(12*i))<1e-5,s.id);
       }
     }
     return buf;
   };
   assert.ok(distance(sample(0),sample(1))>.05,s.id);
 }
});
