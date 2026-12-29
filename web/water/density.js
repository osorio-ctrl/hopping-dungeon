import {SPH} from './sph.js';
let fluid=new SPH(256);
const active=[];
// Variable volume parcels. Predict positions for density, then integrate
// equal and opposite impulses. The caller owns gravity and collisions.
export function project(drops,dt,radius=.34,iterations=2,bound=false){
 if(!(dt>0&&radius>0)||drops.length<2)return;
 if(drops.length>fluid.capacity)fluid=new SPH(2*drops.length);
 const {x,y,z,u,v,w,ax,ay,az,mass}=fluid;
 active.length=0;
 let total=0;
 for(const p of drops){
   if(!(p.m3>0)||(!bound&&p.owner)||p.bounces||(p.owner?.age??p.age)<p.delay)continue;
   active.push(p);total+=p.m3;
 }
 const n=active.length;
 if(n<2)return;
 const step=dt/iterations;
 for(let it=0;it<iterations;it++){
   for(let i=0;i<n;i++){
     const p=active[i];
     mass[i]=Math.max(.0001,p.m3*n/total);
     u[i]=p.u;v[i]=p.v;w[i]=p.w;
     x[i]=p.x+dt*p.u;y[i]=p.y+dt*p.v;z[i]=p.z+dt*p.w;
   }
   fluid.solve(n,radius,Math.min(4600,radius*175));
   let maxA=0;
   for(let i=0;i<n;i++)maxA=Math.max(maxA,ax[i]**2+ay[i]**2+az[i]**2);
   const scale=step*Math.min(1,.11*radius/(dt*dt*Math.sqrt(maxA)||1e-12));
   for(let i=0;i<n;i++){
     const p=active[i];
     p.u+=scale*ax[i];p.v+=scale*ay[i];p.w+=scale*az[i];
   }
 }
}
