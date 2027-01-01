import {migratingSpine} from './leviatham/motion.js';
import {streetFrame,courseVector} from './leviatham/footing.js';
import {size} from './moth/range.js';
import {followMothSeat} from './moth/contact.js';
import {bearingTo} from './leviatham/atlas.js';
import {along,arc,course} from './moth/course.js';
export {course};
const {sin,cos,min,max,hypot}=Math,rad=Math.PI/180;
const clamp=v=>max(-1,min(1,v));
export function walkPin(state,input,manual){
 const q=state.deck,p=state.routePin;
 if(!p)return;
 if(manual||!!q!==(p.x!=null)||state.dead){delete state.routePin;return}
 const goal=q&&p.id!=='harbour'?bearingTo(q,p).next:p;
 if(q&&goal.id==='harbour'&&!q.v7&&hypot(goal.x-q.x,goal.z-q.z)<12){
   delete state.routePin;return;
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
 // On touch, Posarse raises both jump and rise until the finger lifts.
 const landingTap=b&&!b.rabbit&&(input.toggle||a.approach?.manual)&&!input.bank;
 const steer=hypot(input.x,input.y)>.08||input.rise&&!landingTap||input.dive||input.trick;
 const local=boss.approach,whale=state.routePin?.kind==='whale';
 if(b&&!b.rabbit&&!boss.dead&&!steer){
   // The ordinary landing key can also pick the dry ground directly below.
   const manual=!a.walking&&(input.land||input.toggle)&&!a.approach&&local&&
     local.y>0&&local.y<4300&&Math.abs(local.z)<2400&&boss.streets?.chart;
   if(manual){
     const spot=landingSite(boss.streets.chart,local);
     if(spot){
       const gap=max(0,local.y-spot.y);
       const overhead=local.y>=spot.y-1&&hypot(spot.x-local.x,spot.z-local.z)<1;
       a.approach={lon:a.lon,lat:a.lat,z:a.altitude,time:0,site:spot,
         transit:overhead?0:8,clearance:overhead?gap:max(900,gap),manual:true};
       input.guided=true;return;
     }
   }
   if(a.approach&&!input.toggle&&(a.approach.manual||whale)){input.guided=true;return}
 }
 const cancel=steer||input.toggle||input.land;
 if(cancel){
   if(a.approach&&!input.toggle)a.landing=false;
   delete state.routePin;delete a.approach;return;
 }
 const p=state.routePin;
 if(b&&!b.rabbit&&!boss.dead&&whale&&(input.boost||boss.pose&&course(a,boss.pose).d<16000)){
   if(!a.approach){
     a.approach={lon:a.lon,lat:a.lat,z:a.altitude,time:0,transit:23,clearance:1100};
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
const ease=v=>{const u=max(0,min(1,v));return u*u*u*(10+u*(-15+6*u))};
// Open meadows, away from the station, water and the edge of the dorsal skin.
export function landingSite(chart,near){
 const choices=[[5780.25,1040.25],[5700.25,1040.25],[5860.25,1040.25],[7332.25,-1211.75]];
 if(near)choices.unshift([near.x,near.z]);
 for(const [x,z] of choices){
   if(chart.landing&&hypot(x-chart.landing.x,z-chart.landing.z)<110)continue;
   let y;
   const clear=(a,b)=>{
     const g=chart.groundAt(a,b);
     if(!g.terrain||g.skin||g.opening||g.level>g.height||!Number.isFinite(g.height))return false;
     const lot=chart.town?.sample(a,b,g.height,g);
     if(lot?.blocked||lot?.town||lot?.ceiling<g.height+75)return false;
     y??=g.height;
     return Math.abs(g.height-y)<34;
   };
   if(!clear(x,z))continue;
   let ok=true;
   for(const r of [24,58,90])for(let i=0;i<8;i++){
     const angle=i*Math.PI/4;
     if(!clear(x+r*sin(angle),z+r*cos(angle)))ok=false;
   }
   if(ok)return {x,y,z};
 }
}
// Finish horizontal travel before lowering the feet. The last segment is
// entirely in the moving spine's coordinates, even through a banking turn.
export function approach(state,boss,dt,project,ground){
 const a=state.scout,t=a?.approach,p=boss.pose;
 if(!t||!p||!dt||boss.dead)return;
 const k=size(a.giant),lift=13*k,chart=boss.streets?.chart;
 if(!chart)return;
 const site=t.site??=landingSite(chart);
 if(!site){delete a.approach;delete state.routePin;return}
 const {x,y,z}=site,chain=solve(p.beat,p.pitch,p);
 const point=h=>project(p,courseVector(p,streetFrame(chain,x,y+h,z).pos));
 const base=point(0),up=point(1).z-base.z;
 const transit=t.transit??23,height=t.clearance??1100;
 const duration=t.manual?max(.6,min(16,height/95)):7;
 const safe=base.z>6&&up>.66;
 // Wait above sea level during a dive or a roll. A wet surface can
 // never consume a pending touchdown or take the rider underwater.
 if(safe)t.time=min(transit+duration,t.time+dt);
 else t.time=t.time>transit?max(transit,t.time-dt):min(transit,t.time+dt);
 const incoming=t.time<transit;
 const drop=height*(1-ease((t.time-transit)/duration));
 const to=point(lift+drop);
 const path=course(t,to),f=incoming?ease(t.time/transit):1;
 const next=incoming?along(t,path.yaw,path.d*f):{lon:to.lon,lat:to.lat};
 const h=course(a,next),hill=ground(next.lon,next.lat);
 const floor=(Number.isFinite(hill)?max(0,hill):0)+lift;
 const peak=min(12500,1800+path.d*.007);
 const altitude=incoming?t.z+(to.z-t.z)*f+peak*4*f*(1-f):to.z;
 const old=a.altitude;
 const yaw=incoming&&h.d>.2?h.yaw:p.heading+Math.PI/2;
 const turn=arc(yaw-a.heading)*(1-Math.exp(-dt*5));
 a.heading+=turn;a.orbitYaw=(a.orbitYaw??a.heading-turn)+turn;
 t.ready=safe&&!incoming&&drop<.08&&t.time>=transit+duration-1e-7;
 Object.assign(a,next,{altitude:incoming?max(floor,altitude):safe?altitude:max(floor+180,altitude),floor,
   walking:false,cliff:null,landing:!incoming,flightFraction:incoming?1:min(1,drop/(12*k)),
   moving:true,turn:turn/dt,pitch:0,bank:0,bend:null,speed:incoming?min(310,h.d/dt):0});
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
