import {speeds,beatRate,turnRate,bankGain,tiltFor,breach} from './flight.js';
// All observers sample the same UTC journey, even after the tab was asleep.
const epoch=Date.UTC(2026,0,5);
const rad=Math.PI/180;
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
export const route=[
 [0,-95,-61,'Antártida'],[24,-85,-65],[51,-75,-63],[74,-58,-57],
 [95,-34,-29],[111,-27,1],[126,-49,13],[140,-70,16,'Caribe'],
 [151,-63,22],[164,-46,31],[175,-22,44],[184,-.1276,51.5072,'Londres'],
 [185,1.4,51.2],[187,2.3522,48.8566,'París'],[189,6.865,45.835,'Mont Blanc'],
 [190,5.4,44.5],[192,.4,44.8],[196,-24,57],
 [215,-78,54],[231,-124,40],[246,-145,22],
 [258,-157.6,20.5,'Hawái'],[275,-159,17],[305,-137,-12],
 [332,-108,-48],[350,-101,-58],[358,-97,-60]
];
const points=route.map(([,lon,lat])=>[Math.cos(lon*rad)*Math.cos(lat*rad),Math.sin(lon*rad)*Math.cos(lat*rad),Math.sin(lat*rad)]);
const count=route.length;
const at=i=>(i+count)%count;
const when=i=>route[at(i)][0]+Math.floor(i/count)*365;
// Unit sphere Hermite interpolation, time-weighted tangents at each port.
function position(d){
 d=(d%365+365)%365;
 let i=0;
 while(when(i+1)<=d)i++;
 const dt=when(i+1)-when(i),u=(d-when(i))/dt;
 const [x,y,z]=points[i].map((a,k)=>{
   const b=points[at(i+1)][k];
   const m=(b-points[at(i-1)][k])*dt/(when(i+1)-when(i-1));
   const n=(points[at(i+2)][k]-a)*dt/(when(i+2)-when(i));
   return a+(b-a)*ease(u)+u*(1-u)*((1-u)*m-u*n);
 });
 return {lon:Math.atan2(y,x)/rad,lat:Math.atan2(z,Math.hypot(x,y))/rad};
}
// Deep-water windows selected offshore, away from coastal shelves. The
// basins are permanent terrain features, even when the whale is elsewhere.
// Chart survey along the spline. Additional sites require a bottom
// deeper than 1100 m throughout the 80 km approach and camera envelope.
export const dives=[0,18,51,66,74,79,83,86,89,92,95,98,101,104,107,111,115,118,
 121,124,127,130,134,138,147,152,156,160,164,167,170,173,176,241,246,250,
 260,275,281,286,290,294,298,305,309,312,315,318,322,325,328,332,338,348];
const byLatitude=new Map();
for(const d of dives){
 const {lon,lat}=position(d),entry=[lon,lat,111.195*Math.cos(lat*rad)];
 for(let i=Math.floor(lat-1.25);i<=Math.floor(lat+1.25);i++){
   if(!byLatitude.has(i))byLatitude.set(i,[]);
   byLatitude.get(i).push(entry);
 }
}
export function basinDistance(lon,lat){
 let km=Infinity;
 const candidates=byLatitude.get(Math.floor(lat));
 if(!candidates)return km;
 for(const [x,y,scale] of candidates){
   if(Math.abs(lat-y)>1.25||Math.abs(lon-x)>3)continue;
   km=Math.min(km,Math.hypot((lon-x)*scale,(lat-y)*111.195));
 }
 return km;
}
export function basinWeight(km){return ease((125-km)/47)}

// Equal time along the old spline did not mean equal distance. Invert a
// cumulative arc-length table instead, keeping all the geographic waypoints.
const resolution=24,arc=new Float64Array(365*resolution+1);
let prev=position(0);
for(let i=1;i<arc.length;i++){
 const p=position(i/resolution);
 arc[i]=arc[i-1]+111195*Math.hypot((p.lon-prev.lon)*Math.cos(rad*(p.lat+prev.lat)/2),p.lat-prev.lat);
 prev=p;
}
const length=arc.at(-1);
function lower(a,x,key){
 let l=0,r=a.length-1;
 while(l+1<r){
   const m=(l+r)>>1;
   if((key!=null?a[m][key]:a[m])<=x)l=m;else r=m;
 }
 return l;
}
function phase(m){
 m=(m%length+length)%length;
 const i=lower(arc,m);
 return (i+(m-arc[i])/(arc[i+1]-arc[i]))/resolution;
}

