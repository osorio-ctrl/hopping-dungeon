import test from 'node:test';
import assert from 'node:assert/strict';
import {chase,orbitCamera,minTilt,swimPitch} from '../web/mage/camera.js';

const rad=Math.PI/180;
function view(tilt,distance,depth,floor=-100,wall=Infinity){
  const rig={},eye={},dt=1/60;
  const blocked=(x,y,z,r)=>depth?false:Math.max(0,floor+r-z);
  const probe=d=>({height:floor,solid:d>=wall});
  let shot;
  for(let i=0;i<120;i++){
    const v=chase(rig,dt,0,tilt*rad,distance,blocked,false,depth);
    const p=swimPitch(v.pitch,v.range,depth);
    shot=orbitCamera(eye,dt,1.86,v.range,p,probe,Number.isFinite(wall),depth,Math.min(p,v.lookPitch));
  }
  return {range:shot.range,tilt:(shot.angle-shot.look)/rad,
    height:shot.pivot+shot.range*Math.sin(shot.angle),
    span:shot.range*Math.cos(shot.angle)};
}

test('open water preserves the wheel radius throughout an upward orbit',()=>{
  for(const tilt of [14,0,-45,-85])for(const distance of [7,11,17,20]){
    const shot=view(tilt,distance,30);
    assert.ok(Math.abs(shot.range-distance)<1e-5);
    assert.ok(Math.abs(shot.tilt-tilt)<1e-5);
  }
});

test('looking skyward respects the ground, a hillside and the seabed',()=>{
  assert.equal(minTilt,-85);
  for(const [depth,floor] of [[0,0],[0,3],[30,-4]]){
    for(const tilt of [-45,-85,-120]){
      const shot=view(tilt,17,depth,floor);
      assert.ok(shot.height>=floor+.38-1e-6);
      assert.ok(Math.abs(shot.tilt-Math.max(minTilt,tilt))<1e-5);
    }
  }
});

test('a wall limits camera travel without cancelling upward look',()=>{
  const shot=view(-65,20,0,0,2);
  assert.ok(shot.span<2&&shot.span>0);
  assert.ok(Math.abs(shot.tilt+65)<1e-5);
});

test('near the surface the camera can zoom out without leaving the water',()=>{
  const shot=view(32,20,3);
  assert.ok(shot.height<=3.02);
  assert.ok(Math.abs(shot.range-20)<1e-5);
});
