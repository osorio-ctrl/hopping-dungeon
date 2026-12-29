import {speeds,beatRate} from './flight.js';
// All observers sample the same UTC journey, even after the tab was asleep.
const epoch=Date.UTC(2026,0,5);
const rad=Math.PI/180;
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
export const route=[
 [0,-95,-61,'Antártida'],[24,-85,-65],[51,-75,-63],[74,-58,-57],
 [95,-34,-29],[111,-27,1],[126,-49,13],[140,-70,16,'Caribe'],
 [151,-63,22],[164,-46,31],[175,-22,44],[184,-.1276,51.5072,'Londres'],
 [196,-24,57],[215,-78,54],[231,-124,40],[246,-145,22],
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
const dives=new Set([0,51,95,111,164,246,305,332]);
const basins=route.filter(([d])=>dives.has(d)).map(([,x,y])=>[x,y,111.195*Math.cos(y*rad)]);
export function basinDistance(lon,lat){
 let km=Infinity;
 for(const [x,y,scale] of basins){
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
   if((key?a[m][key]:a[m])<=x)l=m;else r=m;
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
function profile(mode,duration,height){
 const dist=new Float64Array(duration*hz+1),beats=new Float64Array(dist.length);
 for(let i=1;i<dist.length;i++){
   const t=(i-.5)/hz;
   const speed=speeds.Drift+(speeds[mode]-speeds.Drift)*ease(Math.min(t,duration-t)/3);
   const vz=hz*(height(i/hz)-height((i-1)/hz));
   dist[i]=dist[i-1]+Math.sqrt(speed*speed-vz*vz)/hz;
   beats[i]=beats[i-1]+beatRate(speed)/hz;
 }
 return {mode,duration,height,dist,beats,metres:dist.at(-1),angle:beats.at(-1)};
}
const lift=(t,begin,end)=>ease((t-begin)/(end-begin));
const dive=profile('Dive',166,t=>cruise-9150*(lift(t,6,63)-lift(t,103,160)));
const jump=profile('Breach',27,t=>cruise-3000*lift(t,1,5)+13500*lift(t,5,16)-10500*lift(t,17,26));
const orbit=profile('Space',88,t=>cruise+76700*(lift(t,3,38)-lift(t,50,85)));
// A slow vertical wave on open stretches, ending level for the next move.
const glide=profile('Drift',28,t=>cruise+1700*Math.sin(Math.PI*t/14)**3);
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
for(const d of [...dives].slice(1).concat(365)){
 addLeg(dive);
 const end=arc[d*resolution]-dive.metres/2;
 while(end-metres>glide.metres+jump.metres){
   addLeg(glide);
   const roll=random();
   const move=sinceSpace>=5?orbit:sinceJump>=3?jump:roll<.52?jump:roll<.78?orbit:glide;
   const chosen=move.metres<=end-metres?move:jump;
   addLeg(chosen);
   sinceJump=chosen===jump?0:sinceJump+1;
   sinceSpace=chosen===orbit?0:sinceSpace+1;
 }
 coast(end);
}
export const period=Math.round(seconds*1000);
const cycle=200*Math.PI;
function interpolate(a,k){
 const i=Math.min(a.length-2,Math.floor(k));
 return a[i]+(a[i+1]-a[i])*(k-i);
}
function point(ms){
 const t=((ms%period+period)%period)*seconds/period;
 const leg=legs[lower(legs,t,'seconds')],m=leg.move,u=t-leg.seconds;
 const x=leg.metres+(m.dist?interpolate(m.dist,u*hz):u*speeds.Drift);
 const beat=leg.angle+(m.beats?interpolate(m.beats,u*hz):u*beatRate(speeds.Drift));
 const d=phase(x),p=position(d);
 const inland=ease((d-198)/10)*ease((239-d)/9);
 p.z=(m.height?m.height(u):cruise)+inland*5900;
 p.phase=d;p.mode=m.mode;
 // Carry the fractional wing and spine phases through the lap boundary.
 p.beat=(beat+Math.floor(ms/period)*angle)%cycle;
 return p;
}
export function migration(utc){
 const ms=utc-epoch+Math.round(dive.duration*500);
 const p=point(ms),a=point(ms-50),b=point(ms+50);
 const east=(b.lon-a.lon)*1111950*Math.cos(p.lat*rad),north=(b.lat-a.lat)*1111950;
 const speed=Math.hypot(east,north),vertical=(b.z-a.z)*10;
 const heading=Math.atan2(east,north),pitch=Math.atan2(vertical,speed);
 const next=route.find(([t,,,name])=>t>p.phase&&name)??route[0];
 const stage=p.mode==='Space'?(vertical>1?'Ascenso orbital':vertical< -1?'Regreso del espacio':'En el espacio'):
   p.mode==='Breach'?'Salto entre nubes':p.z< -1950?'En inmersión':Math.abs(p.z)<1200?'En superficie':
   vertical<-.62?'Descendiendo':vertical>.62?'Ascendiendo':p.z<0?'En inmersión':'En vuelo';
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
