import test from 'node:test';
import assert from 'node:assert/strict';
import {GiyernoRig,rabbit} from '../web/mage/giyerno.js';
import {trailStream} from '../web/mage/turbo-trail.js';

test('Boost emitter stays on the final articulated tail link across banking turns',()=>{
 const rig=new GiyernoRig(0);
 let last;
 for(let n=0;n<45;n++){
   rig.step(1/60,n/25,.6,-.52,1,155);
   const tip=rabbit({segment:(_,b)=>{last=b}},[0,0,.05],rig.yaw,n*.29,0,-.52,.6,1,rig);
   assert.deepEqual(tip,last);
   assert.ok(tip.every(Number.isFinite));
 }
});

test('Past points keep their world positions through a right-angle turn',()=>{
 const trail=trailStream(),origin=6370010;
 const sample=(x,y,power=1)=>trail.sample({x:origin+x,y,z:21},.02,power);
 sample(0,0);sample(0,2);sample(.125,2);
 const data=trail.array();
 assert.equal(data.length,54);
 assert.deepEqual([data[0],data[1],data[18],data[19],data[36],data[37]],[0,0,-.125,0,-.125,-2]);
 assert.ok(data[8]>data[26]&&data[26]>data[44]);
 assert.equal(data[43],2.125);
 sample(25,2);
 assert.equal(trail.array().length,0);
 sample(26,2);trail.clear();
 assert.equal(trail.array().length,0);
});

test('Magic trail has a bounded length and fades when turbo ends',()=>{
 for(const hz of [15,30,60,120,240]){
   const trail=trailStream();
   for(let i=0;i<hz;i++)trail.sample({x:0,y:155*i/hz,z:0},1/hz,1);
   const data=trail.array();
   assert.ok(data.every(Number.isFinite)&&data.byteLength<=trail.bytes);
   assert.ok(data.at(-2)>33&&data.at(-2)<46);
   for(let i=0;i<hz*.4;i++)trail.sample({x:0,y:155,z:0},1/hz,0);
   assert.equal(trail.array().length,0);
 }
});
