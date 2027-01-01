import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {coverThreshold,coverShader} from '../web/mage/cover.js';
import {placeWindow,apertureSource} from '../web/mage/visibility.js';
const C=createRequire(import.meta.url)('cesium');
test('only actual body coverage opens the aperture, with hysteresis',()=>{
 assert.equal(coverThreshold(0,31),false);
 assert.equal(coverThreshold(2,31),false);
 assert.equal(coverThreshold(6,31),false);
 assert.equal(coverThreshold(9,31),false);
 assert.equal(coverThreshold(5,31,true),false);
 assert.equal(coverThreshold(2,31,true),false);
 assert.equal(coverThreshold(24,35),false);
 assert.equal(coverThreshold(25,35),true);
 assert.equal(coverThreshold(24,35,true),true);
 assert.equal(coverThreshold(23,35,true),false);
 assert.match(coverShader,/czm_windowToEyeCoordinates\(czm_viewport.xy\+screen\/size\*czm_viewport.zw,d\)/);
 assert.match(coverShader,/subjectBody.xy\+uv\*subjectBody.zw/);
 assert.match(coverShader,/dot\(groundPlane,vec4\(p,1.\)\)<=.12/);
 assert.match(apertureSource,/dot\(hdGroundPlane,vec4\(eye,1.\)\)<=.12/);
});
test('moving deck projects a tight body probe inside the broad aperture and uses the rotated floor',()=>{
 for(const [w,h] of [[360,780],[1280,720]]){
   const scene={drawingBufferWidth:w,drawingBufferHeight:h,mapProjection:new C.GeographicProjection(),mode:C.SceneMode.SCENE3D,
     canvas:{clientWidth:w,clientHeight:h},frameState:{mode:C.SceneMode.SCENE3D},mageOcclusionBody:new C.Cartesian4(),mageOcclusionPlane:new C.Cartesian4()};
   const camera=scene.camera=new C.Camera(scene);
   const V=C.Cartesian3,M=C.Matrix4,focus=V.fromDegrees(10,20,120),frame=C.Transforms.eastNorthUpToFixedFrame(focus);
   camera.lookAtTransform(frame,new C.HeadingPitchRange(.3,-.48,10));
   const u={mageWindow:new C.Cartesian4(),mageFloor:new C.Cartesian2()};
   const state={deck:{focus,frame,arm:10,cameraHeight:2+10*Math.sin(.48)}};
   placeWindow(C,scene,u,state,NaN,true);
   const cut=u.mageWindow,b=scene.mageOcclusionBody,p=scene.mageOcclusionPlane;
   assert.ok(Math.abs(b.x-w*.5)<.01&&Math.abs(b.y-h*.5)<.01);
   assert.ok(b.z<cut.z&&b.w<cut.z&&b.z>0&&b.w>0);
   assert.ok(cut.w<10&&cut.w>9.8);
   const feet=M.multiplyByPoint(frame,new V(0,0,-2),new V()),eye=M.multiplyByPoint(camera.viewMatrix,feet,new V());
   assert.ok(Math.abs(p.x*eye.x+p.y*eye.y+p.z*eye.z+p.w)<.001);
   for(const mode of ['map','free','scout','dead']){
     placeWindow(C,scene,u,{...state,[mode]:true},NaN,true);
     assert.equal(b.z,0,mode);
   }
   scene.foregroundFade=false;
   placeWindow(C,scene,u,state,NaN,true);
   assert.equal(b.z,0);
   placeWindow(C,scene,u,state,NaN,false);
   assert.equal(b.z,0);assert.equal(cut.z,0);
 }
});
test('Cesium expands the actual built-in shader dependencies for both depth shaders',()=>{
 for(const [source,required] of [[coverShader,/vec4 czm_screenToEyeCoordinates\(vec2/],[apertureSource+'void main(){if(hdForeground(vec4(1.)))discard;out_FragColor=vec4(1.);}',/uniform mat4 czm_inverseProjection;/]]){
   const assembled=new C.ShaderSource({sources:[source],defines:['LOG_DEPTH_READ_ONLY']}).createCombinedFragmentShader({webgl2:true});
   assert.match(assembled,required);
 }
});
