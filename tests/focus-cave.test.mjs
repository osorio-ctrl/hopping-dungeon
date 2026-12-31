import {test} from 'node:test';
import assert from 'node:assert/strict';
import {followTarget,orbitFocus} from '../web/mage/bow-tracking.js';
import {advance,locomotion} from '../web/mage/motion.js';
import {offset} from '../web/magic/coordinates.js';
import {roomAt} from '../web/caves/world.js';

test('manual orbit temporarily takes precedence without redirecting attacks',()=>{
 for(const hz of [20,60,120]){
   const r={yaw:0,pitch:.2,facing:0},tool={tracking:r};
   const tick=()=>followTarget(tool,{}, {point:[0,6,1.86]},1/hz);
   orbitFocus(r,1.8,.8);
   for(let i=0;i<hz;i++)tick();
   assert.ok(Math.abs(r.yaw-1.8)<.025&&r.pitch>.96);
   assert.equal(tool.aimBearing,0);
   for(let i=0;i<4*hz;i++){
     const a=r.yaw;
     tick();
     assert.ok(Math.abs(r.yaw-a)<1.57/hz);
   }
   assert.ok(Math.abs(r.yaw)<.05&&r.pitch>.78);
 }
});
test('elevated tracking accounts for headroom and does not spin on overhead passes',()=>{
 const r={yaw:.3,pitch:.2,facing:0},tool={tracking:r},state={follow:{}};
 for(let i=0;i<180;i++)followTarget(tool,state,{point:[i%2?-1:1,0,3]},1/60);
 assert.ok(Math.abs(r.yaw-.3)<.001);
 state.follow.lowRoof=true;
 for(let i=0;i<180;i++)followTarget(tool,state,{point:[0,4,1.86]},1/60);
 assert.ok(r.pitch<.32);
});
const origin={lon:0,lat:0};
test('a manual jump can cross a 2.12 m tread and uneven quarter-metre rims',()=>{
 for(const hz of [20,60,120])for(const rise of [2.12,3.75]){
   const p={...origin},b=locomotion();
   const sample=(lon,lat)=>{
     const [x,y]=offset(origin,{lon,lat});
     return {height:y<.55?0:rise+(x>.14?.25:0),terrain:true};
   };
   for(let i=0;i<2.5*hz;i++)advance(b,p,{direction:0,strength:1,jump:i===0},1/hz,sample);
   assert.ok(offset(origin,p)[1]>.8&&!b.lift&&!b.ledge);
 }
});
test('the exposed cave lip is a landing from outside and a ceiling from inside',()=>{
 const mouth={open:true,x:0,y:0,floor:0,ceiling:Infinity};
 const vault={open:false,cap:1,x:0,y:2,floor:-.5,ceiling:3.1,ground:4.5};
 const net={step:2,sample:(x,y)=>y<1?mouth:vault,neighbour:(c,d)=>c===mouth&&d===1024?vault:undefined};
 assert.equal(roomAt(net,0,1.2,0,.23).ceiling,3.1);
 assert.equal(roomAt(net,0,.86,0,.23,2.32).height,0);
 for(const hz of [20,60,120]){
   const p={...origin,walkZ:0},b=locomotion();
   const sample=(lon,lat)=>{
     const [x,y]=offset(origin,{lon,lat});
     const top=Math.max(b.ledge?.top??-Infinity,p.walkZ+b.lift+2.32);
     return roomAt(net,x,y,p.walkZ,.23,offset(origin,p)[1]<1?top:-Infinity);
   };
   for(let i=0;i<2*hz;i++)advance(b,p,{direction:0,strength:1,jump:i===0},1/hz,sample);
   assert.ok(offset(origin,p)[1]>1&&!b.ledge&&!b.lift);
   assert.equal(p.walkZ,vault.ground);
 }
});
