import {streetFrame} from './footing.js';
import {add,mul,cross} from './geometry.js';
import {species} from '../fauna/species.js';
const {sin,cos,hypot,min,abs,atan2}=Math;

export const onStreet=s=>!['fish','fin','angler','bird','whale'].includes(s.body)||s.id==='walrus';
const nearBridge=['spider-crab','walrus','sea-snake','pink-slug','adelie','green-turtle','blue-dragon'];
function spawn(a,map){
 const index=nearBridge.indexOf(a.kind);
 if(index>=0){
   const h=Math.atan(.19),side=[-8,7,-5,11,6,-9,10][index],d=[20,45,64,88,-30,-61,-91][index];
   return {x:5092+cos(h)*side+sin(h)*d,z:sin(h)*side-cos(h)*d,y:1150,h};
 }
 const lane=map.lanes[(a.index*7)%map.lanes.length];
 for(let n=0;n<64;n++){
   const p=lane.sample((a.variation+n*.073)%1*lane.length),y=map.sample(p.x,p.z,p.y).height;
   if(abs(y-p.y)<2)return {x:p.x,z:p.z,y,h:Math.PI-p.yaw};
 }
 return {x:5092,z:0,y:1150,h:0};
}
// Keep motion in street metres even during a breach. Both the bestiary
// and the world feed a single update per frame, independently of draw count.
export function patrol(a,map,t,dt,rider){
 const q=a.street??=spawn(a,map);
 const dx=(rider?.x??Infinity)-q.x,dz=(rider?.z??Infinity)-q.z,d=hypot(dx,dz);
 a.pursuing=d<34&&a.hp>0;
 const turn=a.pursuing?atan2(dx,-dz):q.h+.16*sin(a.phase+t*.52)*dt;
 q.h+=Math.max(-2*dt,min(2*dt,atan2(sin(turn-q.h),cos(turn-q.h))));
 const speed=(species[a.kind].body==='slug'?.39:.95)*(a.pursuing?2.2:1)*(.89+.11*sin(t+a.phase));
 const step=d<1.7||!a.hp?0:speed*dt;
 const x=q.x+sin(q.h)*step,z=q.z-cos(q.h)*step;
 const {height,ceiling}=map.sample(x,z,q.y,.74);
 if(abs(height-q.y)<1.15&&ceiling-height>3){q.x=x;q.z=z;q.y=height}
 else q.h+=Math.PI*.74;
 a.streetSpeed=step?speed:0;
}
export function footing(a,spine){
 const {x,y,z,h}=a.street,f=streetFrame(spine,x,y+.04,z);
 const yaw=h+(species[a.kind].body==='crab'?Math.PI/2:0);
 const F=add(mul(f.X,sin(yaw)),f.Z,-cos(yaw));
 return {...f,F,U:f.Y,R:cross(F,f.Y)};
}
