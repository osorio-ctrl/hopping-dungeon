import {add,unit,forward,assistAxis,arrowSpeed,mountedRange,mountedDrag,arrowDrag,arrowGravity,arrowRest} from './weapons.js';
import {clamp} from '../world.js';
import {intercept} from './bow-tracking.js';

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
export function cursorDepth(C,scene,pixel,playerInverse){
 if(!pixel||!scene.pickPositionSupported||!scene.useDepthPicking)return;
 const p=new C.Cartesian2(clamp(pixel.x,.5,scene.canvas.clientWidth-.5),
   clamp(pixel.y,.5,scene.canvas.clientHeight-.5));
 const hit=scene.pickPosition(p);
 if(!hit)return;
 // A close target can project onto the Errant's own head or bow. These
 // foreground pixels must not break the lock as the shoulder settles.
 if(playerInverse){
   const v=C.Matrix4.multiplyByPoint(playerInverse,hit,new C.Cartesian3());
   if(Math.hypot(v.x,v.y)<1.05&&v.z>0&&v.z<3.65)return;
 }
 return C.Cartesian3.distance(scene.camera.positionWC,hit);
}

const maxYaw=1.33,maxPitch=1.02;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const elevation=([x,y,z])=>Math.atan2(z,Math.hypot(x,y));
const atanYaw=([x,y])=>Math.atan2(x,y);
const yawFrom=(axis,bearing)=>wrap(atanYaw(axis)-bearing);
export function bowReachable(vector,bearing){
 return Math.abs(yawFrom(vector,bearing))<=maxYaw&&Math.abs(elevation(vector))<=maxPitch;
}
function constrain(axis,bearing,limit=maxYaw){
 if(!Number.isFinite(bearing))return axis;
 const yaw=clamp(yawFrom(axis,bearing),-limit,limit);
 return forward(bearing+yaw,clamp(elevation(axis),-maxPitch,maxPitch));
}

// Control owns the camera independently of the weapon and the draw.
export function bowView(tool,heading,tilt){
 const view=tool?.focused&&tool.tracking;
 return view?{yaw:view.yaw,pitch:view.pitch}:{yaw:heading,pitch:tilt};
}

// The pointer can turn the free focus view without a drag. The edge
// speed ramps up over the last 7% and is independent of frame rate.
export function edgePan(canvas,tool,dt){
 if(!tool.focused||!tool.cursor||tool.orbiting||tool.touchCursor)return;
 const pixel=cursorPixel(canvas,tool.cursor);
 if(!pixel)return;
 const rate=u=>{
   const t=clamp((Math.abs(u-.5)-.43)/.07,0,1);
   return Math.sign(u-.5)*t*t*(3-2*t);
 };
 const x=tool.tracking?0:rate(pixel.x/canvas.clientWidth),y=rate(pixel.y/canvas.clientHeight);
 if(x||y)return [-x*222*Math.min(.06,dt),y*280*Math.min(.06,dt)];
}

// The ridden archer turns in the same local (possibly banked) frame
// as the actual camera ray, rather than following the mount's heading.
export function cameraBearing(C,scene,frame,fallback){
 const M=C.Matrix4,V=C.Cartesian3;
 const v=M.multiplyByPointAsVector(M.inverseTransformation(frame,new M()),scene.camera.directionWC,new V());
 return Math.hypot(v.x,v.y)>1e-6?Math.atan2(v.x,v.y):fallback;
}

