import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advance,locomotion} from '../web/mage/motion.js';
import {decode} from '../web/mage/skin.js';
import {pose} from '../web/mage/procedural.js';
import {errantGlb} from '../web/mage/errant.js';
import {timber,advanceWood,nearestWood,kickWood} from '../web/flora/timber.js';

test('walks both ways on high voxel steps without cycling through Fall, respects walls and low ceilings',()=>{
  for(const hz of [30,60,120])for(const h of [.25,.5,.75,-.5,-.75,1]){
    const body=locomotion(),place={lat:0,lon:0};
    const sample=(lon,lat)=>({height:h*Math.floor((lat*111195+.05)/.9)});
    for(let i=0;i<hz*2;i++){
      advance(body,place,{strength:1,direction:0},1/hz,sample);
      if(h!==1)assert.equal(body.action,'Walk');
      assert.ok(Math.abs(body.stepOffset)<=Math.abs(h)*1.12);
    }
    assert.ok(h===1?place.lat*111195<.85:place.lat*111195>4.8);
  }
  const place={lat:0,lon:0};
  advance(locomotion(),place,{strength:1,direction:0},.05,(x,y)=>({height:y>0?.5:0,ceiling:2.6}));
  assert.equal(place.lat,0);
});

test('voxel ledges keep boot soles level and airborne hands outboard',()=>{
  const rig=decode(errantGlb(readFileSync('web/mage/maga.glb')));
  const step=pose(null,null,rig),focus={lon:0,lat:0,range:10};
  const sample=x=>x>0?.25:0;
  const frame=(action,vy)=>step(action,.5,1/60,focus,0,0,sample,null,null,{action,vy,speed:0,lift:vy?1:0});
  const {contacts}=frame('Idle',0);
  assert.equal(contacts.length,2);
  assert.ok(contacts.every(c=>c.pitch===0&&c.roll===0));
  for(const vy of [8,4,.1,-.1,-4,-8]){
    let j;
    for(let k=0;k<15;k++)j=frame(vy>0?'Jump':'Fall',vy).joints;
    for(const i of [11,23]){
      assert.ok(j[i+3][2]>j[i][2]-.2);
      assert.ok(Math.abs(j[i+3][1])>Math.abs(j[i][1])+.22);
    }
  }
});

test('a felled trunk retains length, settles, wakes on impact and rolls downhill',()=>{
  const root={lon:0,lat:0,z:0,height:10,radius:.44};
  for(const hz of [30,60,120])for(const slope of [0,.23]){
    const b=timber(root,0),ground=(x,y)=>slope*y;
    let hits=0;
    for(let i=0;i<6*hz;i++){
      if(advanceWood(b,1/hz,ground))hits++;
      assert.ok(Math.abs(Math.hypot(...b.a.map((v,k)=>v-b.b[k]))-b.length)<1e-6);
    }
    assert.equal(hits,1);
    if(slope){assert.ok(b.roll>1&&b.b[1]<-1);continue;}
    assert.ok(b.still>.65);
    assert.ok(Math.abs(b.a[2]-b.r)<.01&&Math.abs(b.b[2]-b.r)<.01);
    const p=nearestWood(b,{lon:3/111195,lat:0,z:b.r});
    assert.ok(p.d<.02);
    kickWood(b,p.f,[0,18,1]);assert.equal(b.still,0);
    advanceWood(b,1/30,ground);assert.ok(b.a[1]>0);
  }
});
test('stepped ground cannot inject vertical launch velocity after impact',()=>{
  for(const hz of [30,60,120]){
    const b=timber({lon:0,lat:0,z:2280,height:23,radius:.94},0,[5,3,0]);
    const ground=(x,y)=>2280+Math.round(-x*1.26-y*.49)*.25;
    for(let i=0;i<12*hz;i++){
      advanceWood(b,1/hz,ground);
      if(b.grounded)for(const end of [b.a,b.b]){
        assert.ok(end[2]-ground(end[0],end[1])<2);
      }
    }
    assert.ok(b.grounded);
  }
});
