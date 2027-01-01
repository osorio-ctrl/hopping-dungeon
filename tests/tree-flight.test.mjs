import test from 'node:test';
import assert from 'node:assert/strict';
import {markTrees,sightLine,blocksSight} from '../web/flora/sight.js';
import {treeAperture,apertureHeader,placeWindow} from '../web/mage/visibility.js';
import {rideMoth} from '../web/moth/travel.js';
import {mountPitch} from '../web/mage/giyerno.js';
import {createRequire} from 'node:module';
const C=createRequire(import.meta.url)('cesium');

const ray=sightLine({x:0,y:-10,z:2},{x:0,y:0,z:2});
const boxes=[[0,0,.4,.08,.08,.8,0],[0,0,.8,.7,.6,.3,1]];

test('only intersected trees are marked, including overlapping trees, then restored',()=>{
 const roots=new Float32Array([-5,-2,3,-13].flatMap(y=>[0,y,0,4,0,.9,0,0]).concat([.3,-4,0,4,0,.9,0,0]));
 const original=roots.slice();
 assert.ok(markTrees(ray,boxes,roots,5));
 assert.deepEqual([5,13,21,29,37].map(k=>roots[k]<0),[true,true,false,false,false]);
 assert.equal(markTrees(ray,boxes,roots,5),false);
 assert.ok(markTrees(null,boxes,roots,5));
 assert.deepEqual(roots,original);
});
test('surviving voxel geometry, dry branches and rotated asymmetric crowns',()=>{
 const branch=[[.3,0,.5,.1,.1,.1,1]];
 assert.ok(blocksSight(ray,branch,-1.2,-4,0,4,0));
 assert.equal(blocksSight(ray,branch,-1.2,-4,0,4,Math.PI/2),false);
 assert.equal(blocksSight(ray,branch,-1.2,-4,0,4,0,true),false);
 assert.equal(blocksSight(ray,[],0,-5,0,4,0),false);
 assert.equal(sightLine({x:0,y:0,z:0},{x:0,y:0,z:0}),null);
});
test('deck uses X/Z as ground, leaves off-path roots intact and clears tags when orbiting',()=>{
 const roots=new Float32Array([0,0,-3,4,0,-1, 0,0,2,4,0,-1]);
 assert.ok(markTrees(ray,boxes,roots,2,true));
 assert.equal(roots[5],-1.25);
 assert.equal(roots[11],-1);
 assert.ok(markTrees(sightLine({x:10,y:0,z:2},{x:0,y:0,z:2}),boxes,roots,2,true));
 assert.equal(roots[5],-1);
});
test('all tree layers use the same pixel mask and ordinary materials cannot open a hole',()=>{
 assert.doesNotMatch(treeAperture,/gl_FragCoord\.[wz]|hdCover/);
 assert.match(treeAperture,/treeCut<\.5/);
 assert.match(apertureHeader,/hdForeground\(vec4 focus\)\{return false;/);
 const scene={foregroundFade:false,treeFade:true,drawingBufferWidth:355,drawingBufferHeight:626,
   camera:{viewMatrix:C.Matrix4.IDENTITY,frustum:{projectionMatrix:C.Matrix4.IDENTITY}},
   mageOcclusionBody:new C.Cartesian4(0,0,5,6),mageOcclusionPlane:new C.Cartesian4()};
 const state={deck:{focus:new C.Cartesian3(0,0,-12),arm:12,cameraHeight:4}};
 const u={mageWindow:new C.Cartesian4(),mageFloor:new C.Cartesian2()};
 placeWindow(C,scene,u,state,NaN,true);
 assert.equal(scene.treeTarget,state.deck.focus);
 assert.equal(scene.mageOcclusionBody.z,0);
 placeWindow(C,scene,u,state,NaN,false);
 assert.equal(scene.treeTarget,null);
});
test('a missing tile beneath a moth beside a loaded cliff cannot poison its altitude',()=>{
 const pilot={lon:1,lat:1,altitude:68,air:1,speed:112,heading:0,floor:21};
 rideMoth(pilot,1/90,{x:0,y:0},1,(_,lat)=>lat===1?undefined:800);
 assert.equal(pilot.altitude,68);
 assert.equal(pilot.floor,21);
 assert.ok(Number.isFinite(pilot.air+pilot.vertical));
 rideMoth(pilot,1/30,{x:0,y:0},1,()=>0);
 assert.ok(pilot.lat>1&&Number.isFinite(pilot.altitude));
});
test('camera clears an intervening ridge even with both endpoints in free air, and releases smoothly',()=>{
 const a={lon:0,lat:0,viewDt:1/30};
 const ground=(_,lat)=>lat>.001&&lat<.002?385:100;
 const pitch=mountPitch(a,130,Math.PI,530,-.3,ground);
 assert.ok(130+111*Math.tan(-pitch)>385);
 const release=mountPitch(a,130,Math.PI,530,-.3,()=>100);
 assert.ok(release>pitch&&release<-.3);
 for(let i=0;i<100;i++)mountPitch(a,130,Math.PI,530,-.3,()=>100);
 assert.ok(a.boomLift<.0001);
});
