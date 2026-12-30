import test from 'node:test';
import assert from 'node:assert/strict';
import {flightStep,GiyernoRig,rabbit} from '../web/mage/giyerno.js';
import {weaponMesh} from '../web/mage/weapons.js';
import {Steering,MothBack} from '../web/moth/steering.js';
import {chase,orbitCamera} from '../web/mage/camera.js';

const scout=()=>({lon:0,lat:0,altitude:14,floor:10,heading:0,pitch:0,beat:0,cloud:0,bank:0,speed:0,moving:false});
const flat=()=>10;
test('A hovering scout can turn and flap without drifting or automatically engaging turbo',()=>{
 const a=scout();
 for(let i=0;i<60;i++)flightStep(a,1/60,{x:.5,boost:true},flat);
 assert.deepEqual([a.lon,a.lat,a.altitude,a.speed,a.cloud],[0,0,14,0,0]);
 assert.ok(a.rig.pitch>.2&&a.heading>.8&&a.beat>10);
 assert.ok(a.rig.yaw<a.heading);
 const tick=keys=>flightStep(a,1/60,keys,flat);
 tick({toggle:true});
 for(let i=0;i<90;i++)tick({y:1,rise:i<30,boost:true});
 assert.ok(a.lat>0&&a.speed>150&&a.cloud>.99&&a.altitude>20);
 tick({toggle:true});
 for(let i=0;i<80;i++)tick({});
 const p=[a.lon,a.lat,a.altitude];
 for(let i=0;i<60;i++)tick({});
 assert.equal(a.speed,0);
 assert.deepEqual([a.lon,a.lat,a.altitude],p);
});
test('A scout lands on a voxel, walks, follows a step, stops at a wall and takes flight',()=>{
 const a=scout(),terrain=(_,lat)=>lat*111195>1.2?14:lat*111195>.55?10.25:10;
 const tick=keys=>flightStep(a,1/60,keys,terrain);
 for(let i=0;i<90;i++)tick({land:true});
 assert.ok(a.walking&&a.fold>.99&&!a.moving);
 for(let i=0;i<110;i++)tick({y:1});
 assert.ok(a.rig.stride>0&&a.lat*111195>1.1&&a.lat*111195<=1.2);
 assert.ok(Math.abs(a.altitude-10.575)<.0001);
 assert.equal(a.speed,0);
 tick({toggle:true});
 for(let i=0;i<55;i++)tick({});
 assert.ok(!a.walking&&a.altitude>12&&a.fold<.01);
});
test('WASD walks relative to the ground camera and stops on release',()=>{
 for(const [x,y] of [[0,1],[0,-1],[-1,0],[1,0],[1,1]]){
   const a={...scout(),walking:true,altitude:10.325,heading:Math.PI/2};
   for(let i=0;i<60;i++)flightStep(a,1/60,{x,y},flat);
   const d=Math.hypot(a.lon,a.lat)*111195;
   assert.ok(d>1.45&&d<1.7);
   assert.ok(a.walking&&a.pitch===0&&a.groundYaw===Math.PI/2);
   assert.ok(Math.abs(a.lon*111195-y*d/Math.hypot(x,y))<.01);
   assert.ok(Math.abs(a.lat*111195+x*d/Math.hypot(x,y))<.01);
   const p=[a.lon,a.lat];
   flightStep(a,.05,{},flat);
   assert.deepEqual([a.lon,a.lat,a.speed],[...p,0]);
   flightStep(a,.05,{toggle:true},flat);
   assert.ok(!a.walking&&!a.moving&&a.altitude>10.325);
 }
});

test('A hop clears each riser, tucks the legs, lands and respects a wall at different frame rates',()=>{
 for(const fps of [20,60,120]){
   const a={...scout(),walking:true,altitude:10.325};
   const stairs=(_,lat)=>lat*111195>=2?16:lat*111195>=1.25?12.2:lat*111195>=.5?10.9:10;
   let hops=0,tuck=0,peak=0;
   for(let n=0;n<fps*4;n++){
     const prev=a.hop;
     flightStep(a,1/fps,{y:1,boost:true},stairs);
     if(!prev&&a.hop)hops++;
     assert.ok(a.altitude>=stairs(a.lon,a.lat)+.325-1e-5);
     peak=Math.max(peak,a.altitude);
     tuck=Math.max(tuck,a.rig.tuck);
   }
   assert.equal(hops,2);
   assert.ok(tuck>.95&&peak>12.59);
   assert.ok(a.walking&&a.speed===0&&a.lat*111195<2&&a.lat*111195>1.85);
   assert.ok(Math.abs(a.altitude-12.525)<1e-5);
 }
});

