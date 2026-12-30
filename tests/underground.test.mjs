import test from 'node:test';
import assert from 'node:assert/strict';
import {landscape,point,offset} from '../web/magic/field.js';
import {passage,traceWall,wallMark} from './fixtures/elemental/walls.js';
import {lining} from './fixtures/elemental/interior.js';
import {recipe,balls} from './fixtures/elemental/book.js';
import {advance,locomotion} from '../web/mage/motion.js';
import {bearing} from './fixtures/elemental/writing.js';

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

test('legacy scorches, tunnels, displaced water and craters disappear on startup, other saves survive',()=>{
  const old=JSON.stringify([{...origin,h:-6,r:7,burn:1},{...origin,h:3,r:4,wall:true,length:12}]);
  const records=new Map([['hd:elemental:2',old],['hopping.water.1','[[6,45,7,0]]'],['hd-sky-v1','sky'],['hopping.london.cuts.1','city']]);
  const storage={getItem:k=>records.get(k),setItem:(k,v)=>records.set(k,v),removeItem:k=>records.delete(k)};
  const field=landscape(storage);
  field.tick(0,origin);
  assert.equal(field.delta(origin),0);
  assert.equal(field.edits.length,0);
  assert.equal(field.fires.length,0);
  assert.deepEqual([...records.values()],['sky','city']);
  field.quarry(origin,{angle:0,radius:.55,mesh:1});
  field.save();
  assert.equal(landscape(storage).edits.length,1);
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

test('a retired wall hit cannot open a bore and a locked browser cannot restore old edits',()=>{
  const field=landscape({removeItem(){throw Error()},getItem:k=>k==='hd:elemental:2'?'[{"lon":6,"lat":45,"h":-2,"r":3}]':null});
  field.tick(0,origin);
  const before=field.pixels.slice();
  field.impact(first(),balls[2],2,0);
  assert.equal(field.edits.length,0);
  assert.deepEqual(field.pixels,before);
});
