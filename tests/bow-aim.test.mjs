import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import Camera from '@cesium/engine/Source/Scene/Camera.js';
import Cartesian2 from '@cesium/engine/Source/Core/Cartesian2.js';
import Cartesian3 from '@cesium/engine/Source/Core/Cartesian3.js';
import Matrix4 from '@cesium/engine/Source/Core/Matrix4.js';
import Transforms from '@cesium/engine/Source/Core/Transforms.js';
import {bowPose,bowTarget,bowAxis,cursorDepth,cursorPixel,bowView,edgePan,bowReachable} from '../web/mage/bow-aim.js';
import {add,arrowRest,fly,shot,unit,heldBow,forward} from '../web/mage/weapons.js';
import {pose} from '../web/mage/procedural.js';
import {decode} from '../web/mage/skin.js';
import {errantGlb} from '../web/mage/errant.js';
import {movementBearing} from '../web/mage/controls.js';

const C={Cartesian2,Cartesian3,Matrix4};
const vec=v=>Cartesian3.fromArray(v);
const box={left:93,top:52,width:800,height:450};
const canvas={clientWidth:1200,clientHeight:675,width:2400,height:1350,getBoundingClientRect:()=>box};
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
function view(range=6,yaw=0,pitch=0,z=500){
 const frame=Transforms.eastNorthUpToFixedFrame(Cartesian3.fromDegrees(23,25,z));
 const world=p=>Matrix4.multiplyByPoint(frame,vec(p),new Cartesian3());
 const vector=p=>Matrix4.multiplyByPointAsVector(frame,vec(p),new Cartesian3());
 const s=Math.sin(yaw),c=Math.cos(yaw),a=Math.cos(pitch),b=Math.sin(pitch);
 const forward=[s*a,c*a,b],right=[c,-s,0],up=[-s*b,-c*b,a];
 const eye=add(add([0,0,2],right,1.14),forward,-range);
 const frustum={fov:1,fovy:.82,near:.1,aspectRatio:canvas.clientWidth/canvas.clientHeight};
 const camera={_scene:{canvas},positionWC:world(eye),directionWC:vector(forward),upWC:vector(up),
   rightWC:vector(right),frustum,getPickRay:Camera.prototype.getPickRay};
 const scene={camera,canvas,pickPositionSupported:true,useDepthPicking:true};
 function project(p){
   const v=add(p,eye,-1),scale=dot(v,forward)*Math.tan(frustum.fovy/2);
   return [box.left+box.width*.5*(1+dot(v,right)/(scale*frustum.aspectRatio)),
     box.top+box.height*.5*(1-dot(v,up)/scale)];
 }
 return {frame,scene,project,eye};
}
test('The bow ray reprojects onto the exact CSS cursor with zoom, orbit, tilt and a scaled canvas',()=>{
 for(const range of [2.1,6.45,28,100])for(const yaw of [0,1.3,3.8])for(const pitch of [-.43,.23]){
   const {scene,frame,project}=view(range,yaw,pitch,-42);
   for(const [x,y] of [[93,52],[184,477],[493,277],[881,88]]){
     const pixel=cursorPixel(canvas,{x,y});
     assert.deepEqual([pixel.left,pixel.top],[x,y]);
     const target=bowTarget(C,scene,frame,pixel);
     const grip=[-.32,.94,2.18],axis=bowAxis(grip,target,1);
     const p=add(grip,axis,Math.hypot(...add(target.point,grip,-1)));
     const [u,v]=project(p);
     assert.ok(Math.hypot(x-u,y-v)<.001);
   }
 }
});

test('Changing the pointer only aims the bow, never the player bearing, movement or camera',()=>{
 const {scene,frame}=view(),tool={id:'bow',focused:true,aim:1,down:true,aimBearing:0};
 const state={tool,heading:1.7,bearing:0,travel:0,body:{}};
 const before=Cartesian3.clone(scene.camera.directionWC);
 for(const x of [107,880,490]){
   const target=bowTarget(C,scene,frame,cursorPixel(canvas,{x,y:277}),undefined,state.bearing);
   const axis=bowAxis([-.32,.94,2.18],target,1);
   bowPose(tool,state.bearing,axis);
   assert.ok(Math.abs(tool.yaw-Math.atan2(axis[0],axis[1]))<1e-6);
   assert.equal(movementBearing(state,0,1),0);
   assert.deepEqual([state.heading,state.bearing,state.travel,tool.aimBearing],[1.7,0,0,0]);
   assert.deepEqual(scene.camera.directionWC,before);
 }
});

