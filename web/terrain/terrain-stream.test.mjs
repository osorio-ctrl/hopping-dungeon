import test from 'node:test';
import assert from 'node:assert/strict';
import {createTileStream, terrainPlan, terrainKey, stableScreenError} from './terrain-stream.js';
const delay=()=>new Promise(resolve=>setImmediate(resolve));
const tile=(x,y,level)=>({x,y,level,key:terrainKey(x,y,level)});

test('horizon and guard-ring plan include both antimeridian neighbors within budget',()=>{
  const pose={lon:179.999,lat:39,height:2800,heading:0,travel:1.3,speed:750};
  const plan=terrainPlan(pose);
  assert.ok(plan.length<=30);
  assert.ok(terrainPlan(pose,true).length<=20);
  assert.ok(plan.some(t=>t.x===0));
  assert.ok(plan.some(t=>t.x===2**(t.level+1)-1));
  assert.ok(plan.some(t=>t.level<plan[1].level));
  assert.equal(new Set(plan.map(t=>t.key)).size,plan.length);
});

test('shared requests keep visible work bounded and cancel unstarted guard-ring jobs',async()=>{
  const jobs=[];
  const stream=createTileStream((x,y,l)=>new Promise(resolve=>jobs.push({resolve,id:terrainKey(x,y,l)})),
    {concurrency:2,speculative:1,budget:2});
  stream.setPlan([tile(1,1,3),tile(2,1,3)]);
  stream.tick();
  assert.strictEqual(stream.request(1,1,3),stream.request(1,1,3));
  const visible=stream.request(3,1,3);
  assert.equal(stream.request(4,1,3),undefined);
  stream.setPlan([tile(4,1,3)]);
  stream.tick();
  await delay();
  assert.deepEqual(jobs.map(j=>j.id),['3/1/1','3/3/1']);
  jobs[0].resolve(new Float32Array([123]));jobs[1].resolve(new Float32Array([456]));
  await visible;await delay();
  assert.equal(stream.request(1,1,3)[0],123);
  stream.tick();await delay();
  assert.equal(jobs[2].id,'3/4/1');
  jobs[2].resolve(new Float32Array([789]));await delay();
  assert.equal(stream.snapshot().cached,2);
  assert.ok(stream.snapshot().dropped>=1);
});

test('screen space error does not oscillate across small changes',()=>{
  assert.equal(stableScreenError(2,2.1),2);
  assert.equal(stableScreenError(2,2.61),2.5);
});
