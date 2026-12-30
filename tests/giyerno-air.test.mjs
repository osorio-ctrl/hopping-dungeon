import test from 'node:test';
import assert from 'node:assert/strict';
import {flightStep,orbitScout,scoutView,rabbit} from '../web/mage/giyerno.js';
import {maneuvers,airObstacles,clearFlight,scoutOrigin} from '../web/mage/giyerno-air.js';
import {demoFlight,demoStep,flights} from '../web/mage/giyerno-viewer.js';
import {weaponMesh} from '../web/mage/weapons.js';

const flat=()=>0;
const fresh=()=>({...demoFlight('hover'),altitude:100,wait:10});
const pose=a=>[a.lon,a.lat,a.altitude,a.heading];
const advance=(a,keys,n=60)=>{for(let i=0;i<n;i++)flightStep(a,1/60,keys,flat)};

test('W, S, Q and E hold separate axes. Releasing all four stops a boost immediately',()=>{
 const a=fresh();
 advance(a,{y:1,boost:true});
 const end=pose(a);
 assert.ok(a.speed>150&&a.lat>0);
 advance(a,{});
 assert.deepEqual(pose(a),end);assert.equal(a.speed,0);
 const start=a.lat;
 advance(a,{rise:true});
 assert.ok(a.altitude>117&&a.pitch>.8);assert.equal(a.lat,start);
 advance(a,{dive:true});
 assert.ok(Math.abs(a.altitude-100)<1e-7&&a.pitch<-.8);assert.equal(a.lat,start);
 advance(a,{y:-1,rise:true});
 assert.ok(a.lat<start&&a.altitude>117&&a.rig.reverse>.95);assert.equal(a.heading,0);
 const p=pose(a);advance(a,{toggle:true});assert.deepEqual(pose(a),p);
 assert.ok(a.rig.hover>.98&&a.rig.curl>.64);
 const z=a.bob;advance(a,{},12);
 assert.notEqual(a.bob,z);assert.deepEqual(pose(a),p);
});

test('Orbit input never steers the scout, air steering never drags the camera',()=>{
 const a=fresh(),b=fresh();
 for(let i=0;i<180;i++){
   const input={x:.3,y:1,rise:i<60};
   if(i<90)orbitScout(a,8,-1);
   for(const p of [a,b]){flightStep(p,1/60,input,flat);scoutView(p,1/60)}
   assert.deepEqual(pose(a),pose(b));
 }
 assert.ok(Math.abs(a.viewHeading-3.6)<.001&&Math.abs(a.viewPitch-.45)<.001);
 assert.equal(b.viewHeading,0);assert.equal(b.viewPitch,0);
});

test('Cruise alternates, rising powers the wings and descent holds them open',()=>{
 const a=fresh();
 let coast=0,active=0;
 for(let i=0;i<370;i++){
   advance(a,{y:1},1);
   if(a.rig.glide>.95)coast++;
   if(a.rig.glide<.08)active++;
 }
 assert.ok(coast>40&&active>40);
 advance(a,{dive:true});const start=a.beat;
 advance(a,{dive:true});assert.ok(a.beat-start<1&&a.rig.glide>.99);
 advance(a,{rise:true});assert.ok(a.beat-start>15&&a.rig.glide<.01);
});

test('The reverse power stroke carries both primary feathers ahead of the body',()=>{
 const a=fresh();advance(a,{y:-1});
 let hi=-Infinity,lo=Infinity;
 for(let i=0;i<30;i++){
   advance(a,{y:-1},1);
   const tips=[];
   rabbit({segment(){}},scoutOrigin(a),a.rig.yaw,a.beat,a.fold,a.poseBank,a.rig.pitch,1,a.rig,tips);
   hi=Math.max(hi,Math.min(...tips.map(p=>p[1])));
   lo=Math.min(lo,Math.max(...tips.map(p=>p[1])));
 }
 assert.ok(hi>.5&&hi-lo>.65);
});

test('Automatic figures reject low, unknown and obstructed flight paths including both wing edges',()=>{
 const a={...fresh(),speed:35},at={lon:0,lat:38/111195};
 assert.ok(clearFlight(a,flat,null,2));
 for(const terrain of [()=>95,()=>NaN,(x,y)=>x*111195>2&&y*111195>28?101:0])
   assert.ok(!clearFlight(a,terrain,null,2));
 const flora={trunks:[],logs:[]},scree={candidates:()=>[]},boss={},fauna={visible:[]};
 const blocked=airObstacles(flora,scree,boss,fauna);
 assert.ok(clearFlight(a,flat,blocked,2));
 flora.trunks.push({...at,z:75,height:31});
 assert.ok(!clearFlight(a,flat,blocked,2));flora.trunks.length=0;
 fauna.visible.push({...at,g:{h:90},alt:12});
 assert.ok(!clearFlight(a,flat,blocked,2));fauna.visible.length=0;
 scree.candidates=()=>[{body:{...at,z:94,r:3}}];
 assert.ok(!clearFlight(a,flat,blocked,2));scree.candidates=()=>[];
 boss.pose={...at,z:400};
 assert.ok(!clearFlight(a,flat,blocked,2));
});

test('Live flight starts figures unprompted and yields to traffic or a steering input',()=>{
 for(const risk of [true,false]){
   const a=fresh();a.wait=.15;
   advance(a,{y:1},62);assert.ok(a.trick);
   const before=a.lat;
   for(let i=0;i<9;i++)flightStep(a,1/60,{y:1,x:risk?0:1},flat,()=>risk);
   assert.ok(!a.trick&&a.lat>before&&a.speed>34);
   advance(a,{y:1},90);assert.ok(Math.abs(a.roll)<.002);
 }
});

test('All viewer entries draw the live mesh, preserve link lengths and finish on course',()=>{
 const mesh=weaponMesh(15000);
 for(const id of Object.keys({...flights,...maneuvers})){
   const a=demoFlight(id);
   let peak=0;
   for(let frame=0;frame<156;frame++){
     demoStep(a,id,1/60);
     if(frame%5)continue;
     mesh.clear();
     const loc=scoutOrigin(a);
     rabbit(mesh,loc,a.rig.yaw,a.beat,a.fold,a.poseBank,a.rig.pitch,1,a.rig);
     assert.ok(mesh.array().every(Number.isFinite),id);
     peak=Math.max(peak,Math.abs(a.poseBank),Math.hypot(...loc));
     const f=a.rig.frames;
     for(let i=21;i<84;i+=12)
       assert.ok(Math.abs(Math.hypot(...[0,1,2].map(j=>f[i+j]-f[i+j-12]))-8)<.0001,id);
   }
   if(maneuvers[id]){
     assert.ok(peak>.8&&!a.trick&&a.previousTrick===id,id);
     assert.ok(a.lat>0&&a.heading===0&&a.altitude===1000&&a.speed===35);
   }
 }
});