test('Release uses the depth under the last pixel and clears the sight line at the clicked object',()=>{
 const grip=[-.32,.94,2.18];
 for(const draw of [.24,1])for(const d of [10,18,30,45])for(const [x,y] of [[215,214],[493,277],[791,357]]){
   const {scene,frame,project}=view();
   const pixel=cursorPixel(canvas,{x,y});
   scene.pickPosition=p=>{
     assert.equal(p.x,pixel.x);assert.equal(p.y,pixel.y);
     const ray=scene.camera.getPickRay(p);
     return Cartesian3.add(ray.origin,Cartesian3.multiplyByScalar(ray.direction,d,new Cartesian3()),new Cartesian3());
   };
   const target=bowTarget(C,scene,frame,pixel,cursorDepth(C,scene,pixel),0);
   assert.equal(target.surface,true);
   const dir=bowAxis(grip,target,draw);
   const a=shot(add(grip,dir,arrowRest),dir,draw);
   const normal=unit(add(target.point,grip,-1));
   let miss=Infinity;
   const contact=(p,prev)=>{
     const dx=dot(add(target.point,prev,-1),normal),span=add(p,prev,-1);
     const f=dx/dot(span,normal);
     if(f<0||f>1)return false;
     const [u,v]=project(add(prev,span,f));
     miss=Math.hypot(u-x,v-y);
     return true;
   };
   for(let i=0;i<60&&!a.stuck;i++)fly(a,1/30,[0,0,0],contact);
   assert.ok(miss<1,'missed by '+miss+' CSS pixels at '+d+' m, draw '+draw);
 }
});
test('Picking the Errant or a foreground occluder cannot reverse the arrow',()=>{
 const {frame,scene}=view(),pixel=cursorPixel(canvas);
 for(const depth of [1,6,7,Infinity,undefined]){
   const target=bowTarget(C,scene,frame,pixel,depth);
   assert.ok(!target.surface&&target.point[1]>20);
 }
});

test('In the globe frame both hands follow the launch axis on land and in water',()=>{
 const bytes=errantGlb(readFileSync(new URL('../web/mage/maga.glb',import.meta.url)));
 const bearing=1.8;
 for(const action of ['Idle','Swim']){
   const step=pose(C,{getNode:()=>({})},decode(bytes));
   const body={action,swimming:action==='Swim',speed:0,depth:4,lift:0};
   const tool={id:'bow',pull:1,aim:1,down:true};
   const state={tool,lon:0,lat:0,range:8};
   for(const yaw of [-1.33,-.7,0,.7,1.33])for(const pitch of [-1.02,-.55,0,.4,1.02]){
     const axis=forward(bearing+yaw,pitch);
     bowPose(tool,bearing,axis);
     let joints;
     for(let i=0;i<16;i++)joints=step(action,0,1/60,state,Math.PI/2-bearing,0,()=>0,{},null,body).joints;
     const bow=heldBow(joints,bearing,0);
     assert.ok(dot(bow.dir,axis)>.9999);
   }
 }
});

