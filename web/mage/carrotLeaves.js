import {clamp} from '../world.js';
import {offset} from '../magic/coordinates.js';
const {sin,cos,hypot,ceil,min,max}=Math;
export const stalks=11;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const project=(frame,d)=>frame.map(v=>dot(v,d));
export const pivot=.4;

// Two bending degrees of freedom per petiole. Local frames are shared by
// the renderer, cut tests and the moving arrow socket until the next step.
export function flex(a,frame,air,dt){
 if(!(dt>0))return;
 const leaves=a.leaves??=Array.from({length:stalks},()=>({x:0,y:0,u:0,v:0}));
 const wind=project(frame,[air?.u||0,air?.v||0,air?.w||0]);
 const v=[a.vx||0,a.vy||0,a.vz||0];
 const prev=a.lastVelocity||v,axis=frame[2],up=a.lastAxis||axis;
 const inertia=project(frame,v.map((x,i)=>clamp((prev[i]-x)/dt,-48,48)
   +clamp((up[i]-axis[i])*36/dt,-24,24)-(i===2?9.81:0)));
 a.lastVelocity=v;a.lastAxis=axis;
 const load=a.leafLoad;delete a.leafLoad;
 const n=ceil(dt*90),h=dt/n;
 for(let j=0;j<stalks;j++){
   const b=leaves[j],omega=5.8+1.5*cos(j*4.2);
   const phase=(a.leafTime||0)*(1.5+.4*sin(j))+j*2.4;
   const gust=.78+.22*sin(phase)+.15*sin(phase*2.6);
   const x=sin(j*2.4)*j*.067,y=cos(j*2.4)*j*.067;
   let tx=wind[0]*.019*gust+(inertia[0]-x*inertia[2])*.005;
   let ty=wind[1]*.019*gust+(inertia[1]-y*inertia[2])*.005;
   // Only the selected stalk receives the moment about its own base.
   if(j===load?.stalk){
     const f=project(frame,load.dir),[u,v,z]=load.b;
     tx+=load.force*((z-pivot)*f[0]-u*f[2])*.136;
     ty+=load.force*((z-pivot)*f[1]-v*f[2])*.136;
   }
   const scale=min(1,.84/max(.001,hypot(tx,ty)));
   for(let i=0;i<n;i++){
     b.u+=((scale*tx-b.x)*omega*omega-1.22*omega*b.u)*h;
     b.v+=((scale*ty-b.y)*omega*omega-1.22*omega*b.v)*h;
     b.x+=h*b.u;b.y+=h*b.v;
   }
   const l=hypot(b.x,b.y),u=l?b.x/l:0,v=l?b.y/l:0,s=sin(l),c=cos(l),k=1-c;
   const axis=(x,y,z)=>frame[0].map((f,i)=>f*x+frame[1][i]*y+frame[2][i]*z);
   b.frame=[axis(1-k*u*u,-k*u*v,-u*s),axis(-k*u*v,1-k*v*v,-v*s),axis(u*s,v*s,c)];
   b.base=frame[2].map((x,i)=>pivot*(x-b.frame[2][i]));
 }
 a.leafTime=(a.leafTime||0)+dt;
}
export function loadLeaf(target,q,force){
 if(target?.stalk==null||target.stalk<0)return;
 const p=target.point();if(!p)return;
 const d=[...offset(p,q),q.z+1.35-p.z],r=max(.01,hypot(...d));
 target.carrot.leafLoad={stalk:target.stalk,b:target.b,dir:d.map(x=>x/r),force};
}
