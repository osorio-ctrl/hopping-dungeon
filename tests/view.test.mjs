import test from 'node:test';
import assert from 'node:assert/strict';
import {pan,mapCenter} from '../web/map-camera.js';
import {shadowLobes} from '../web/mage/shadows.js';
import {leafCards} from '../web/flora/light.js';
import {scatter} from '../web/rocks/scree.js';
import {grassPlan} from '../web/grass/horizon.js';
import {visibleRoots} from '../web/grass/visibility.js';
import {terrainPlan} from '../web/terrain/terrain-stream.js';
import {profile} from '../web/sky/weather.js';
import {landscape} from '../web/magic/field.js';
import {balls} from '../web/magic/book.js';

test('Panning across the dateline preserves mage position, facing and support',()=>{
  const state={lon:179.9999,lat:1,range:282,walkZ:2200,travel:1.9,heading:0};
  const start={...state};
  pan(state,Math.PI/2,500);
  const view=mapCenter(state);
  assert.ok(view.lon<0);
  assert.equal(view.floor,2200);
  state.range=11;
  assert.equal(view.range,11);
  assert.equal(mapCenter(state),view);
  delete state.map;
  assert.deepEqual(state,{...start,range:11});
});

test('Four shadow directions respond to the active sun or moon and cloud cover',()=>{
  const day=shadowLobes(1,0,.5,1,0);
  assert.equal(day.length,4);
  assert.ok(day[0][0]<0&&day[1][1]<0&&day[2][0]>0&&day[3][1]>0);
  assert.ok(day.slice(1).every(d=>d[2]<day[0][2]*.08));
  assert.ok(shadowLobes(1,0,.8,1,1)[0][2]<day[0][2]);
  assert.ok(shadowLobes(-1,0,.4,.32,0)[0][0]>0);
  assert.ok(shadowLobes(1,0,0,0,0).every(d=>d[2]===0));
});

test('Leaf shadows use the actual crown anchors, atlas tile and mask size only once per quad',()=>{
  const tri=[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]];
  const vertices=tri.flatMap(([x,y])=>[1,2,3,0,0,0,1,2*x,2*y,0,4]);
  assert.deepEqual(leafCards(vertices),[[1,2,3,2,4]]);
});

test('Distant stones, grass clusters and terrain guard rings extend beyond the old bounds',()=>{
  assert.ok([...scatter(6.911,45.926,1200,3)].length);
  assert.equal([...scatter(6.911,45.926,1501,3)].length,0);
  for(const mobile of [true,false]){
    const plan=grassPlan({x:0,y:0},{classify:()=> 'visible'},mobile);
    assert.ok(plan.some(c=>c.d>3*(mobile?96:142)));
    const o={lon:6.911,lat:45.926,height:800};
    const near=terrainPlan(o,mobile);
    assert.ok(terrainPlan(o,mobile,3).some(a=>!near.some(b=>a.key===b.key)));
  }
  const roots=new Float32Array([66,0,0,1,1,0,0,1,0,0,2]);
  assert.equal(visibleRoots(roots,{x:0,y:0},426,[],roots.slice(),3),11);
});

test('Local magic changes ground air while the regional forecast stays independent',()=>{
  const q={lon:6.9,lat:46};
  const air=Array.from({length:3},()=>({cloud:30,temp:18,rh:58,w:0,z:2200,u:2,v:3}));
  const sky=profile(0,air,.45,0),field=landscape();
  field.tick(0,q);
  for(const spell of [balls[1],balls[3]])field.impact(q,spell,2,0);
  const tile={...air[0]};
  field.affect(tile,q.lon,q.lat);
  assert.notDeepEqual(tile,air[0]);
  assert.deepEqual(profile(0,air,.45,0),sky);
});