// Integrate the horizontal part of the 3D speed once for each manoeuvre.
// Smooth takeoff and landing prevent abrupt camera or fluid impulses.
const hz=16,cruise=6800;
function profile(mode,duration,height,action=mode,entry=speeds.Drift,exit=entry){
 const sign=action==='Left'?-1:action==='Right'?1:0;
 // An S turn leaves and rejoins the route with zero cross-track speed.
 const k=2*Math.PI/duration;
 const yaw=t=>sign*turnRate/(1.155*k)*Math.sin(k*t)**3;
 const lateral=new Float64Array(duration*hz+1);
 const dist=new Float64Array(duration*hz+1),beats=new Float64Array(dist.length);
 for(let i=1;i<dist.length;i++){
   const t=(i-.5)/hz;
   const edge=t<duration/2?entry:exit;
   const speed=edge+(speeds[mode]-edge)*ease(Math.min(t,duration-t)/3);
   const vz=hz*(height(i/hz)-height((i-1)/hz));
   const horizontal=Math.sqrt(speed*speed-vz*vz)/hz,theta=yaw(t);
   dist[i]=dist[i-1]+horizontal*Math.cos(theta);
   lateral[i]=lateral[i-1]+horizontal*Math.sin(theta);
   beats[i]=beats[i-1]+beatRate(speed)/hz;
 }
 return {mode,action,duration,height,dist,beats,lateral,yaw,metres:dist.at(-1),angle:beats.at(-1)};
}
const lift=(t,begin,end)=>ease((t-begin)/(end-begin));
const dive=profile('Dive',128,t=>cruise-9300*(lift(t,3,55)-lift(t,73,125)));
// Below the surface both ends of a breach must join the dive at swim
// speed. Accelerate underwater and decelerate only after re-entry.
const approach=profile('Dive',64,dive.height,'Submerge',speeds.Drift,speeds.Dive);
const depart=profile('Dive',64,t=>dive.height(t+64),'Surface',speeds.Dive,speeds.Drift);
const breachWater=profile('Breach',44,t=>-2500+10300*(lift(t,3,21)-lift(t,23,41)),
 'WaterBreach',speeds.Dive);
