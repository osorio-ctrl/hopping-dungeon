import test from 'node:test';
import assert from 'node:assert/strict';
import {MIN,MAX,cameraPitch,zoomBlend,zoomStep,orbitSubject,wrap,distanceAt,zoomAt} from '../web/world.js';

test('free orbit from close range to Earth and back respects the log speed cap',()=>{
  for(const dt of [1/144,1/60,1/24,.08]){
    let x=Math.log(11);
    for(const end of [MAX,MIN,11]){
      const goal=Math.log(end);
      for(let i=0;i<Math.ceil(8/dt)&&x!==goal;i++){
        const y=zoomStep(x,goal,dt);
        assert.ok(Math.abs(y-x)<=3.2*dt+1e-10);
        assert.ok(Math.abs(goal-y)<Math.abs(goal-x));
        x=y;
      }
      assert.equal(x,goal);
    }
  }
});
test('tilt is reversible and the handoffs have zero slope',()=>{
  for(const tilt of [-85,0,14,24,38,72]){
    assert.equal(cameraPitch(20,tilt),tilt);
    assert.ok(Math.abs(cameraPitch(MAX,tilt)-89.99)<1e-8);
    let prev=tilt;
    for(let i=0;i<=1000;i++){
      const d=distanceAt(i/1000),angle=cameraPitch(d,tilt);
      assert.ok(Math.abs(zoomAt(d)-i/1000)<1e-8);
      assert.ok(angle>=prev-1e-8&&angle-prev<(tilt===24?.25:1.5));
      prev=angle;
    }
  }
  for(const [start,end] of [[20,120],[28,2200]]){
    assert.ok(zoomBlend(start*1.0001,start,end)<1e-7);
    assert.ok(zoomBlend(end*.9999,start,end)>1-1e-7);
  }
});
test('whale tracking stays near the target across the date line',()=>{
  const eye={lon:179.94,lat:13.3,altitude:2300,pitch:-.1};
  const focus={lon:-179.91,lat:13.2,z:360};
  assert.deepEqual(orbitSubject({...eye},focus,0),eye);
  for(let k=1;k<=100;k++){
    const v=orbitSubject({...eye},focus,k*.08);
    assert.ok(Math.abs(wrap(v.lon-focus.lon))<.16);
    assert.ok(v.altitude>eye.altitude&&v.altitude<=MAX);
    assert.ok(v.pitch<0&&v.pitch>-Math.PI/2);
  }
  const high=orbitSubject({...eye},focus,8);
  assert.ok(Math.abs(wrap(high.lon-focus.lon))<1e-8);
  assert.equal(high.altitude,MAX);
});

test('follow zoom is independent from the free camera orbital ceiling',async()=>{
  const {readFileSync}=await import('node:fs');
  const app=readFileSync('web/app.js','utf8');
  assert.match(app,/const followLimit=48;/);
  assert.match(app,/range:number\('range',14,MIN,followLimit\)/);
  assert.match(app,/goal=clamp\(log,Math.log\(MIN\),Math.log\(state.deck\?\.visit==='escort'\?110:followLimit\)\)/);
  assert.match(app,/bossZoomLimit=Math.log\(MAX\/18000\)/);
  assert.ok(MAX>1e7);
});
