// Eye centres in the frame of the thirteenth 200 m link. Both eyes share
// the socket's rigid frame, but converge independently on a nearby target.
import {spacing} from './motion.js';
import {surface} from './body.js';

const station=2600,index=station/spacing*16;
const eyeZ=surface(station,95)+73;

// Inverse of the globe shader's pitch/heading basis in local east/north/up.
export function toWhaleFrame({x,y,z},course){
 const back=-x*course.x-y*course.y;
 return [back*course.w-z*course.z,back*course.z+z*course.w,y*course.x-x*course.y];
}

export function gazeAt(spine,target,out=new Float32Array(4),dt=Infinity){
 const x=target[0]-spine[index+12],y=target[1]-spine[index+13],z=target[2]-spine[index+14];
 const project=k=>x*spine[index+k]+y*spine[index+k+1]+z*spine[index+k+2];
 const along=project(0),up=project(4)-95,side=project(8);
 const blend=1-Math.exp(-Math.max(0,dt)*9);
 for(let i=0;i<4;i+=2){
   const normal=side-(i-1)*eyeZ;
   // Angular, not distance-based. Clamp to the ellipse inside each eyelid.
   const length=Math.max(1,Math.hypot(along,up,.64*normal));
   out[i]+=(along/length*78-out[i])*blend;
   out[i+1]+=(up/length*35-out[i+1])*blend;
 }
 return out;
}

export const moveIris=`
 if(layer==12){
   vec2 shift=center.z<0.?gaze.xy:gaze.zw;
   p.xy+=shift;
   // Follow the rise and curvature of the cheek under the moving iris.
   p.z+=sign(center.z)*(.11*shift.x-.12*shift.y-.0006*shift.y*shift.y);
 }
`;
