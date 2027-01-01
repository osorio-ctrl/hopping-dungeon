import {migratingSpine} from './leviatham/motion.js';
import {streetFrame,courseVector} from './leviatham/footing.js';
import {size} from './moth/range.js';
import {followMothSeat} from './moth/contact.js';
import {bearingTo} from './leviatham/atlas.js';
const {sin,cos,atan2,asin,min,max,hypot,PI}=Math,rad=PI/180;
const clamp=v=>max(-1,min(1,v));
const arc=a=>atan2(sin(a),cos(a));
export function course(a,p){
 if(p.x!=null){
   const dx=p.x-a.x,dz=a.z-p.z;
   return {yaw:atan2(dx,dz),d:hypot(dx,dz)};
 }
 const u=a.lat*rad,v=p.lat*rad,l=(p.lon-a.lon)*rad;
 const x=sin(l)*cos(v),y=cos(u)*sin(v)-sin(u)*cos(v)*cos(l);
 return {yaw:atan2(x,y),d:6371000*atan2(hypot(x,y),sin(u)*sin(v)+cos(u)*cos(v)*cos(l))};
}
function along(p,yaw,d){
 const a=p.lat*rad,b=d/6371000;
 const lat=asin(clamp(sin(a)*cos(b)+cos(a)*sin(b)*cos(yaw)));
 return {lat:lat/rad,lon:arc(p.lon*rad+atan2(sin(yaw)*sin(b)*cos(a),cos(b)-sin(a)*sin(lat)))/rad};
}
export function walkPin(state,input,manual){
 const q=state.deck,p=state.routePin;
 if(!p)return;
 if(manual||!!q!==(p.x!=null)||state.dead){delete state.routePin;return}
 const goal=q&&p.id!=='harbour'?bearingTo(q,p).next:p;
 if(q&&p.id==='harbour'&&!q.v7&&hypot(p.x-q.x,p.z-q.z)<8){
   input.dive=true;input.run=true;return;
 }
 const {d,yaw}=course(q||state,goal);
 if(q&&goal.id==='lake'&&d<20){
   if(p.id==='heart'){input.dive=true;input.run=true;return}
   if(q.inside||q.v7?.natural||q.dive>1){input.rise=true;input.run=true;return}
 }
 if(d<(q?2:1.2)){delete state.routePin;return}
 return {d,yaw};
}
export function pilotPin(state,input,boss){
 const a=state.scout,b=a.giant;
 const cancel=hypot(input.x,input.y)>.08||input.toggle||input.rise||input.dive||input.land||input.trick;
 if(cancel){delete state.routePin;delete a.approach;return}
 const p=state.routePin;
 if(b&&!b.rabbit&&!boss.dead&&input.boost&&(!p||p.kind==='whale')){
   if(!a.approach){
     a.approach={lon:a.lon,lat:a.lat,z:a.altitude,time:0};
     boss.prepare().catch(e=>{delete a.approach;console.warn(e)});
   }
   input.guided=true;return;
 }
 delete a.approach;
 if(!p||p.x!=null)return;
 const {yaw,d}=course(a,p.kind==='whale'&&boss.pose||p);
 const turn=arc(yaw-(b?.rabbit?a.groundYaw??a.heading:a.heading));
 if(b?.rabbit){
   if(d<9){delete state.routePin;return}
   input.x=sin(turn);input.y=cos(turn);
 }else{
   if(d<(b?10:2)){delete state.routePin;if(b&&!a.walking)input.land=true;return}
   input.x=clamp(turn*1.6-(a.turn||0)*.46);
   if(!b){input.y=max(0,cos(turn));input.rise=a.altitude-a.floor<7}
   else if(a.walking){input.toggle=d>120;input.y=max(0,cos(turn))}
   else {
     input.cruise=min(1,d/150)*max(.035,cos(turn));
     input.y=clamp(((a.floor||0)+min(110,d*.24)-a.altitude)/65);
   }
 }
}
const solve=migratingSpine();
// Track a point on the live, bent spine. The pilot stays in geodetic
// coordinates until the existing swept contact solver accepts the landing.
export function approach(state,boss,dt,project,ground){
 const a=state.scout,t=a?.approach,p=boss.pose;
 if(!t||!p||!dt||boss.dead)return;
 const k=size(a.giant),x=7310,z=-923,chart=boss.streets?.chart;
 const y=chart?.groundAt(x,z).height??954;
 const lift=13*k;
 const chain=solve(p.beat,p.pitch,p);
 const to=project(p,courseVector(p,streetFrame(chain,x,y+lift,z).pos));
 t.time=t.time+dt>=30-1e-8?30:t.time+dt;
 const u=t.time/30,f=u*u*u*(10+u*(-15+6*u)),path=course(t,to);
 const next=along(t,path.yaw,path.d*f),h=course(a,next);
 const turn=arc(h.yaw-a.heading)*(1-Math.exp(-dt*6));
 a.heading+=turn;a.orbitYaw=(a.orbitYaw??a.heading-turn)+turn;
 const hill=ground(next.lon,next.lat);
 const floor=Number.isFinite(hill)?max(0,hill)+lift:lift;
 const peak=min(12500,800+path.d*.007);
 const altitude=t.z+(to.z-t.z)*f+peak*16*u*u*(1-u)*(1-u);
 const old=a.altitude;
 Object.assign(a,next,{altitude:u>.94?altitude:max(floor,altitude),floor,walking:false,
   cliff:null,landing:false,air:min(1,(1-u)*40,u*36),moving:true,turn:turn/dt,
   pitch:0,bank:0,speed:min(310,h.d/dt)});
 a.vertical=(a.altitude-old)/dt;
 a.giantHeight=a.altitude;a.giantHeightVelocity=0;
 followMothSeat(state,a.seatHeight??8*k);
}
export function globePoint(C,p,enu){
 const V=C.Cartesian3,M=C.Matrix4;
 const frame=C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(p.lon,p.lat,p.z));
 const g=C.Cartographic.fromCartesian(M.multiplyByPoint(frame,V.fromArray(enu),new V()));
 return {lon:g.longitude/rad,lat:g.latitude/rad,z:g.height};
}
