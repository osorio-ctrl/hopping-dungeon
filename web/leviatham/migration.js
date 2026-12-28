// Absolute UTC phase. The calendar is independent of the sky time slider,
// the observer, frame rate, saves and the bestiary's rehearsal controls.
// Monday 00:00 UTC anchors a continuous week, including across New Year.
// The original 365 route units are distances in calendar phase, not days.
export const period=7*86400000;
const epoch=Date.UTC(2026,0,5),rate=365/period;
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
function point(d){
 const p=position(d),km=basinDistance(p.lon,p.lat);
 // The long overland crossing clears continental divides. A shallow
 // oscillation carries the back through stratus on ocean passages.
 const inland=ease((d-198)/10)*ease((239-d)/9);
 const cruise=3220+1470*Math.sin(2*Math.PI*39*d/365)+440*Math.sin(2*Math.PI*167*d/365);
 const level=2350+180*Math.log1p(Math.exp((cruise-2350)/180))+inland*5900;
 const deep=-2350+270*Math.sin(2*Math.PI*730*d/365);
 p.z=level+(deep-level)*ease((82-km)/43);
 return p;
}
export function migration(utc){
 const d=(((utc-epoch)%period+period)%period)*rate,p=point(d);
 const a=point((d+365-500*rate)%365),b=point((d+500*rate)%365);
 const east=(b.lon-a.lon)*111195*Math.cos(p.lat*rad),north=(b.lat-a.lat)*111195;
 const speed=Math.hypot(east,north),vertical=b.z-a.z;
 const heading=Math.atan2(east,north),pitch=Math.atan2(vertical,speed);
 const next=route.find(([t,,,name])=>t>d&&name)??route[0];
 const stage=p.z< -1950?'En inmersión':Math.abs(p.z)<1200?'En superficie':vertical<-.62?'Descendiendo':vertical>.62?'Ascendiendo':p.z<0?'En inmersión':'En vuelo';
 return {...p,heading,pitch,speed,vertical,stage,next:next[3],phase:d};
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