test('Facing the camera: all four screen corners launch towards the viewer, even with a rear enemy',()=>{
 for(const bearing of [0,1.4,Math.PI,-2.1])for(const z of [-29,450])for(const range of [3,10,31]){
   const {scene,frame,project}=view(range,bearing+Math.PI,-.18,z);
   const grip=add([0,0,2.1],forward(bearing),.74);
   for(const x of [100,886])for(const y of [60,494]){
     const target=bowTarget(C,scene,frame,cursorPixel(canvas,{x,y}),85,bearing);
     const axis=bowAxis(grip,target,1,{point:add(grip,forward(bearing),-7),weight:1});
     const tool={};
     bowPose(tool,bearing,axis);
     const a=shot(add(grip,axis,arrowRest),axis,1);
     const [sx,sy]=project(a.p);
     fly(a,1/60,[0,0,0],()=>false);
     const [ex,ey]=project(a.p);
     assert.ok((ex-sx)*(x-493)>0&&(ey-sy)*(y-277)>0,JSON.stringify({bearing,range,x,y,axis,sx,sy,ex,ey}));
     assert.ok(dot(axis,forward(bearing))>.5);
     assert.ok(dot(axis,forward(tool.yaw,tool.pitch))>.999999);
   }
 }
});
test('Full camera orbit stays continuous, including the face-on seam and underwater',()=>{
 for(const pitch of [-.44,0,.45])for(const x of [100,493,882]){
   let prior;
   for(let i=0;i<=360;i++){
     const bearing=2.2,{scene,frame}=view(6,bearing+i*Math.PI/180,pitch,-5);
     const pixel=cursorPixel(canvas,{x,y:95});
     const axis=bowAxis([.5,-.4,2],bowTarget(C,scene,frame,pixel,undefined,bearing),1);
     assert.ok(dot(axis,forward(bearing))>.24);
     if(prior)assert.ok(dot(prior,axis)>.995,'direction jumped at '+i);
     prior=axis;
   }
 }
 assert.ok(!bowReachable([0,-5,0],0));
 assert.ok(bowReachable([0,5,1],0));
});
test('focus ignores the archer in the depth buffer but still sees cover beyond the bow',()=>{
 const {scene,frame}=view(14);
 const inv=Matrix4.inverseTransformation(frame,new Matrix4());
 const hit=y=>Matrix4.multiplyByPoint(frame,vec([.33,y,2.15]),new Cartesian3());
 const pixel={x:600,y:340};
 scene.pickPosition=()=>hit(.15);
 assert.ok(cursorDepth(C,scene,pixel)>13);
 assert.equal(cursorDepth(C,scene,pixel,inv),undefined);
 scene.pickPosition=()=>hit(3);
 assert.ok(cursorDepth(C,scene,pixel,inv)>16);
});
test('focused sword strafes and backs away relative to the target, including in water',()=>{
 for(const swimming of [true,false]){
   const tool={id:'sword',focused:true,aimBearing:1.32};
   const state={body:{swimming},tool,heading:-.85};
   assert.equal(movementBearing(state,1,0),1.32+Math.PI/2);
   assert.equal(movementBearing(state,0,-1),1.32+Math.PI);
   assert.equal(tool.aimBearing,1.32);
   tool.focused=false;
   assert.equal(movementBearing(state,0,1),-.85);
 }
});
test('edge steering changes elevation without changing locked yaw',()=>{
 const tool={id:'bow',down:true,cursor:{x:9999,y:300}};
 assert.equal(edgePan(canvas,tool,.016),undefined);
 tool.focused=true;
 assert.ok(edgePan(canvas,tool,.016)[0]<0);
 tool.cursor.x=-20;
 assert.ok(edgePan(canvas,tool,.016)[0]>0);
 tool.tracking={yaw:1.5,pitch:.2};
 assert.equal(edgePan(canvas,tool,.016),undefined);
 tool.cursor.y=-1;
 assert.ok(edgePan(canvas,tool,.016)[1]<0);
 tool.cursor.y=9999;
 assert.ok(edgePan(canvas,tool,.016)[1]>0);
 assert.equal(Math.abs(edgePan(canvas,tool,.016)[0]),0);
 assert.deepEqual(bowView(tool,0,0),{yaw:1.5,pitch:.2});
 tool.focused=false;
 assert.deepEqual(bowView(tool,-1.1,.33),{yaw:-1.1,pitch:.33});
});

import {cameraBearing} from '../web/mage/bow-aim.js';
test('moth rider turns toward the camera for centre shots, including when looking behind the mount',()=>{
 for(const yaw of [-2.9,-1.5,0,1.6,3.05]){
   const {scene,frame}=view(190,yaw,.2);
   const bearing=cameraBearing(C,scene,frame,0);
   assert.ok(Math.abs(Math.atan2(Math.sin(bearing-yaw),Math.cos(bearing-yaw)))<1e-7);
   const target=bowTarget(C,scene,frame,cursorPixel(canvas),190,bearing,true,80);
   assert.equal(target.surface,false);
   const axis=bowAxis([0,0,1.7],target,1);
   assert.ok(Math.abs(Math.atan2(Math.sin(Math.atan2(axis[0],axis[1])-yaw),Math.cos(Math.atan2(axis[0],axis[1])-yaw)))<.02);
 }
});
