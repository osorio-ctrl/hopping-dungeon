import test from 'node:test';
import assert from 'node:assert/strict';
import {airborne,wingTips,windStream} from '../web/fauna/wing-wind.js';
import {catalog} from '../web/fauna/species.js';
import {bones,decode,pose} from '../web/fauna/rig.js';
import {GiyernoRig,rabbit} from '../web/mage/giyerno.js';

test('Both wingtips follow the outer primary of every bird, including nonzero palette rows',()=>{
 const base=12*bones,mat=new Float32Array(base*2);
 const birds=catalog.filter(s=>s.body==='bird');
 assert.ok(birds.length>=102);
 for(const s of birds){
   const {rig}=decode(null,s);
   const a={phase:.4,alt:8,speed:s.pace,turn:.42,pitch:.1,variation:.3,flight:'flap'};
   for(const mode of ['flap','glide']){
     a.flight=mode;
     pose(s,rig,a,1.5,mat,base,1/30);
     const tips=wingTips(rig,mat,base);
     assert.equal(tips.length,2,s.id);
     assert.ok(tips.flat().every(Number.isFinite),s.id);
     assert.ok(tips[0][0]<0&&tips[1][0]>0,s.id);
     assert.ok(rig.windPins.every(pin=>Math.abs(pin.point.x)>.47),s.id);
   }
 }
});

test('Giyerno emits from the last feather of each animated wing and keeps its turbo tip',()=>{
 const rig=new GiyernoRig(.2);
 let previous;
 for(let i=0;i<16;i++){
   const tips=[],feathers=[];
   rig.step(1/60,.3+i*.1,.3,.52,1,35);
   let end;
   const tail=rabbit({segment(a,b,w,h,c,flat,taper){
     if(taper===.25)feathers.push(b);
     end=b;
   }},[0,0,.1],rig.yaw,i*.21,0,.52,.3,1,rig,tips);
   assert.deepEqual(tips,[feathers[14],feathers[29]]);
   assert.deepEqual(tail,end);
   if(previous)assert.notDeepEqual(tips,previous);
   previous=tips;
 }
});

test('Flying, hovering and gliding emit wind, resting and swimming do not',()=>{
 for(const flight of ['flap','glide'])assert.ok(airborne({flight}));
 for(const state of ['afloat','dry','walking','dead','ragdoll'])assert.ok(!airborne({[state]:true}));
 assert.ok(!airborne({flight:'folded'}));
});

test('Separate feather strokes, world-space turns, landing fade and a clean restart',()=>{
 const air=windStream(),a={},b={},earth=6378500;
 const tick=(n,opacity=1)=>{
   air.begin(1/60,[earth+n,0,0]);
   for(const [bird,y] of [[a,0],[b,20]]){
     air.pair(bird,[[earth+n-1,y,4],[earth+n+1,y,4]],[0,1,0],2,opacity);
   }
   return air.array();
 };
 assert.equal(tick(0).length,0);
 const data=tick(1);
 assert.equal(data.length,(4*4+6)*10);
 assert.equal(data[0],-1);assert.equal(data[20],-2);
 assert.equal(data[60],1);assert.equal(data[121],20);
 for(const n of [4,10,16]){
   const vertex=i=>data.slice(i*10,i*10+10);
   assert.deepEqual(vertex(n-1),vertex(n));
   assert.deepEqual(vertex(n+1),vertex(n+2));
 }
 assert.ok(tick(2,0).length);
 for(let n=3;n<=24;n++)tick(n,0);
 assert.equal(air.array().length,0);
 tick(25);tick(26);air.begin(.01);
 assert.equal(tick(27).length,0);
});

test('A dense flock shares a bounded, finite vertex stream at different frame rates',()=>{
 for(const hz of [15,60,120,240]){
   const air=windStream(),birds=Array.from({length:32},()=>({}));
   for(let n=0;n<hz;n++){
     air.begin(1/hz);
     for(const bird of birds)air.pair(bird,[[-1,n/hz,0],[1,n/hz,0]],[0,1,0],2,1);
   }
   const data=air.array();
   assert.ok(data.length>0&&data.length<=32*(64*4+4)*10);
   assert.ok(data.every(Number.isFinite));
 }
});
