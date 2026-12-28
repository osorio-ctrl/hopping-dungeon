import {visibleRoots,reusable} from '../web/grass/visibility.js';
import {heightSampler} from '../web/heights.js';
import {plantBuffer} from '../web/grass/plants.js';
import {createGrassNoise} from '../web/grass/noise.js';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';

const C={Rectangle:{contains:(r,p)=>p.longitude>=r[0]&&p.longitude<=r[1]}};
const p={longitude:0,latitude:0};
const tile=()=>({rectangle:[-1,1],data:{renderedMesh:{}}});

test('exact samples follow mesh replacement, LOD fallback and point movement',()=>{
  const root=tile();
  let calls=0;
  const g={_surface:{_levelZeroTiles:[root]},getHeight:()=>++calls};
  const h=heightSampler(C,g);
  assert.equal(h.get(p),1);
  assert.equal(h.get({...p}),1);
  assert.equal(h.get({...p,latitude:Number.EPSILON}),2);
  root._southwestChild=tile();
  assert.equal(h.get(p),3);
  root._southwestChild.data.renderedMesh={};
  assert.equal(h.get(p),4);
  delete root._southwestChild;
  assert.equal(h.get(p),1);
  assert.deepEqual(h.stats,{hits:2,misses:4});
});

test('transient missing heights are retried, camera history is bounded',()=>{
  const g={_surface:{_levelZeroTiles:[tile()]},getHeight:()=>undefined};
  const h=heightSampler(C,g);
  assert.equal(h.get(p),undefined);
  g.getHeight=()=>0;
  assert.equal(h.get(p),0);
  assert.equal(h.get(p),0);
  g.getHeight=()=>10;
  for(let i=1;i<=256;i++)h.get({longitude:i/500,latitude:0});
  assert.equal(h.get(p),10);
  delete g._surface;
  g.getHeight=()=>11;
  assert.equal(h.get(p),11);
});

test('plant buffers keep the original roots, normals and seeds at every density',()=>{
  const noise=createGrassNoise(187);
  const actual=[0,1,2].map(tier=>{
    const side=16/(4>>tier)+1;
    const heights=Float64Array.from({length:side*side},(_,i)=>1200+Math.sin(i*.13)*.24);
    const patch={cx:-2,cy:7,tier,heights};
    const result=plantBuffer(patch,noise);
    assert.equal(plantBuffer(patch,noise,()=>true).length,0);
    return createHash('sha256').update(result).digest('hex');
  });
  assert.deepEqual(actual,["47172264ec467e6984e59541c35a17bebee86884f8172527b55004910ffe72f4","407282f471b7fc6839f21fdfa034046c201e204e102cf94a1524fe3890b7735e","e358db4988ed65d52a5045398cc89c5e8bcf59cd7896e74a7d362efe11e71dfa"]);
});

test('compact buffers preserve visible roots and original ordering at all three cutoffs',()=>{
  const player={x:0,y:0};
  const root=(x,tier)=>[x,0,0,.5,1,0,0,1,0,0,tier];
  const all=[root(45,1),root(40,2),root(90,0),root(115,0),root(-11,2),root(24.7,2)];
  const values=new Float32Array(all.flat()),out=new Float32Array(values.length);
  const n=visibleRoots(values,player,96,[{x:1,y:0,z:0,w:0}],out);
  assert.deepEqual(out.slice(0,n),new Float32Array([all[0],all[2],all[5]].flat()));
});

test('a camera turn or move beyond the guard invalidates the compact buffer',()=>{
  const planes=[{x:1,y:0,z:0,w:0}];
  const c={x:0,y:80,mid:0,px:0,py:0,bounds:{radius:12},selection:planes};
  assert.ok(reusable(c,{x:.5,y:.1},planes));
  assert.ok(!reusable(c,{x:1.5,y:0},planes));
  assert.ok(!reusable(c,{x:0,y:0},[{x:0,y:1,z:0,w:0}]));
});
