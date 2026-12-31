import test from 'node:test';
import assert from 'node:assert/strict';
import {carrots} from '../web/mage/carrots.js';
import {heightSampler} from '../web/heights.js';
import {point,offset} from '../web/magic/coordinates.js';
const origin={lon:5,lat:11,z:100};

test('a plant follows the drawn terrace instead of the finer resident child and refuses fill meshes',()=>{
 const tile=z=>{
   const mesh={voxelTops:new Float32Array([z]),voxelSide:1};
   return {level:17,rectangle:{west:0,south:0,north:1,east:1},data:{mesh,renderedMesh:mesh}};
 };
 const parent=tile(120),child=tile(134);
 parent._northwestChild=child;
 const globe={_surface:{_levelZeroTiles:[parent],_tilesToRender:[parent]}};
 const sample=heightSampler({Rectangle:{contains:()=>true}},globe);
 const p={longitude:.5,latitude:.5};
 assert.equal(sample.get(p),134);
 assert.equal(sample.planted(p),120);
 parent.data.renderedMesh={};
 assert.equal(sample.planted(p),undefined);
 globe._surface._tilesToRender=[child];
 assert.equal(sample.planted(p),134);
});
test('distant and partially pulled roots resettle without resetting extraction or leaving invisible collisions',()=>{
 let h=100,open=false;
 const ground=()=>100;ground.planted=()=>h;
 const garden=carrots(ground,()=>false,{caves:{locate:()=>({cell:{open}})}});
 garden.survey(origin,.01);
 const a=[...garden.roots.values()][0];
 const q={...point(a,224,0),z:100};
 h=93;garden.survey(q,.016);
 assert.ok(Math.abs(a.z-95.9)<1e-6);
 a.out=.5;a.bore={lon:a.lon,lat:a.lat};a.z+=5;
 h=88;garden.survey(q,.016);
 assert.equal(a.out,.5);assert.ok(Math.abs(a.z-95.9)<1e-6);
 assert.equal(garden.hit(a),a);
 open=true;garden.survey(q,.35);
 assert.equal(garden.hit(a),undefined);assert.equal(garden.top(a,88),88);
 open=false;garden.survey(q,.35);
 assert.equal(garden.hit(a),a);
 h=undefined;garden.survey(q,.35);
 assert.equal(garden.hit(a),undefined);
});
test('a missing diagonal corner prevents spawning on the edge of a cliff',()=>{
 const probe=carrots(()=>100,()=>false);
 probe.survey(origin,.01);
 const a=[...probe.roots.values()][0];
 const ground=(lon,lat)=>{const [x,y]=offset(a,{lon,lat});return x>2&&y>2?71:100};
 const c=carrots(ground,()=>false);
 c.survey(origin,.01);
 assert.equal(c.roots.has(a.key),false);
});
