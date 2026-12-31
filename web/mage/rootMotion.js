import {offset,point} from '../magic/coordinates.js';
import {clamp} from '../world.js';
import {socket,surface} from './taproot.js';
const {sin,cos,min,max,hypot,atan2,exp,abs}=Math;
const radius=[2.7,3.14,3,2.6,2.2,1.95,1.65,1.32,.98,.64,.23];
const depth=6.4;
export function rootMotion(ground,field,fx,flora){
 // Soil yields only to work done by moving the loaded end of the rope.
 // Keep the unexposed part centred in the bore while the crown levers out.
 function pull(a,q,force,dt,last=a.lastPull){
   a.lastPull={lon:q.lon,lat:q.lat};
   if(!last||force<=.015||dt<=0)return;
   const [x,y]=offset(a,q),d=hypot(x,y);
   if(d<.2)return;
   const u=x/d,v=y/d;
   if(a.out===1){
     const f=force*dt*17;
     a.vx+=f*u;a.vy+=f*v;
     a.yawRate+=f*(u*cos(a.angle)-v*sin(a.angle))*.093;
     a.sleep=false;return;
   }
   const [dx,dy]=offset(last,q),travel=clamp(dx*u+dy*v,0,dt*14);
   if(travel<.00001)return;
   const goal=atan2(x,y);
   if(!a.out){a.bore={lon:a.lon,lat:a.lat};a.roll=goal-a.angle;a.angle=goal}
   a.angle+=atan2(sin(goal-a.angle),cos(goal-a.angle))*min(1,travel*.22);
   const soil=.93-.38*a.out+.06*sin(a.out*24);
   const work=travel*max(0,force-.09)*1.14/soil;
   if(!work)return;
   const exposed=min(20,2.9+17.1*a.out+work);
   a.out=exposed>=20?1:(exposed-2.9)/17.1;
   const torque=force*exposed*.35,stiffness=2.4+(20-exposed)*.65;
   a.tilt+=clamp(atan2(torque,stiffness)-a.tilt,-work*.105,work*.105);
   const reach=sin(a.tilt)*exposed;
   Object.assign(a,point(a.bore,sin(a.angle)*reach,cos(a.angle)*reach));
   a.z=a.soil+exposed*cos(a.tilt);
   a.dust=(a.dust||0)+work;
   if(a.out===1){
     const speed=clamp(work/dt*.5,1,7);
     Object.assign(a,{vx:u*speed,vy:v*speed,vz:0,yawRate:0,pitchRate:.42});
     field.quarry(a.bore,{angle:goal,radius:2.1,mesh:2,depth:2.6});
   }
   if(a.dust>.84||a.out===1){
     fx.dust([...offset(q,a.bore),a.soil-q.z],a.out===1);a.dust=0;
   }
   return true;
 }
 function integrate(a,dt,q,paths){
   if(a.out!==1||a.sleep||!(dt>0))return;
   const centre=socket(a,[0,0,-depth]),old={...centre};
   const h=(x,y)=>{
     const p=point(centre,x,y);return ground(p.lon,p.lat);
   };
   const g=h(0,0);
   if(!Number.isFinite(g))return;
   const rider=q.body&&q.body.lift<.1&&q.body.cableZ==null&&abs(surface(a,q)-q.walkZ)<.46;
   const grad=(x,y)=>{
     const v=(h(x,y)-h(-x,-y))/4;
     return Number.isFinite(v)?clamp(v,-1.8,1.8):0;
   };
   const gx=grad(2,0),gy=grad(0,2),s=hypot(gx,gy),k=9.81/(1+s*s);
   if(a.grounded){
     a.vx-=dt*gx*k;a.vy-=dt*gy*k;
   }
   const speed=hypot(a.vx,a.vy),drag=exp(-dt*.32)*max(0,1-.36*dt/max(.001,speed));
   const f=min(drag,23/max(.01,speed));
   a.vx*=f;a.vy*=f;a.vz=max(-38,a.vz-9.81*dt);
   Object.assign(centre,point(centre,a.vx*dt,a.vy*dt));centre.z+=a.vz*dt;
   a.angle+=a.yawRate*dt;a.yawRate*=exp(-dt*2.3);
   const u=sin(a.angle),v=cos(a.angle);
   const pitch=Math.PI/2-atan2(2.7,17)-Math.atan(u*gx+v*gy);
   a.pitchRate+=(clamp(pitch-a.tilt,-1,1)*11-a.pitchRate*4.6)*dt;
   a.tilt=clamp(a.tilt+a.pitchRate*dt,.24,2.8);
   a.roll+=dt*(a.vx*v-a.vy*u)/2.45;
   let floor=-Infinity;
   const contacts=[];
   for(let j=0;j<radius.length;j++){
     const len=depth-min(19.6,j*2+.5),b=sin(a.tilt)*len;
     const z=cos(a.tilt)*len,r=radius[j];
     const t=h(b*u,b*v);
     if(!Number.isFinite(t))continue;
     const bottom=z-r*abs(sin(a.tilt));
     floor=max(floor,t-bottom);
     contacts.push({x:b*u,y:b*v,t,r,bottom});
   }
   if(!Number.isFinite(floor))floor=g+3;
   a.grounded=centre.z<=floor+.04;
   if(centre.z<floor){
     centre.z=floor;a.vz=a.vz< -5?-a.vz*.12:max(0,a.vz);
   }
   Object.assign(a,point(centre,depth*u*sin(a.tilt),depth*v*sin(a.tilt)));
   a.z=centre.z+depth*cos(a.tilt);
   const [dx,dy]=offset(old,centre),d=hypot(dx,dy);
   if(rider){
     const carried=point(q,dx,dy),z=surface(a,carried);
     if(Number.isFinite(z)){Object.assign(q,carried);q.walkZ=z}
   }
   a.dust+=d;
   const sweep=a.dust>.8&&a.grounded;
   for(const {x,y,t,r,bottom} of contacts){
     if(centre.z+bottom>t+1.1)continue;
     const c={...point(centre,x,y),z:t+.04};
     const [px,py]=offset(q,c);
     if(hypot(px,py)<43)paths.push({q:c,x:px,y:py,z:c.z,r,h:2*r,dx,dy,dz:centre.z-old.z,d,speed,push:true});
     if(sweep){
       field.grassStrike?.(c,r*.72,'sword');
       flora?.knockDown(c,r,[a.vx,a.vy,-1]);
     }
   }
   if(sweep){a.dust=0;fx.dust([...offset(q,centre),g-q.z+.24])}
   if(speed<.03&&abs(a.pitchRate)+abs(a.yawRate)+abs(a.vz)<.02&&a.grounded&&s<.04){a.sleep=true;a.restFloor=g}
   return true;
 }
 return {pull,integrate};
}
