import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {Cartesian3,Cartesian4,Ellipsoid}=createRequire(import.meta.url)('cesium');
import {orbitCamera} from '../web/mage/camera.js';
import {localLights} from '../web/magic/radiance.js';
import {advance,locomotion} from '../web/mage/motion.js';
import {offset} from '../web/magic/coordinates.js';

const flat=()=>({height:0});
const eye=shot=>shot.pivot+Math.sin(shot.angle)*shot.range;
test('Elevation changes ease in and settle at the same time across frame rates',()=>{
  const endpoints=[];
  for(const fps of [15,30,60,120]){
    const rig={};
    orbitCamera(rig,0,10,11,.3,flat);
    for(let i=0;i<fps;i++){
      const shot=orbitCamera(rig,1/fps,12,11,.3,flat);
      if(!i)assert.ok(shot.pivot>10&&shot.pivot<10.3);
      assert.ok(shot.pivot<=12);
    }
    assert.ok(rig.pivot>11.99);endpoints.push(rig.pivot);
  }
  assert.ok(Math.max(...endpoints)-Math.min(...endpoints)<1e-9);
});
test('A rising ridge cannot swallow the eye, and a receding ridge releases smoothly',()=>{
  const rig={};
  orbitCamera(rig,0,1,10,.1,flat);
  const peak=orbitCamera(rig,.016,1,10,.1,()=>({height:5}));
  assert.ok(eye(peak)>=5.379);
  const back=orbitCamera(rig,.016,1,10,.1,flat);
  assert.ok(eye(back)>5);
  for(const deg of [-1,-10,-45,-89.95]){
    const p=deg*Math.PI/180,shot=orbitCamera({},.016,1,11,p,flat);
    assert.ok(eye(shot)>=.379);
    if(deg<=-10)assert.ok(Math.abs(shot.angle-shot.look-p)<1e-6);
  }
});
test('Orbit retracts inside a tunnel and leaves space for the roof',()=>{
  const probe=d=>d>3?{height:18,solid:true}:{height:0,ceiling:2.8};
  const shot=orbitCamera({},0,1,10,.68,probe,true);
  assert.ok(eye(shot)<=2.53&&eye(shot)>.38);
  assert.ok(shot.range*Math.cos(shot.angle)<3);
});
const origin={lon:6,lat:45};
function walk(sample,fps=60,direction=0){
  const place={...origin},body=locomotion();
  for(let i=0;i<fps;i++)advance(body,place,{strength:1,direction},1/fps,(lon,lat)=>sample(...offset(origin,{lon,lat})));
  return offset(origin,place);
}
test('Walking steps onto low lips, checks headroom and slides along a blocked diagonal',()=>{
  for(const fps of [15,60,120]){
    const lip=walk((x,y)=>({height:y>.2?.34:0}),fps);
    assert.ok(lip[1]>2.4);
    const roof=walk((x,y)=>y>.2?{height:.34,ceiling:2.5}:{height:0},fps);
    assert.ok(roof[1]<=.201);
    const stone=walk((x,y)=>({height:x*x+(y-.45)**2<.45**2?1:0}),fps);
    assert.ok(stone[1]>1);
    const [x,y]=walk((x,y)=>({height:y>0?2:0}),fps,Math.PI/4);
    assert.ok(x>1&&y<=.001);
  }
});
test('Light positions retain metre precision at altitude, expire, and respect the light budget',()=>{
  const q={lon:-64,lat:43},camera={positionWC:Cartesian3.fromDegrees(q.lon,q.lat,2500)};
  const lights=localLights({Cartesian3,Cartesian4,Ellipsoid},{camera});
  const emit=z=>lights.emit(q,z,8,[1,.5,.2],1);
  emit(NaN);emit(100);
  assert.equal(lights.uniforms.localCount,0);
  for(let i=0;i<12;i++)emit(2502);
  assert.ok(lights.full);
  const {localPos0:v,localFlux0:f}=lights.uniforms;
  assert.ok(Math.abs(Math.hypot(v.x,v.y,v.z)-2)<1e-7);
  assert.equal(f.y,.5);
  lights.clear();assert.equal(lights.uniforms.localCount,0);
});

test('Crossing the horizon with a hillside behind the mage never snaps the view',()=>{
  const rig={};
  let prev;
  for(let i=40;i>=-160;i--){
    const shot=orbitCamera(rig,1/60,1,9,i*.001,()=>({height:4}));
    const pitch=shot.angle-shot.look;
    if(prev!=null)assert.ok(Math.abs(pitch-prev)<.01);
    prev=pitch;
  }
});
