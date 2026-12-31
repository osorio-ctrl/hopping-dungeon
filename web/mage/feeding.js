import {surveyHeight,size} from '../moth/range.js';
import {point,offset} from '../magic/coordinates.js';
import {bite,cell} from './taproot.js';

const {sin,cos,max,min,PI}=Math;
const ease=t=>{t=max(0,min(1,t));return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
const turn=(a,b,t)=>a+Math.atan2(sin(b-a),cos(b-a))*t;

// The incisor socket uses the same pair of poses and ground warp as the mesh.
export function muzzle(a,v){
 const k=size(a),yaw=v?.spine.yaw??a.heading;
 const cur=v?.pose?.bite??[0,2,30],prev=v?.prev?.bite??cur;
 const [x,y,z]=cur.map((n,i)=>mix(prev[i],n,v?.u.tween??1));
 const dx=(x*cos(yaw)+z*sin(yaw))*k,dy=(z*cos(yaw)-x*sin(yaw))*k;
 const grade=(a.east||0)*dx+(a.north||0)*dy;
 const s=v?.survey,[ox,oy]=s?offset(s,a):[0,0];
 const ground=s?surveyHeight(s,ox+dx,oy+dy):a.z;
 return {...point(a,dx,dy),z:max(ground,a.z+y*k+mix(ground-a.z,grade,ease(y/13)))};
}

export function chew(meal,v){
 const {rabbit:a,root:r,start}=meal,t=a.time;
 const jaw=muzzle(a,v),lift=ease((t-.79)/.55);
 const angle=a.heading+.18*(meal.side>0?-1:1),tilt=1.66+.13*sin(3*t);
 // Ten bites at the jaw frequency, then draw the greens into the mouth.
 const bites=max(0,min(10,Math.floor(((t-1.42)*19+.48*sin(t*3))/(2*PI))));
 const row=-49+Math.round(49*bites/10)+Math.floor(26*ease((t-4.76)/.44));
 if(bites>0)bite(r,row);
 meal.finished=t>=5.2;
 const length=-row*cell,[x,y]=offset(start,jaw);
 Object.assign(r,point(start,lift*(x+length*sin(angle)*sin(tilt)),lift*(y+length*cos(angle)*sin(tilt))));
 r.z=mix(start.z,jaw.z+length*cos(tilt),lift)+sin(PI*lift)*4;
 r.tilt=mix(start.tilt||0,tilt,lift);r.angle=turn(start.angle,angle,lift);
 return jaw;
}

export function feedingShot(C,camera,meal,view,ground,state){
 const a=meal.rabbit,k=size(a),t=a.time;
 const jaw=chew(meal,view.pose(a));
 if(state.free||state.deck||state.scout||state.dead||state.map||state.portrait)meal.watch=false;
 if(!meal.watch)return;
 const blend=ease(t/.75)*ease((6.28-t)/.88);
 if(!blend)return;
 const V=C.Cartesian3,aspect=camera.frustum.aspectRatio||1;
 const [dx,dy]=offset(jaw,meal.start),f=.47*(1-ease((t-.65)/.95));
 const aim=point(jaw,f*dx,f*dy);
 const height=mix(jaw.z,meal.start.z,f)+k*(3.9+2*ease((t-4.5)/.85));
 const range=(max(60,(27+10*ease((t-4.3)/1.1))*k)+f*Math.hypot(dx,dy))*max(1,1/aspect);
 // Choose the clearer three-quarter view once so the camera never flips sides.
 if(!meal.side){
   function clearance(side){
     let pitch=.16;
     for(const fraction of [.15,.35,.56,.78,1]){
       const d=range*fraction,h=a.heading+side;
       const p=point(aim,sin(h)*d,cos(h)*d),z=ground(p.lon,p.lat);
       if(Number.isFinite(z))pitch=max(pitch,Math.atan2(z+4-height,d));
     }
     return pitch;
   }
   const left=clearance(-.94),right=clearance(.94);
   meal.side=left<right?-.94:.94;meal.pitch=min(.98,min(left,right));
 }
 const target=V.fromDegrees(aim.lon,aim.lat,height);
 const normal=V.multiplyByScalar(camera.directionWC,state.range,new V());
 V.add(camera.positionWC,normal,normal);
 V.lerp(normal,target,blend,target);
 const heading=turn(camera.heading,a.heading+PI+meal.side,blend);
 camera.lookAt(target,new C.HeadingPitchRange(heading,mix(camera.pitch,-meal.pitch,blend),mix(state.range,range,blend)));
}
