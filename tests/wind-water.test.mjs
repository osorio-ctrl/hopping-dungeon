import test from 'node:test';
import assert from 'node:assert/strict';
import {windSea,waveAmplitude} from '../web/water/swell.js';
import {waveField,size,mid} from '../web/water/waves.js';
import {point} from '../web/magic/coordinates.js';

const origin={lon:-38.6,lat:-3.5};
test('wind waves keep phase across a camera recenter and respond gradually to gusts',()=>{
  const sea=windSea();
  sea.advance(1,origin,{u:6,v:3},false);
  const before=sea.sample(7,-2),next=point(origin,4,0);
  sea.move(next);
  assert.ok(Math.abs(before-sea.sample(3,-2))<1e-6);
  sea.advance(1/60,next,{u:-6,v:-3},false);
  assert.ok(sea.state.u>5&&sea.state.u<6);
  assert.equal(waveAmplitude(0),0);
  assert.ok(waveAmplitude(9)>waveAmplitude(2));
  assert.equal(waveAmplitude(9,true),.5*waveAmplitude(9));
});
test('the entire outer grid is transparent, with an isotropic transition',()=>{
  const f=waveField(); f.center(origin,0,()=>true);
  const data=f.encode(),alpha=(x,y)=>data[4*((mid+y)*size+mid+x)+3];
  for(let i=-mid;i<=mid;i++)for(const side of [-mid,mid]){
    assert.equal(alpha(i,side),0);assert.equal(alpha(side,i),0);
  }
  assert.equal(alpha(45,0),alpha(36,27));
  assert.ok(alpha(0,0)>250&&alpha(48,0)>100&&alpha(48,0)<150);
  for(let i=1;i<=mid;i++){
    const drop=alpha(i-1,0)-alpha(i,0);
    assert.ok(drop>=0&&drop<=17);
  }
});
test('SPH transports wave crests downwind on both axes',()=>{
  for(const [u,v] of [[8,0],[-8,0],[0,8],[0,-8]]){
    const f=waveField(),j=mid*(size+1);
    f.center(origin,0,()=>true);
    let x=0,y=0;
    // For a traveling wave the negative product of vertical velocity
    // and spatial gradient points along the propagation direction.
    for(let i=0;i<180;i++){
      f.step(.025,origin,()=>({u,v}),false);
      if(i<60)continue;
      x-=f.v[j]*(f.h[j+2]-f.h[j-2]);
      y-=f.v[j]*(f.h[j+2*size]-f.h[j-2*size]);
    }
    assert.ok(x*u+y*v>8);
    assert.ok(Math.abs(x*v-y*u)<.5*(x*u+y*v));
  }
});
test('the physical grid boundary continues the same water level, even kilometres away',()=>{
  const f=waveField();
  f.center(origin,0,()=>true);
  f.step(.08,origin,()=>({u:8,v:-3}),false);
  for(const x of [15,15.5,16,17,600,5800,-7900]){
    const height=f.height(point(origin,x,0));
    assert.ok(Math.abs(height-f.sea.sample(x,0))<1e-6);
  }
  const before=f.height(point(origin,4000,200));
  const next=point(origin,4,0);
  f.center(next,0,()=>true);
  f.step(0,next,()=>({u:8,v:-3}),false);
  assert.ok(Math.abs(before-f.height(point(origin,4000,200)))<1e-6);
});
test('the globe owns water coverage and traces the camera ray without cutting a disc',async()=>{
  const {readFile}=await import('node:fs/promises');
  const {waterSource}=await import('../web/anywater/surface.js');
  const globe=await readFile(new URL('../web/render.js',import.meta.url),'utf8');
  const live=await readFile(new URL('../web/water/live.js',import.meta.url),'utf8');
  assert.doesNotMatch(globe,/nearXY|if\(awLive==2\.&&original/);
  assert.doesNotMatch(live,/new C\.DrawCommand/);
  assert.match(waterSource,/hit=marchWater\(base,ray/);
  assert.match(waterSource,/p=base\+ray\*hit/);
});
