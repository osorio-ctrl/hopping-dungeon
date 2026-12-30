import test from 'node:test';
import assert from 'node:assert/strict';
import {flightStep,scoutView} from '../web/mage/giyerno.js';
import {groveMesh} from '../web/flora/particles.js';

test('the camera follows the change of tread, not the jump arc or wing tuck',()=>{
  for(const fps of [20,60,120]){
    const a={lon:0,lat:0,altitude:10.325,floor:10,heading:0,pitch:0,beat:0,cloud:0,bank:0,speed:0,walking:true};
    const stairs=(_,lat)=>lat*111195>=.4?11.6:10;
    scoutView(a,0);
    let peak=0,maxLag=0;
    for(let i=0;i<fps*3;i++){
      const prev=a.viewHeight;
      flightStep(a,1/fps,{y:1},stairs);
      scoutView(a,1/fps);
      assert.ok(a.viewHeight>=prev-1e-6&&a.viewHeight<=11.92501);
      assert.ok(Number.isFinite(a.viewPitch)&&a.viewFold===1);
      peak=Math.max(peak,a.altitude);maxLag=Math.max(maxLag,a.altitude-a.viewHeight);
    }
    assert.ok(peak>12.02&&maxLag>.35&&maxLag<=1.131);
    assert.ok(Math.abs(a.viewHeight-11.925)<.001);
  }
});

test('a sustained turbo climb keeps the commanded vertical motion in frame',()=>{
  const a={altitude:22,heading:0,pitch:.75,speed:155,zoom:1,moving:true};
  scoutView(a,0);
  for(let i=0;i<100;i++){
    a.altitude+=155*Math.sin(.75)/60;
    scoutView(a,1/60);
    assert.ok(Math.abs(a.viewHeight-a.altitude)<.01);
  }
});

test('distant canopy batches keep multiple heights, trunks and separate crown families',()=>{
  const broad=groveMesh(0),pine=groveMesh(0,true);
  assert.ok(broad.blocks.filter(b=>b[6]===0).length>=8);
  assert.ok(new Set(broad.blocks.map(b=>b[2])).size>12);
  assert.notDeepEqual(broad.blocks,pine.blocks);
  assert.ok(groveMesh(0,false,true).length<broad.length);
  assert.ok(groveMesh(1).length<broad.length);
  assert.ok(groveMesh(5).length<groveMesh(1).length);
});
