import {clamp} from '../world.js';
import {arrowSpeed,mountedDrag,arrowDrag,arrowGravity,arrowRest} from './weapons.js';

const {sin,cos,abs,hypot,atan2,exp,min,max}=Math;
const wrap=x=>atan2(sin(x),cos(x));

// A soft central zone filters the breathing and footfall motion of the
// animated heart. Integrate angular velocity in radians, including at north.
function steer(r,key,goal,dt,frequency,rate,accel,zone){
 const velocity=key+'Rate';
 let v=r[velocity]||0,angle=r[key];
 for(let left=min(.1,dt);left>1e-8;left-=1/120){
   const h=min(1/120,left),e=wrap(goal-angle);
   const error=e*e*e/(e*e+zone*zone);
   const stop=Math.sqrt(1.5*accel*abs(error));
   const wanted=clamp(error*frequency*.5,-min(stop,rate),min(stop,rate));
   v+=clamp((wanted-v)*(1-exp(-2*frequency*h)),-accel*h,accel*h);
   angle+=v*h;
 }
 r[key]=angle;r[velocity]=v;
}

// Body faces the current target. The camera follows more slowly,
// with a smaller vertical bandwidth and no roll or distance feedback.
export function trackView(r,yaw,pitch,dt){
 steer(r,'yaw',yaw,dt,13,1.56,6.5,.028);
 steer(r,'pitch',pitch,dt,9,.62,3,.042);
}
// The player can inspect any direction without changing the combat bearing.
export function orbitFocus(r,dx,dy){
 if(!dx&&!dy)return;
 r.manualYaw=(r.manualYaw??r.yaw)+dx;
 r.manualPitch=clamp((r.manualPitch??r.pitch)+dy,-1.2,1.14);
 r.hold=1.65;
}
export function manualView(r,dt){
 if(!(r.hold>0))return false;
 steer(r,'yaw',r.manualYaw,dt,32,5,40,.003);
 steer(r,'pitch',r.manualPitch,dt,26,3,24,.003);
 r.hold-=dt;
 if(r.hold<=0){
   delete r.manualYaw;delete r.manualPitch;
   r.yawRate=r.pitchRate=0;
 }
 return true;
}
export function followTarget(tool,state,row,dt){
 const r=tool.tracking;
 const [x,y,z]=row.point,d=hypot(x,y);
 // Avoid spinning the camera when a flying animal passes directly overhead.
 const yaw=d<.24?r.facing:atan2(x,y);
 steer(r,'facing',yaw,dt,20,4.3,20,.006);
 tool.aimBearing=r.facing;
 const eye=state.deck?2.06:1.86-.59*(state.body?.immersionBlend||0);
 r.distance=d;
 r.height=z-eye;
 if(manualView(r,dt))return;
 // Don't chase azimuth through the singularity at an overhead crossing.
 r.overhead=d<(r.overhead?2.5:1.45);
 const near=clamp((16-d)/12,0,1);
 const high=near*near*(3-2*near);
 r.highTime=state.follow?.obstructed?1.25:max(0,(r.highTime||0)-dt);
 const lift=.55*min(1,r.highTime*2);
 const pitch=clamp(atan2(eye-z,max(4,d))+.16+max(.76*high,lift),-.73,
   state.follow?.lowRoof ? .28 : 1.06);
 trackView(r,r.overhead?r.yaw:yaw,pitch,dt);
}

// Predict the intercept from the actual hand, with the same drag, speed and
// gravity as the projectile. The arrow remains ballistic after release.
export function intercept(grip,point,velocity,draw,air=false){
 if(!velocity)return point;
 const speed=arrowSpeed(draw,air),drag=air?mountedDrag:arrowDrag;
 let time=0,drop=0;
 for(let i=0;i<5;i++){
   const length=hypot(point[0]-grip[0]+velocity[0]*time,point[1]-grip[1]+velocity[1]*time,
     point[2]-grip[2]+velocity[2]*time+drop);
   time=clamp((Math.expm1(drag*length)/drag-arrowRest)/speed,0,1.65);
   drop=.5*arrowGravity*time*time/(1+drag*length/3);
 }
 return point.map((v,i)=>v+velocity[i]*time);
}
