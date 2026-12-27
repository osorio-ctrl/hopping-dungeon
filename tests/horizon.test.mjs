import test from 'node:test';
import assert from 'node:assert/strict';
import {traceHorizon,grassPlan,surfaceHeight} from '../web/grass/horizon.js';

const view={x:0,y:0,z:5};
const rad=Math.PI/180;
const flat=()=>0;
const point=(a,d)=>[Math.sin(a*rad)*d,Math.cos(a*rad)*d];
test('march through flat land, with 60 degrees of anticipation either side',()=>{
  const horizon=traceHorizon(view,0,60*rad,flat);
  assert.ok(horizon.furthest>9500);
  assert.equal(horizon.classify(0,135),'visible');
  for(const a of [-70,70])assert.equal(horizon.classify(...point(a,135)),'margin');
  assert.equal(horizon.classify(0,-135),'behind');
});
test('a ridge obscures a valley, but a taller summit beyond it is still visible',()=>{
  const terrain=(x,y)=>{const d=Math.hypot(x,y);return d>=20&&d<35?40:d>=150?400:0;};
  const horizon=traceHorizon(view,0,60*rad,terrain);
  assert.equal(horizon.classify(0,22),'visible');
  assert.equal(horizon.classify(0,90),'hidden');
  assert.equal(horizon.classify(0,150),'visible');
});
test('unknown terrain does not cause aggressive culling',()=>{
  const horizon=traceHorizon(view,0,60*rad,()=>undefined);
  assert.equal(horizon.classify(0,135),'visible');
});
for(const mobile of [true,false]){
  test('grass is prepared on both sides, behind the player and before a turn, mobile='+mobile,()=>{
    const plan=h=>grassPlan(view,traceHorizon(view,h*rad,60*rad,flat,mobile),mobile);
    const start=plan(0),turned=plan(45);
    assert.ok(start.some(p=>p.zone==='margin'&&p.x<0));
    assert.ok(start.some(p=>p.zone==='margin'&&p.x>0));
    assert.ok(start.some(p=>p.d<55&&p.zone==='behind'));
    assert.ok(start.some(p=>p.d>(mobile?96:142)));
    const resident=new Set(start.map(p=>p.key));
    assert.ok(turned.filter(p=>p.zone==='visible').every(p=>resident.has(p.key)));
    assert.deepEqual(plan(360).map(p=>p.key),start.map(p=>p.key));
  });
}

test('offscreen reads use the deepest resident heightmap and allow missing data',()=>{
  const rectangle={west:0,east:2,south:0,north:2};
  const point={longitude:1.5,latitude:1.5};
  const C={Rectangle:{contains:()=>true}};
  const tile=h=>({rectangle,data:{vertexArray:{},terrainData:{interpolateHeight:()=>h}}});
  const parent=tile(3);
  const globe={_surface:{_levelZeroTiles:[parent]},getHeight:()=>2};
  parent._northeastChild=tile(8);
  assert.equal(surfaceHeight(C,globe,point),8);
  delete parent._northeastChild.data.vertexArray;
  assert.equal(surfaceHeight(C,globe,point),3);
  delete globe._surface;
  assert.equal(surfaceHeight(C,globe,point),2);
});
