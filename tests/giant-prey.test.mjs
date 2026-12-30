import test from 'node:test';
import assert from 'node:assert/strict';
import {regions,territory,seedNext,advance,size,survey} from '../web/moth/range.js';
import {distance,shift,delta} from '../web/fauna/ecology.js';
import {poseJob} from '../web/moth/wild-pose.js';
import {Steering} from '../web/moth/steering.js';
import {readFileSync} from 'node:fs';
import {decodeHeightGrid} from '../web/terrain/chamonix/grid.js';

const origin={lon:6.911,lat:45.926};
const flat=()=>({h:120,top:120,wet:false});
function setup(land=flat){
  const c=territory(regions(origin)[0]);
  const ctx={land,food:()=>true,cache:new WeakMap(),others:[],utc:Date.UTC(2026,5,14,12)};
  for(let i=0;i<132&&c.animals.length<7;i++){
    const a=seedNext(c,origin,land,ctx.food,ctx.others);
    if(a)ctx.others.push(a);
  }
  return {c,ctx};
}
test('Stable territories seed several existing variants on land, off camera, never in water',()=>{
  const {c}=setup();
  assert.equal(c.animals.filter(a=>a.rabbit).length,3);
  assert.equal(c.animals.filter(a=>!a.rabbit).length,4);
  assert.ok(c.animals.every(a=>distance(origin,a)>=1450));
  assert.deepEqual(c,setup().c);
  assert.equal(setup(()=>({h:25,wet:true})).c.animals.length,0);
  assert.ok(regions({lon:179.995,lat:4}).some(a=>a.lon<0));
});
test('Original bestiary streams have matching topology through all states',()=>{
  const {c}=setup();
  for(const a of c.animals.slice(0,2)){
    let n;const rig={};
    for(const mode of ['walk','sleep','graze','nectar','scratch','groom','migrate']){
      const pose=poseJob({...a,mode,links:new Steering().links,time:2,clock:a.clock++,body:!a.rabbit&&!n},rig);
      assert.ok(pose.data.every(Number.isFinite));
      if(pose.body)assert.ok(pose.body.data.every(Number.isFinite));
      n??=pose.data.length;assert.equal(n,pose.data.length);
      assert.ok(pose.core*16<=n);
    }
  }
});
test('Courting pairs feed, rest, breed, grow and migrate within the population limit',()=>{
  const {c,ctx}=setup();
  const kinds=new Set(),babies=new Map();
  for(let i=0;i<20000;i++){
    advance([c],ctx,.04);
    for(const a of c.animals){
      kinds.add(a.mode);
      assert.ok(Number.isFinite(a.lon+a.lat+a.z+a.age));
      if(a.leap)kinds.add('jump');
      if(a.age<1&&!babies.has(a)){
        assert.equal(a.pregnant,undefined);
        babies.set(a,size(a));
      }
      if(!a.rabbit)assert.ok(a.z>=120+9*size(a)-.01);
    }
  }
  for(const mode of ['migrate','jump','graze','nectar','sleep','groom'])assert.ok(kinds.has(mode),mode);
  assert.ok(babies.size>0);
  assert.ok(c.animals.length<=11);
  assert.ok([...babies].some(([a,k])=>size(a)>k));
  assert.ok(c.food<1&&c.nectar<1);
});
test('Rabbit brakes for a cliff, moth scans the ridge beyond its wings',()=>{
  const {ctx,c}=setup();
  const [r,m]=c.animals;
  Object.assign(r,origin,{heading:0,course:0,speed:20,mode:'walk',hunger:.1,fatigue:.1});
  const cliff=p=>({h:delta(origin,p).dy>470?900:120,wet:false});
  ctx.land=cliff;
  Object.assign(m,origin);
  const air=survey(m,cliff,0,600);
  assert.equal(air.ahead,900);
  assert.equal(air.high,120);
  c.animals=ctx.others=[r];
  for(let i=0;i<1200;i++){
    advance([c],ctx,.04);
    assert.ok(delta(origin,r).dy+size(r)*27<470);
  }
});
test('Steep Chamonix relief is rejected, gentle slopes support the same footprints',()=>{
  const path=new URL('../web/terrain/chamonix/',import.meta.url);
  const meta=JSON.parse(readFileSync(new URL('metadata.json',path)));
  const data=readFileSync(new URL('elevation.bin',path));
  const dem=decodeHeightGrid(meta,data.buffer.slice(data.byteOffset,data.byteOffset+data.length));
  const land=p=>{
    const {dx,dy}=delta(origin,p);
    const i=Math.round(400+dx*.4),j=Math.round(400-dy*.4);
    return {h:dem[i+j*801],wet:false};
  };
  const {c}=setup();
  let steep=0;
  for(const a of c.animals)for(let x=-550;x<=550;x+=100)for(let y=-550;y<=550;y+=100){
    const s=survey({...a,...shift(origin,x,y)},land);
    assert.ok(s?.grid.every(Number.isFinite));
    if(s.high-s.low>s.r){assert.equal(s.safe,false);steep++}
  }
  assert.ok(steep>0);
  for(const a of c.animals){
    const ramp=p=>({h:1500+.04*delta(origin,p).dy,wet:false});
    const s=survey({...a,...origin},ramp);
    assert.ok(s.safe&&s.low<s.h&&s.h<s.high);
  }
});
test('Approaching giants turn before touching and stop for obstacles in their path',()=>{
  const {c,ctx}=setup();
  const pair=c.animals.filter(a=>a.rabbit).slice(0,2);
  c.animals=ctx.others=pair;
  for(const [i,a] of pair.entries()){
    Object.assign(a,shift(origin,0,i*1150),{heading:i*Math.PI,course:i*Math.PI,
      hunger:.1,fatigue:.12,mode:'walk',speed:22});
  }
  for(let i=0;i<1200;i++){
    advance([c],ctx,.04);
    assert.ok(distance(...pair)>=(size(pair[0])+size(pair[1]))*35);
  }
  const a=pair[0],before={...a};
  ctx.blocked=()=>true;
  for(let i=0;i<50;i++)advance([c],ctx,.04);
  assert.equal(distance(before,a),0);
});
test('A tired moth lands, folds and takes off without teleporting',()=>{
  const {c,ctx}=setup(),a=c.animals.find(a=>!a.rabbit);
  c.animals=ctx.others=[a];
  a.fatigue=1;a.hunger=.1;
  let down=false,up=false;
  for(let i=0;i<2000;i++){
    const z=a.z;
    advance([c],ctx,.04);
    assert.ok(Math.abs(a.z-z)<2.7);
    if(a.air<.01&&a.mode==='sleep')down=true;
    if(down&&a.air>.98)up=true;
  }
  assert.ok(down&&up);
});