const jump=profile('Breach',27,t=>cruise-3000*lift(t,1,5)+13500*lift(t,5,16)-10500*lift(t,17,26));
const orbit=profile('Space',78,t=>cruise+76700*(lift(t,3,36)-lift(t,42,75)));
// A slow vertical wave on open stretches, ending level for the next move.
const glideHeight=t=>cruise+1700*Math.sin(Math.PI*t/14)**3;
const glide=profile('Drift',28,glideHeight);
const moves=['Left','Side','Right','Back'].map(action=>profile('Drift',28,glideHeight,action));
const ports=route.filter(r=>r[3]).map(([d])=>arc[d*resolution]);
let manoeuvre=0;
function openFlight(){
 const move=moves[manoeuvre++%moves.length];
 // Straight passes over the named ports keep their exact coordinates.
 return ports.some(x=>x>=metres&&x<=metres+glide.metres)?glide:move;
}
const legs=[];
let metres=-dive.metres/2,seconds=0,angle=0,seed=7219;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function addLeg(move){
 legs.push({metres,seconds,angle,move});
 metres+=move.metres;seconds+=move.duration;angle+=move.angle;
}
function coast(end){
 const gap=end-metres;
 if(gap<=0)return;
 const duration=gap/speeds.Drift;
 addLeg({mode:'Drift',duration,metres:gap,angle:duration*beatRate(speeds.Drift)});
}
// Only dive in the charted ocean basins. Seeded choices keep the globe
// consistent between visits, with upper bounds on consecutive missed turns.
let sinceJump=0,sinceSpace=0;
// Surveyed altitudes in metres above sea level. Interpolate against the
// distance table, so neither time of day nor loaded DEM tiles change the
// course. The ocean manoeuvres stop at the two continental approaches.
const crossings=[
 {view:188.5,heights:[[181,cruise],[183,3500],[184,2900],[185,3850],[187,3050],
   [188,4900],[189,8200],[190,6500],[192,3400],[193,cruise]]},
 {view:225,heights:[[208,cruise],[210,5500],[212,3850],[214,4850],[216,3200],
   [218,4350],[220,3250],[222,4700],[224,4550],[226,6800],[227,7750],
   [228,6450],[230,7350],[231,5600],[233,cruise]]}
];
function overland({heights,view}){
 const knots=heights.map(([d,h])=>[arc[d*resolution],h]);
 const from=knots[0][0],distance=knots.at(-1)[0]-from,duration=distance/speeds.Drift;
 function height(t){
   const x=from+t*speeds.Drift,i=lower(knots,x,0);
   const [a,h]=knots[i],[b,k]=knots[i+1];
   const f=(x-a)/(b-a);
   const swell=160*Math.sin(t*.068)*Math.sin(Math.PI*f)**2;
   return h+(k-h)*ease(f)+swell;
 }
 addLeg({mode:'Drift',action:'Overland',duration,metres:distance,height,
   preview:(arc[view*resolution]-from)/speeds.Drift,angle:duration*beatRate(speeds.Drift)});
}
function openWater(end){
 while(end-metres>glide.metres+jump.metres){
   addLeg(openFlight());
   const roll=random();
   const move=sinceSpace>=5?orbit:sinceJump>=3?jump:roll<.42?jump:roll<.94?orbit:glide;
   const chosen=move.metres<=end-metres?move:jump;
   addLeg(chosen===glide?openFlight():chosen);
   sinceJump=chosen===jump?0:sinceJump+1;
   sinceSpace=chosen===orbit?0:sinceSpace+1;
 }
 coast(end);
}
// Alternate complete underwater transits and surfacing jumps. Reserve
// the full run-up for both sides so each splash stays in its deep basin.
for(let i=0;i<dives.length;i++){
 if(i%2){
   addLeg(approach);addLeg(breachWater);addLeg(depart);
 }else addLeg(dive);
 const d=dives[i+1]??365;
 const end=arc[d*resolution]-(dive.metres+(i%2?0:breachWater.metres))/2;
 for(const crossing of crossings){
   const from=arc[crossing.heights[0][0]*resolution];
   if(from<metres||from>=end)continue;
   openWater(from);
   overland(crossing);
 }
 openWater(end);
}
export const period=Math.round(seconds*1000);
const cycle=200*Math.PI;
function interpolate(a,k){
 const i=Math.min(a.length-2,Math.floor(k));
 return a[i]+(a[i+1]-a[i])*(k-i);
}
// Sample each vertebra at its own delayed travel time. Angles remain
// continuous through 180 degrees and the recovery finishes at 360.
export function attitude(t){
 t=(t%seconds+seconds)%seconds;
 const leg=legs[lower(legs,t,'seconds')],m=leg.move,u=t-leg.seconds;
 const action=m.action||'Drift',yaw=m.yaw?.(u)||0;
 const angular=m.yaw?(m.yaw(u+.025)-m.yaw(u-.025))*20:0;
 let bank=-angular*bankGain;
 if(action==='WaterBreach'){
   // Turn over only after the head has broken the surface, then roll
   // upright before the nose re-enters and the tail follows.
   bank=Math.PI*(lift(u,11,17)+lift(u,24,30));
 }else if(action==='Breach'){
   const h=m.height(u);
   const rise=u<16?ease((h-breach.invert)/(breach.plunge-breach.invert)):1;
   const right=u>17?ease((breach.right-h)/(breach.right-cruise)):0;
   bank=Math.PI*(rise+right);
 }else if(tiltFor[action]){
   bank=tiltFor[action]*(lift(u,1,6)-lift(u,17,22));
 }
 const vz=m.height?(m.height(Math.min(u+.025,m.duration))-m.height(Math.max(0,u-.025)))*20:0;
 const pitch=Math.asin(Math.max(-1,Math.min(1,vz/speeds[m.mode])));
 return {leg,u,action,bank,angular,yaw,pitch};
}
function point(ms){
 const t=((ms%period+period)%period)*seconds/period;
 const {leg,u,action,bank,yaw,angular}=attitude(t),m=leg.move;
 const x=leg.metres+(m.dist?interpolate(m.dist,u*hz):u*speeds.Drift);
 const beat=leg.angle+(m.beats?interpolate(m.beats,u*hz):u*beatRate(speeds.Drift));
 const d=phase(x),p=position(d);
 p.z=m.height?m.height(u):cruise;
 const side=m.lateral?interpolate(m.lateral,u*hz):0;
 if(side){
   const a=position(d-.001),b=position(d+.001);
   const lonScale=Math.cos(p.lat*rad),bearing=Math.atan2((b.lon-a.lon)*lonScale,b.lat-a.lat);
   p.lon+=side*Math.cos(bearing)/(111195*lonScale);
   p.lat-=side*Math.sin(bearing)/111195;
 }
 p.phase=d;p.mode=m.mode;p.action=action;p.bank=bank;p.yaw=yaw;p.angular=angular;p.flightTime=t;
 // Carry the fractional wing and spine phases through the lap boundary.
 p.beat=(beat+Math.floor(ms/period)*angle)%cycle;
 return p;
}
// Inspect the next actual passage on the route without moving the live
// clock or the player. Return a time offset only for the spectator camera.
export function nextPassage(utc,action){
 const now=((utc-epoch+dive.duration*500)%period+period)%period;
 let wait=period;
 for(const leg of legs){
   if(leg.move.action!==action)continue;
   const delta=((leg.seconds+(leg.move.preview||0))*period/seconds-now+period)%period;
   wait=Math.min(wait,delta);
 }
 return wait===period?0:Math.ceil(wait)+1;
}
export function migration(utc){
 const ms=utc-epoch+Math.round(dive.duration*500);
 const p=point(ms),a=point(ms-50),b=point(ms+50);
 const east=(b.lon-a.lon)*1111950*Math.cos(p.lat*rad),north=(b.lat-a.lat)*1111950;
 const speed=Math.hypot(east,north),vertical=(b.z-a.z)*10;
 const heading=Math.atan2(east,north),pitch=Math.atan2(vertical,speed);
 const next=route.find(([t,,,name])=>t>p.phase&&name)??route[0];
 const turn=p.action==='Left'||p.action==='Right';
 const manoeuvre=turn?(p.angular<0?'Viraje a la izquierda':'Viraje a la derecha'):
   p.action==='Side'?'De lado':p.action==='Back'?'Boca arriba':null;
 let stage=manoeuvre||(vertical<-.62?'Descendiendo':vertical>.62?'Ascendiendo':'En vuelo');
 if(p.action==='Overland')stage='Vuelo continental · '+Math.round(p.z)+' m';
 if(p.mode==='Dive')stage=p.z< -1950?'En inmersión':vertical<0?'Sumergiéndose':vertical>0?'Emergiendo':'En superficie';
 if(p.mode==='Space')stage=vertical>1?'Ascenso orbital':vertical< -1?'Regreso del espacio':'En el espacio';
 if(p.mode==='Breach')stage=p.bank>Math.PI?'Recuperación':p.bank>0?'Salto · giro dorsal':'Salto entre nubes';
 if(p.action==='WaterBreach'){
   stage=p.z<0?(p.bank<Math.PI?'Impulso bajo el agua':'Reinmersión'):
     vertical<0?'Regreso al agua':'Salto desde el agua';
 }
 return {...p,heading,pitch,speed,vertical,stage,next:next[3]};
}

// Centreline along the direction of travel, positive toward the nose.
// The trail follows the actual tail, including its delayed vertical path.
export function wakePath(utc){
 const out=[];
 for(const age of [0,30,70,140]){
   const p=migration(utc-age*1000);
   if(!age)out.push(end(p,7050));
   out.push(end(p,-6900));
 }
 return out;
}
function end(p,distance){
 const m=distance*Math.cos(p.pitch)/111195;
 return {lon:p.lon+m*Math.sin(p.heading)/Math.cos(p.lat*rad),lat:p.lat+m*Math.cos(p.heading),z:p.z+distance*Math.sin(p.pitch)};
}