test('Moth steering, bank, and pitch propagate through Giyerno without stretching any link',()=>{
 const rig=new GiyernoRig(1),mesh=weaponMesh(15000);
 assert.ok(rig.spine instanceof Steering&&rig.back instanceof MothBack);
 for(let n=0;n<35;n++)rig.step(1/60,1+n*.035,.84,-.7,1);
 const f=rig.frames;
 assert.ok(Math.abs(f[6]-f[78])>.3&&Math.abs(f[7]-f[79])>.1);
 for(let i=1;i<7;i++){
   const p=i*12+9;
   assert.ok(Math.abs(Math.hypot(f[p]-f[p-12],f[p+1]-f[p-11],f[p+2]-f[p-10])-8)<1e-4);
 }
 for(const fold of [0,.5,1]){
   mesh.clear();rabbit(mesh,[0,0,0],rig.yaw,7,fold,-.7,.84,1,rig);
   assert.ok(mesh.array().every(Number.isFinite)&&mesh.array().length<15000*6);
 }
});
test('Transient trunk hits cannot repeatedly pump the zoom or flip the shoulder',()=>{
 const rig={};
 for(let n=0;n<300;n++){
   const v=chase(rig,1/60,.42,.28,11,(x,y)=>n%18>10&&y< -3?'trunk':false);
   assert.ok(Math.abs(v.range-11)<1e-6&&Math.abs(v.heading-.42)<1e-6);
 }
});
test('A camera pressed against a wall waits until the path stays clear before easing back',()=>{
 const rig={city:true};
 const tick=wall=>chase(rig,1/60,0,.22,9,(x,y)=>wall&&y< -3);
 let v=tick(true);
 for(let i=0;i<60;i++)v=tick(true);
 const near=v.range;assert.ok(near<3.5);
 for(let i=0;i<19;i++)assert.equal(tick(false).range,near);
 for(let i=0;i<150;i++){
   const next=tick(false);assert.ok(next.range>=v.range&&next.range-v.range<.09);v=next;
 }
 assert.ok(v.range>8.95);
});
test('Terrain raises the orbit and repeated steps do not make it hunt sideways',()=>{
 const rig={},eye={};
 for(let i=0;i<140;i++){
   const v=chase(rig,1/60,.35,.21,11,(x,y,z)=>y< -4?Math.max(0,3.7-z):0);
   assert.equal(v.heading,.35);
   assert.equal(v.range,11);
   const shot=orbitCamera(eye,1/60,1.86,11,v.pitch,()=>({height:0}));
   assert.ok(Math.abs(shot.range-11)<1e-6);
 }
 assert.ok(rig.lift>.08);
});

test('A full orbit through trees and slopes respects the requested zoom and heading',()=>{
 for(const fps of [24,60,120]){
   const rig={},eye={};
   for(let i=0;i<=fps*12;i++){
     const heading=i*Math.PI/(fps*6);
     const ground=(x,y)=>Math.max(0,-.46*y-.34*x);
     const hit=(x,y,z,r)=>Math.max(0,ground(x,y)+r-z)||(x>2&&y>1?'trunk':false);
     const v=chase(rig,1/fps,heading,.3,11,hit);
     const shot=orbitCamera(eye,1/fps,1.86,v.range,v.pitch,
       span=>({height:ground(-Math.sin(heading)*span,-Math.cos(heading)*span)}));
     assert.equal(v.heading,heading);
     assert.ok(Math.abs(shot.range-11)<1e-5);
   }
 }
});

test('Walking off a cliff opens the wings without teleporting to the bottom',()=>{
 const a={...scout(),walking:true,altitude:10.325};
 flightStep(a,1/30,{forward:true},()=>1);
 assert.ok(!a.walking&&a.fold<1&&a.altitude===10.325);
});
