import {along,arc,course} from './course.js';

// Only explicit flute calls use this flight. Do not persist the player or a
// half-finished route in either the herd archive or the companion save.
const calls=new WeakMap();
const {abs,min,max,PI}=Math;
const smooth=t=>t*t*t*(10+t*(-15+6*t));
export function cancelRecall(a){calls.delete(a)}
export function recall(a,p,k){
 if(a.dead||a.rabbit||calls.has(a)||p.supportFrame?.id===a.id)return;
 const {yaw,d}=course(p,a);
 const gap=k*24+5;
 if(d<=gap+1&&a.air<.05&&abs(a.z-p.walkZ-13*k)<4)return;
 const length=Math.hypot(d-gap,a.z-(p.walkZ??0)-13*k);
 calls.set(a,{lon:a.lon,lat:a.lat,z:a.z,time:0,side:yaw,gap,
   duration:min(4.8,1.1+length/200),height:min(11500,40+length*.032)});
}
export function recallStep(a,ctx,v,k,dt,survey,mountSurvey){
 const flight=calls.get(a);
 if(!flight)return false;
 if(!a.following||a.dead||ctx.pilot?.giant===a||ctx.objective?.(a)){
   cancelRecall(a);return false;
 }
 const p=ctx.player;
 if(!p||dt<=0)return false;
 if(p.supportFrame?.id===a.id){cancelRecall(a);return false}
 // Choose a safe facing once near the caller. Update the destination with
 // the player, without changing sides each time the caller turns.
 if(!flight.checked){
   let best=Infinity;
   const yaw=flight.side;
   for(const n of [0,1,-1,2,-2,3,-3,4]){
     const side=yaw+PI*n/4,at=along(p,side,flight.gap);
     const g=ctx.land(at);
     if(!g)continue;
     const cost=abs(g.h-(p.walkZ??g.h))+abs(n)*2+(g.wet?200:0)+
       (ctx.blocked?.(a,at,k*22,g.h)?100:0);
     if(cost<best){best=cost;flight.side=side}
     if(cost<1)break;
   }
   flight.checked=true;
 }
 const dest=along(p,flight.side,flight.gap);
 const path=course(flight,dest);
 flight.time=min(flight.duration,flight.time+(ctx.recallDt??dt));
 const u=flight.time/flight.duration,f=smooth(u);
 const at=along(flight,path.yaw,path.d*f),move=course(a,at);
 const foot=13*k;
 const g=ctx.land(at),end=ctx.land(dest);
 const pad=(end?.h??p.walkZ??0)+foot;
 const lift=16*u*u*(1-u)*(1-u);
 const floor=g?.h??(flight.z-foot)*(1-f)+(pad-foot)*f;
 const top=max(floor,g?.top??floor);
 const z=max(floor+foot,top+foot*lift,
   flight.z+(pad-flight.z)*f+flight.height*lift);
 const yaw=u>.72?course(at,p).yaw:move.yaw;
 const turn=arc(yaw-a.heading)*(1-Math.exp(-dt*6));
 a.clock+=dt;a.age+=dt;a.time+=dt;
 const speed=move.d/dt;
 a.phase+=dt*min(speed,310)/(16*k);
 const air=min(1,max(0,(z-floor-foot)/(35*k)));
 Object.assign(a,at,{intent:'follow',mode:'fly',air,swimming:false,cliff:null,
   turn:max(-.44,min(.44,turn/dt)),heading:a.heading+turn,course:yaw,
   speed,vz:(z-a.z)/dt,z,east:0,north:0,avoid:0});
 // Distant tiles can be unloaded for the whole cruise. Never stall for
 // a missing 9x9 survey. Get the actual support grid again for landing.
 if(u>.85||!v.s||!v.recallGrid){
   v.s=(u>.85&&survey(a,ctx.land))||mountSurvey(a,{floor:floor+foot});
   v.recallGrid=true;
 }else{
   Object.assign(v.s,at,{h:floor});v.s.grid.fill(floor);
 }
 v.next=v.think=0;
 if(u===1){
   cancelRecall(a);delete v.recallGrid;
   Object.assign(a,{speed:0,turn:0,vz:0,air:0,mode:'sleep',intent:'rest',time:0});
 }
 return true;
}
