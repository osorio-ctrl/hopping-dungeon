import {offset} from '../magic/coordinates.js';

// Kilometre-scale pressures sit on top of the local SPH parcels. Each source
// is a tapered track fixed to the globe, with a trough and two raised banks.
// Pack the nearest six into the same metres used by swimming and WebGL.
export function seaPressure(){
 const tracks=[],data=new Float32Array(6*8);
 let clock=0,count=0;
 function push(from,to,radius,power,swirl=0){
   if(!(power>.005&&radius>0))return;
   tracks.push({from:{...from},to:{...to},radius,power,swirl,start:clock});
   if(tracks.length>48)tracks.shift();
 }
 function update(dt,anchor,level){
   clock+=dt;
   while(tracks.length&&clock-tracks[0].start>2.4)tracks.shift();
   count=0;
   if(!tracks.length)return;
   const list=[];
   for(const t of tracks){
     if(Math.abs(level-t.from.z)>1.5)continue;
     const [x,y]=offset(anchor,t.from),[dx,dy]=offset(t.from,t.to);
     const k=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));
     const d=Math.hypot(x+k*dx,y+k*dy),age=clock-t.start;
     if(d>8000+4*t.radius)continue;
     const w=t.radius*(1+.65*age),amp=t.power*Math.exp(-2.15*age);
     list.push({x,y,dx,dy,w,amp,spin:t.swirl,age,score:amp/(1+d/w)});
   }
   list.sort((a,b)=>b.score-a.score);
   for(const t of list){
     if(count===6)break;
     data.set([t.x,t.y,t.dx,t.dy,1/t.w,t.amp,t.spin,t.age],count++*8);
   }
 }
 return {push,update,data,get count(){return count}};
}
export function pressureHeight(field,x,y){
 let z=0;
 for(let i=0;i<(field?.count||0)*8;i+=8){
   const a=field.data,u=x-a[i],v=y-a[i+1],dx=a[i+2],dy=a[i+3];
   const t=Math.max(0,Math.min(1,(u*dx+v*dy)/Math.max(1,dx*dx+dy*dy)));
   const r2=((u-t*dx)**2+(v-t*dy)**2)*a[i+4]**2;
   if(r2<12)z+=a[i+5]*(r2-1)*Math.exp(-r2);
 }
 return z/(1+Math.abs(z)*.52);
}
export const pressureShader=`
uniform int pressureCount;
uniform vec4 pressureTracks[12];
vec4 seaPressure(vec2 p){
 float z=0.,foam=0.;
 vec2 grad=vec2(0.);
 for(int i=0;i<6;i++){
   if(i>=pressureCount)break;
   vec4 line=pressureTracks[i*2], k=pressureTracks[i*2+1];
   vec2 v=p-line.xy;
   v-=line.zw*clamp(dot(v,line.zw)/max(1.,dot(line.zw,line.zw)),0.,1.);
   float r2=dot(v,v)*k.x*k.x;
   if(r2>12.)continue;
   float amp=k.y*exp(-r2);
   z+=amp*(r2-1.);
   grad+=amp*(2.-r2)*2.*k.x*k.x*v;
   float angle=atan(v.y,v.x+.0001)*k.z;
   float rib=.58+.42*sin(3.*angle+9.*sqrt(r2)-k.w*7.);
   foam+=amp*min(1.,r2)*rib;
 }
 float s=1./(1.+.52*abs(z));
 return vec4(z*s,grad*s*s,min(1.,foam));
}`;
