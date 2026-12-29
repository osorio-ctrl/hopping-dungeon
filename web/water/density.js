// Position based fluid projection. A compact poly6 kernel in units of
// the support radius. Each pair contributes opposite position corrections.
// Only positive density error is projected; sparse spray is free to separate.
const key=(x,y,z)=>x+4096*(y+4096*z);
export function project(drops,dt,radius=.34,iterations=2){
 const buckets=new Map(),pairs=[],active=[];
 const inv=1/radius;
 for(const p of drops){
   if(!(p.m3>0)||p.owner||p.bounces||p.age<p.delay)continue;
   active.push(p);
   p.px=(p.x+p.u*dt)*inv;p.py=(p.y+p.v*dt)*inv;p.pz=(p.z+p.w*dt)*inv;
   const k=key(Math.floor(p.px),Math.floor(p.py),Math.floor(p.pz));
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let l=-1;l<=1;l++){
     const list=buckets.get(k+key(i,j,l));
     if(!list)continue;
     for(const b of list){
       if((p.px-b.px)**2+(p.py-b.py)**2+(p.pz-b.pz)**2<1.15)pairs.push(p,b);
     }
   }
   if(!buckets.has(k))buckets.set(k,[]);
   buckets.get(k).push(p);
 }
 if(!pairs.length)return;
 const rest=3.6;
 for(let it=0;it<iterations;it++){
   for(const a of active){a.rho=1;a.gx=a.gy=a.gz=a.g2=a.dx=a.dy=a.dz=0}
   for(let k=0;k<pairs.length;k+=2){
     const a=pairs[k],b=pairs[k+1],x=a.px-b.px,y=a.py-b.py,z=a.pz-b.pz;
     const d=x*x+y*y+z*z,s=Math.max(0,1-d),g=-6*s*s/rest;
     a.rho+=s*s*s;b.rho+=s*s*s;
     a.gx+=g*x;a.gy+=g*y;a.gz+=g*z;b.gx-=g*x;b.gy-=g*y;b.gz-=g*z;
     a.g2+=g*g*d;b.g2+=g*g*d;
   }
   for(const a of active)a.lambda=-Math.max(0,a.rho/rest-1)/(.25+a.g2+a.gx*a.gx+a.gy*a.gy+a.gz*a.gz);
   for(let k=0;k<pairs.length;k+=2){
     const a=pairs[k],b=pairs[k+1],x=a.px-b.px,y=a.py-b.py,z=a.pz-b.pz;
     const s=Math.max(0,1-x*x-y*y-z*z);
     const w=-6*s*s*(a.lambda+b.lambda-.002*s**4)/rest;
     a.dx+=w*x;a.dy+=w*y;a.dz+=w*z;b.dx-=w*x;b.dy-=w*y;b.dz-=w*z;
   }
   for(const a of active){
     const k=Math.min(1,.046/(Math.sqrt(a.dx*a.dx+a.dy*a.dy+a.dz*a.dz)||1));
     a.px+=a.dx*k;a.py+=a.dy*k;a.pz+=a.dz*k;
     a.u+=a.dx*k*radius/dt;a.v+=a.dy*k*radius/dt;a.w+=a.dz*k*radius/dt;
     a.dx=a.dy=a.dz=0;
   }
 }
}
