import {add,unit,assistAxis,arrowSpeed,arrowDrag,arrowGravity,arrowRest} from './weapons.js';
import {clamp} from '../world.js';

// DOM coordinates are CSS pixels in the viewport. Cesium expects CSS
// pixels inside the canvas, even at non-native render resolutions.
export function cursorPixel(canvas,cursor){
 const box=canvas.getBoundingClientRect();
 if(!(box.width&&box.height&&canvas.clientWidth&&canvas.clientHeight))return;
 const u=cursor?clamp((cursor.x-box.left)/box.width,0,1):.5;
 const v=cursor?clamp((cursor.y-box.top)/box.height,0,1):.5;
 return {x:u*canvas.clientWidth,y:v*canvas.clientHeight,
   left:box.left+u*box.width,top:box.top+v*box.height};
}

// Read the last rendered frame, never an in-progress camera update.
// Only take the distance from the depth buffer: the direction always
// comes from the exact cursor, not the centre of a depth texel.
export function cursorDepth(C,scene,pixel){
 if(!pixel||!scene.pickPositionSupported||!scene.useDepthPicking)return;
 const p=new C.Cartesian2(clamp(pixel.x,.5,scene.canvas.clientWidth-.5),
   clamp(pixel.y,.5,scene.canvas.clientHeight-.5));
 const hit=scene.pickPosition(p);
 if(hit)return C.Cartesian3.distance(scene.camera.positionWC,hit);
}

export function bowTarget(C,scene,frame,pixel,depth){
 if(!pixel||!frame)return;
 const ray=scene.camera.getPickRay(new C.Cartesian2(pixel.x,pixel.y));
 if(!ray)return;
 const V=C.Cartesian3,M=C.Matrix4,inv=M.inverseTransformation(frame,new M());
 const eye=M.multiplyByPoint(inv,ray.origin,new V());
 const d=M.multiplyByPointAsVector(inv,ray.direction,new V());
 // Ignore the Errant, the held bow and foreground objects between the
 // camera and the archer. In open space converge 24 m past the archer.
 const near=-eye.x*d.x-eye.y*d.y+(1.7-eye.z)*d.z;
 const surface=Number.isFinite(depth)&&depth>near+1.6&&depth<near+370;
 const t=surface?depth:Math.max(2,near+24);
 return {point:[eye.x+d.x*t,eye.y+d.y*t,eye.z+d.z*t],surface};
}

// Elevate the launch just enough for gravity at a visible target. A
// distant background must not pull the bow steeply into the sky.
// Wind and collisions still act on the free projectile after release.
export function bowAxis(grip,target,draw,assist){
 const raw=trajectory(grip,target,draw);
 if(!assist)return raw;
 const toward=trajectory(grip,{point:assist.point,surface:true},draw);
 return assistAxis(raw,toward,assist.weight,.29);
}
function trajectory(grip,target,draw){
 const v=add(target.point,grip,-1);
 const distance=Math.hypot(...v);
 if(!target.surface||distance<.1)return unit(v);
 const speed=arrowSpeed(draw);
 let length=distance,drop=0;
 for(let i=0;i<4;i++){
   const time=(Math.expm1(arrowDrag*length)/arrowDrag-arrowRest)/speed;
   drop=.5*arrowGravity*time*time/(1+arrowDrag*length/3);
   if(drop>distance*.55)return unit(v);
   length=Math.hypot(v[0],v[1],v[2]+drop);
 }
 return unit([v[0],v[1],v[2]+drop]);
}

// Only upper-body controls are relative to the current heading. Keep
// locomotion, camera and the character's root out of this solve.
export function bowPose(tool,bearing,axis){
 const yaw=Math.atan2(axis[0],axis[1])-bearing;
 const offset=clamp(Math.atan2(Math.sin(yaw),Math.cos(yaw)),-1.15,1.15);
 const pitch=clamp(Math.atan2(axis[2],Math.hypot(axis[0],axis[1])),-1.13,1.13);
 // The globe's glTF frame has the opposite lateral axis to the inspector.
 tool.x=-offset/.65;tool.y=pitch/.85;
 tool.pitch=pitch;tool.yaw=bearing+offset;
}