export function bowTarget(C,scene,frame,pixel,depth,bearing,air=false,minimumSurface=1.6){
 if(!pixel||!frame)return;
 const ray=scene.camera.getPickRay(new C.Cartesian2(pixel.x,pixel.y));
 if(!ray)return;
 const V=C.Cartesian3,M=C.Matrix4,inv=M.inverseTransformation(frame,new M());
 const eye=M.multiplyByPoint(inv,ray.origin,new V());
 const d=M.multiplyByPointAsVector(inv,ray.direction,new V());
 // Ignore the Errant, the held bow and foreground objects between the
 // camera and the archer. In open space converge 24 m past the archer.
 const near=-eye.x*d.x-eye.y*d.y+(1.7-eye.z)*d.z;
 const surface=Number.isFinite(depth)&&depth>near+minimumSurface&&depth<near+(air?mountedRange:370);
 const t=surface?depth:Math.max(2,near+(air?400:24));
 const target={point:[eye.x+d.x*t,eye.y+d.y*t,eye.z+d.z*t],surface,bearing,air};
 if(!Number.isFinite(bearing))return target;
 // From behind, converge on the actual picked pixel. As the camera orbits
 // to the face, project screen motion onto a plane in front of the chest.
 // The right-hand screen axis reverses relative to the character at 180°.
 const camera=scene.camera;
 const view=M.multiplyByPointAsVector(inv,camera.directionWC,new V());
 const delta=Math.atan2(view.x,view.y)-bearing;
 const c=Math.cos(delta);
 if(c<.8){
   const denom=Math.max(.01,V.dot(ray.direction,camera.directionWC));
   const right=V.dot(ray.direction,camera.rightWC)/denom;
   const up=V.dot(ray.direction,camera.upWC)/denom;
   const yaw=Math.atan2(.92*Math.sin(delta)+c*right,1);
   const pitch=Math.atan2(up,Math.hypot(1,right))+c*Math.atan2(view.z,Math.hypot(view.x,view.y));
   const k=clamp((.8-c)/.49,0,1);
   target.facing=forward(bearing+yaw,pitch);
   target.blend=k*k*(3-2*k);
 }
 return target;
}

// Elevate the launch just enough for gravity at a visible target. A
// distant background must not pull the bow steeply into the sky.
// Wind and collisions still act on the free projectile after release.
export function bowAxis(grip,target,draw,assist){
 const {bearing,facing,blend}=target;
 // A close surface may require more parallax correction than open sky.
 let raw=blend===1?facing:constrain(trajectory(grip,target,draw),bearing,target.surface?maxYaw:1.05);
 if(blend>0&&blend<1)raw=unit(add(raw,add(facing,raw,-1),blend));
 if(assist){
   if(assist.locked){
     const point=intercept(grip,assist.point,assist.velocity,draw,target.air);
     const axis=constrain(trajectory(grip,{point,surface:true,air:target.air},draw),bearing);
     // Only the locked solution can leave the small cursor-assist cone.
     // Preserve the forward limit while the hips are still turning.
     const yaw=atanYaw(raw)+wrap(atanYaw(axis)-atanYaw(raw))*assist.weight;
     return constrain(forward(yaw,elevation(raw)+(elevation(axis)-elevation(raw))*assist.weight),bearing);
   }
   const toward=trajectory(grip,{point:assist.point,surface:true,air:target.air},draw);
   if(!Number.isFinite(bearing)||bowReachable(toward,bearing))raw=assistAxis(raw,toward,assist.weight,.29);
 }
 return constrain(raw,bearing);
}
function trajectory(grip,target,draw){
 const v=add(target.point,grip,-1);
 const distance=Math.hypot(...v);
 if(!target.surface||distance<.1)return unit(v);
 const speed=arrowSpeed(draw,target.air),drag=target.air?mountedDrag:arrowDrag;
 let length=distance,drop=0;
 for(let i=0;i<4;i++){
   const time=(Math.expm1(drag*length)/drag-arrowRest)/speed;
   drop=.5*arrowGravity*time*time/(1+drag*length/3);
   if(drop>distance*.55)return unit(v);
   length=Math.hypot(v[0],v[1],v[2]+drop);
 }
 return unit([v[0],v[1],v[2]+drop]);
}

// Only upper-body controls are relative to the current heading. Keep
// locomotion, camera and the character's root out of this solve.
export function bowPose(tool,bearing,axis){
 const offset=clamp(yawFrom(axis,bearing),-maxYaw,maxYaw);
 const pitch=clamp(elevation(axis),-maxPitch,maxPitch);
 // The globe's glTF frame has the opposite lateral axis to the inspector.
 tool.x=-offset/.65;tool.y=pitch/.85;
 tool.pitch=pitch;tool.yaw=bearing+offset;
}
