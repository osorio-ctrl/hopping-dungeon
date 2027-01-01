import test from 'node:test';
import assert from 'node:assert/strict';
import {M,delta} from '../web/fauna/ecology.js';
import {rideMoth} from '../web/moth/travel.js';
import {touchCamera} from '../web/mage/touch-camera.js';
import {steering} from '../web/mage/controls.js';
import {poseJob} from '../web/moth/wild-pose.js';
import {contactPatch,giantContact} from '../web/moth/contact.js';
import {Steering,MothBack} from '../web/moth/steering.js';
import {footSpace} from '../web/moth/footing.js';

const make=()=>({lon:0,lat:0,altitude:126,heading:0,walking:true,speed:0,turn:0,pitch:0,bank:0});
const ground=(x,y)=>y*M>60?200:100;
const forward=steering(0,-100,100,200,false);
for(const hz of [15,30,60,120])test('walk, climb, stop, reverse and descend at '+hz+' Hz',()=>{
 const a=make(),dt=1/hz;
 let upright=false;
 for(let i=0;i<hz*40;i++){
   const old={...a};
   rideMoth(a,dt,{...forward,y:i<20*hz?1:-1},2,ground);
   const travel=Math.hypot(delta(old,a).d,a.altitude-old.altitude);
   assert.ok(travel<dt*16+.46,'discontinuous movement '+travel);
   if(a.altitude>150&&a.altitude<190&&a.pitch>1.4)upright=true;
   if(i===6*hz){
     const z=a.altitude;
     for(let j=0;j<2*hz;j++)rideMoth(a,dt,{x:0,y:0},2,ground);
     assert.ok(Math.abs(a.altitude-z)<1.5);
   }
   if(i===19*hz)assert.ok(a.lat*M>100&&a.altitude>225&&a.walking);
 }
 assert.ok(upright&&a.lat*M<20&&Math.abs(a.altitude-126)<.1);
});
test('flight keeps forward motion, turns, banks, pitches, levels and lands',()=>{
 const a=make(),flat=()=>100;
 function step(input,n=1){for(let i=0;i<n;i++)rideMoth(a,1/60,{x:0,y:0,...input},2,flat)}
 step({toggle:true});step({},120);
 assert.ok(!a.walking&&a.speed>90&&a.altitude>150);
 step({x:.7,y:.8},90);
 assert.ok(a.heading>.45&&a.pitch>.5&&a.bank<-.15);
 step({trick:'invert'});step({},165);assert.ok(Math.abs(a.bank)>3);
 step({trick:'level'});step({},130);assert.ok(Math.abs(a.bank)<.1);
 step({toggle:true});step({},300);
 assert.ok(a.walking&&Math.abs(a.altitude-126)<.1);
});
test('vertical face supports feet and the seat follows a real animated thorax',()=>{
 const spine=new Steering(),back=new MothBack(),rig={};
 const a={lon:0,lat:0,z:160,rabbit:false,variant:0,body:true,heading:0,mode:'walk',clock:1,
   speed:12,phase:1,time:1,air:0,links:spine.links,cliff:{lat:26/M,lon:0,low:100,high:200,sign:1},
   mountedPitch:Math.PI/2,gait:{scale:2,yaw:0,survey:{lon:0,lat:0,r:172,grid:new Float32Array(81).fill(100)}}};
 const hit=footSpace(a,{}).cast([0,0,0],[0,0,1],20);
 assert.ok(hit.n[2]<-.99&&Math.abs(hit.point[2]-13)<.01);
 for(const pitch of [0,.45,1,Math.PI/2]){
   a.mountedPitch=pitch;a.clock+=.05;
   const pose=poseJob(a,rig),frames=back.step(.05,a.clock,{spine,air:0,pitch,lean:0},true,0);
   assert.ok(pose.data.every(Number.isFinite));
   const v={pose,spine,frames,shell:pose.body,u:{scaleMetres:2,piloted:1,bank:0,pitch,habit:{x:0,y:0,z:0},
     flight:0,clock:a.clock,breath:0,tween:1,coverage:{y:1}}};
   const s={lon:0,lat:0,body:{lift:0},walkZ:0,scout:{giant:a}},c=giantContact(()=>100);
   const p=contactPatch(v,a,s,a.gait.survey,true);
   assert.ok(p.perch&&c.mount(s,p,.05));
   assert.ok(Math.hypot(p.perch.y,p.perch.z-160)>5);
   if(pitch>1.5)assert.ok(p.perch.y< -5&&Math.abs(s.walkZ-160)<.01);
 }
});
test('two touches pan and zoom simultaneously, suppress both releases and rebase after cancellation',()=>{
 const listeners={},canvas={setPointerCapture(){},addEventListener(k,f){listeners[k]=f}};
 let dx=0,dy=0,z=0,pairs=[];
 const reset=touchCamera(canvas,ids=>pairs.push(ids),(x,y)=>{dx+=x;dy+=y},d=>z+=d);
 function send(kind,id,x,y){
   let consumed=false;
   listeners[kind]({pointerId:id,pointerType:'touch',clientX:x,clientY:y,preventDefault(){},stopImmediatePropagation(){consumed=true}});
   return consumed;
 }
 assert.ok(!send('pointerdown',3,20,20));
 assert.ok(send('pointerdown',5,120,20));
 send('pointermove',3,10,50);send('pointermove',5,210,50);
 assert.ok(Math.abs(z+Math.log(2))<1e-8);
 assert.deepEqual([dx,dy],[40,30]);
 assert.ok(send('pointercancel',3));assert.ok(send('pointerup',5));
 assert.ok(!send('pointerdown',6,10,10));reset();
 assert.ok(!send('pointerdown',9,10,10));assert.deepEqual(pairs,[[3,5]]);
});

import {create,territory,step,size} from '../web/moth/range.js';
import {followMothSeat} from '../web/moth/contact.js';
test('rider and rendered moth remain attached across takeoff, unavailable DEM tiles, banking and landing',()=>{
 const c=territory({key:'test',lon:0,lat:0});
 const a=create(c,{lon:0,lat:0},false,0,.5,2400);
 const k=size(a),pilot={...make(),altitude:100+13*k,giant:a,seatHeight:8*k};
 const player={lon:0,lat:0,walkZ:100,scout:pilot,body:{lift:0}};
 const cache=new WeakMap();
 const ctx={pilot,cache,others:[a],land:()=>undefined};
 for(let i=0;i<600;i++){
   const input={x:i>100&&i<190?.6:0,y:i>100&&i<190?.6:0,toggle:i===0||i===300};
   rideMoth(pilot,1/60,input,k,()=>100);
   // In the globe, climate.tick writes weather to the scout before the herd advances.
   const weather=pilot.air={u:2,v:-1,w:0,temp:14};
   step(c,a,ctx,1/60);
   assert.equal(pilot.air,weather);
   assert.ok(Number.isFinite(a.air)&&a.air>=0&&a.air<=1);
   if(i===0)assert.ok(a.air>0&&a.air<1);
   if(i===150)assert.equal(a.air,1);
   if(pilot.walking)assert.equal(a.air,0);
   assert.ok(followMothSeat(player));
   assert.ok(player.scout.seated&&cache.get(a).s);
   assert.ok(delta(a,pilot).d<1e-8&&a.z===pilot.altitude);
   assert.ok(Math.abs(Math.hypot(delta(a,player).d,player.walkZ-a.z)-pilot.seatHeight)<.03);
   assert.ok(Number.isFinite(player.walkZ+a.clock+a.phase));
 }
 assert.ok(pilot.walking);
});
