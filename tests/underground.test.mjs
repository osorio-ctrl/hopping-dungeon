import test from 'node:test';
import assert from 'node:assert/strict';
import {landscape,point,offset} from '../web/magic/field.js';
import {passage,traceWall,wallMark} from '../web/magic/walls.js';
import {lining} from '../web/magic/interior.js';
import {recipe,balls} from '../web/magic/book.js';
import {advance,locomotion} from '../web/mage/motion.js';
import {bearing} from '../web/magic/writing.js';

const origin={lon:6,lat:45},base=2200;
const ridge=(x,y)=>{
  const d=offset(origin,{lon:x,lat:y})[1];
  return base+Math.max(0,Math.min(16,(d-5)*7,(15-d)*7));
};
const first=()=>traceWall(origin,base,0,20,ridge,[]);

test('A lateral scan stops at the near face. A gentle hill is not a wall',()=>{
  assert.equal(traceWall(origin,base,0,4,ridge,[]),undefined);
  assert.equal(traceWall(origin,base,0,20,(x,y)=>base+(y-origin.lat)*27000,[]),undefined);
  const q=first();
  assert.ok(q.distance>5&&q.distance<5.23);
  assert.equal(q.h,base+1.48);
  const cut=wallMark(q,balls[2],2,0,1);
  assert.equal(traceWall(origin,base,0,20,ridge,[cut]),undefined);
  assert.equal(passage([cut],point(origin,0,9),base+16,base+16),undefined);
  assert.equal(passage([cut],point(origin,2.3,9),base+16,base),undefined);
  const mesh=lining(origin,[cut],ridge);
  assert(mesh.length>0&&mesh.every(Number.isFinite));
  assert(mesh.some((v,i)=>i%5===2&&v>base+3));
});

test('Fire and water on the cliff affect only local 3D marks, including after reload',()=>{
  let saved;
  const storage={setItem:(k,data)=>saved=data,getItem:()=>saved};
  const field=landscape(storage);
  field.tick(0,origin);
  const before=field.pixels.slice(),q=first();
  field.impact(q,balls[0],2,0);
  for(let i=0;i<12;i++)field.tick(.35,origin,{rh:30,u:2,v:1,temp:25},()=>true);
  assert.equal(field.walls.length,1);
  assert.equal(field.walls[0].z,q.h);
  assert.ok(field.walls[0].burn>0);
  assert.equal(field.fires.length,0);
  field.impact({...q,h:q.h+10},balls[1],2,0);
  assert.ok(field.walls[0].burn>0);
  field.impact(q,balls[1],2,0);
  assert.equal(field.walls[0].burn,0);
  field.impact(q,balls[2],2,0);
  assert.deepEqual(field.pixels,before);
  field.save();
  const restored=landscape(storage);
  restored.tick(0,origin);
  assert.deepEqual(restored.cuts,field.cuts);
  restored.clear();assert.equal(restored.cuts.length,0);
});

test('A second hit on the end wall extends the opening without changing the summit',()=>{
  const mountain=(x,y)=>base+Math.max(0,Math.min(40,(y-origin.lat)*555975-25));
  const q=traceWall(origin,base,0,35,mountain,[]);
  const a=wallMark(q,recipe(7),2,0,1);
  const cap=traceWall(origin,base,0,35,mountain,[a]);
  assert.ok(Math.abs(cap.distance-q.distance-12)<.02);
  const b=wallMark(cap,balls[2],2,0,1);
  const next=traceWall(origin,base,0,35,mountain,[a,b]);
  assert.ok(Math.abs(next.distance-cap.distance-12)<.02);
});

test('Walking and jumping under the arch keeps the player on the lower floor',()=>{
  const actor={...origin},body=locomotion(),cuts=[wallMark(first(),balls[2],2,0,1)];
  const support=(lon,lat)=>{
    const height=ridge(lon,lat);
    return passage(cuts,{lon,lat},height,base,.3)??{height};
  };
  for(let i=0;i<180;i++){
    advance(body,actor,{direction:0,strength:1,run:true,jump:i===75},1/60,support);
    assert.equal(support(actor.lon,actor.lat).height,base);
    assert.ok(body.lift<=1.181);
  }
  assert.ok(offset(origin,actor)[1]>18);
});

test('The horizon and low camera angles preserve the horizontal swipe axes',()=>{
  for(const pitch of [-1.56,-.43,0,.003,1.56]){
    assert.equal(bearing({pitch,heading:0},1,0),Math.PI/2);
    assert.equal(bearing({pitch,heading:0},-1,0),-Math.PI/2);
    assert.equal(bearing({pitch,heading:0},0,-1),0);
  }
});

test('A tile refinement moves the bore and the player together but not the summit geometry',()=>{
  const field=landscape();
  field.tick(0,origin);
  const q=first();
  q.pin.h=base;
  field.impact(q,balls[2],2,0);
  const actor={...point(origin,0,8),walkZ:base};
  const before=field.pixels.slice();
  field.alignWalls(()=>base+74,actor);
  assert.equal(actor.walkZ,base+74);
  assert.equal(field.cuts[0].z,actor.walkZ);
  assert.deepEqual(field.pixels,before);
  field.alignWalls(()=>base+74,actor);
  assert.equal(actor.walkZ,base+74);
});
