// Fluid-Sim / Leviatham kernels, SI distances, density in spacing units.
// Sebastian Lague, MIT. See LICENSE-Lague.txt.
const H=1.85,K2=15/(2*Math.PI*H**3),K3=2*K2,K6=315/(64*Math.PI*H**3);
const {sqrt,max,min,floor}=Math;
const hash=(x,y,z)=>(x*73856093^y*19349663^z*83492791)&32767;

// Dynamic grid for free flight. A surface layer can instead use bounded
// offsets from its rest lattice, avoiding a 27-bucket search per sample.
export class SPH {
 constructor(capacity){
   this.capacity=capacity;
   for(const name of ['x','y','z','u','v','w','ax','ay','az','rho','near','mass'])
     this[name]=new Float32Array(capacity);
   this.mass.fill(1);
   this.first=new Int32Array(32768);
   this.next=new Int32Array(capacity);
   this.pairs=new Uint32Array(capacity*12);
   this.dist=new Float32Array(capacity*6);
 }
 pair(i,j){
   const x=this.x[i]-this.x[j],y=this.y[i]-this.y[j],z=this.z[i]-this.z[j];
   const d2=x*x+y*y+z*z;
   if(d2>=this.radius*this.radius)return;
   const d=sqrt(d2),q=1-d/this.radius,a=K2*q*q,b=K3*q*q*q;
   this.rho[i]+=a*this.mass[j];this.rho[j]+=a*this.mass[i];
   this.near[i]+=b*this.mass[j];this.near[j]+=b*this.mass[i];
   const k=this.count++;
   if(k===this.dist.length){
     const p=new Uint32Array(k*4),l=new Float32Array(k*2);
     p.set(this.pairs);l.set(this.dist);this.pairs=p;this.dist=l;
   }
   this.pairs[k*2]=i;this.pairs[k*2+1]=j;this.dist[k]=d;
 }
 solve(n,radius,stiffness,stride=0){
   const {first,next,mass,x,y,z,u,v,w,rho,near,ax,ay,az}=this;
   this.radius=radius;this.count=0;
   if(!stride)first.fill(-1);
   for(let i=0;i<n;i++){
     rho[i]=K2*mass[i];near[i]=K3*mass[i];ax[i]=ay[i]=az[i]=0;
     if(!mass[i])continue;
     if(stride){
       // Horizontal displacement is capped at .07 spacings per side.
       const col=i%stride;
       if(col&&mass[i-1])this.pair(i,i-1);
       if(i>=stride){
         if(mass[i-stride])this.pair(i,i-stride);
         if(col&&mass[i-stride-1])this.pair(i,i-stride-1);
         if(col<stride-1&&mass[i-stride+1])this.pair(i,i-stride+1);
       }
     }else{
       const a=floor(x[i]/radius),b=floor(y[i]/radius),c=floor(z[i]/radius);
       for(let l=a-1;l<=a+1;l++)for(let m=b-1;m<=b+1;m++)for(let r=c-1;r<=c+1;r++)
         for(let j=first[hash(l,m,r)];j>=0;j=next[j]){
           if(floor(x[j]/radius)===l&&floor(y[j]/radius)===m&&floor(z[j]/radius)===r)this.pair(i,j);
         }
       const h=hash(a,b,c);next[i]=first[h];first[h]=i;
     }
   }
   const {pairs,dist,count}=this;
   for(let k=0;k<count;k++){
     const i=pairs[2*k],j=pairs[2*k+1],d=dist[k],q=1-d/radius;
     const P=.5*(max(-.025,rho[i]-.82)+max(-.025,rho[j]-.82));
     const NP=.5*(near[i]+near[j]);
     const force=stiffness/H*(2*K2*q*P/(rho[i]*rho[j])+3*K3*q*q*.09*NP/(near[i]*near[j]));
     const viscosity=9*K6*(1-d*d/(radius*radius))**3;
     const f=force/max(.00001,d);
     const fx=(d?(x[i]-x[j])*f:force)+(u[j]-u[i])*viscosity;
     const fy=(y[i]-y[j])*f+(v[j]-v[i])*viscosity;
     // In the surface layer the bulk below supplies restoring pressure.
     const fz=(z[i]-z[j])*(stride?f-2650*K2*q*q:f)+(w[j]-w[i])*viscosity;
     ax[i]+=fx*mass[j];ay[i]+=fy*mass[j];az[i]+=fz*mass[j];
     ax[j]-=fx*mass[i];ay[j]-=fy*mass[i];az[j]-=fz*mass[i];
   }
 }
}

// Depth-integrated, remeshed columns. Density is the mass per unit
// horizontal area. Reconstruct pressure relative to the local free surface
// so a level lake over uneven ground stays at rest. Only wet pairs couple.
// Support in cell coordinates follows the aspect ratio of each channel.

export function columns(n){
 const head=new Float64Array(n),weight=new Float64Array(n);
 const du=new Float64Array(n),dv=new Float64Array(n);
 const px=new Float32Array(n),py=new Float32Array(n);
 function solve(nx,depth,level,u,v,dt,dx,dy,low=0,high=n,left=0,right=nx){
   const pair=(i,j,ix,iy)=>{
     // Predict the parcel centroids from the face velocities. Transport
     // remaps mass after the pressure step, so offsets last one substep.

     if(!(depth[i]>1e-5&&depth[j]>1e-5)||!Number.isFinite(level[i]+level[j]))return;
     const d=sqrt((ix+px[j]-px[i])**2+(iy+py[j]-py[i])**2);
     const q=max(0,1-d/H);
     const coverage=2*min(depth[i],depth[j])/(depth[i]+depth[j]);
     const a=coverage*(K2*q*q+.09*K3*q*q*q);
     weight[i]+=a;weight[j]+=a;
     const dh=a*(level[j]-level[i]);
     head[i]+=dh;head[j]-=dh;
     const b=coverage*K6*(q*(2-q))**3;
     const x=b*(u[j]-u[i]),y=b*(v[j]-v[i]);
     du[i]+=x;du[j]-=x;dv[i]+=y;dv[j]-=y;
   };
   for(let row=low;row<high;row+=nx)for(let i=row+left;i<row+right;i++){
     // Limit displacement so the compact stencil never misses a pair.
     const l=i>row+left?u[i-1]:0,b=i>=low+nx?v[i-nx]:0;
     px[i]=min(.07,max(-.07,.25*dt*(u[i]+l)/dx));
     py[i]=min(.07,max(-.07,.25*dt*(v[i]+b)/dy));
     head[i]=du[i]=dv[i]=0;weight[i]=K2+.09*K3;
   }
   for(let row=low;row<high;row+=nx)for(let i=row+left;i<row+right;i++){
     if(!(depth[i]>1e-5))continue;
     if(i+1<row+right)pair(i,i+1,1,0);
     if(i+nx<high){
       pair(i,i+nx,0,1);
       if(i+1<row+right&&depth[i+1]>0&&depth[i+nx]>0)pair(i,i+nx+1,1,1);
       if(i>row+left&&depth[i-1]>0&&depth[i+nx]>0)pair(i,i+nx-1,-1,1);
     }
   }
   for(let row=low;row<high;row+=nx)for(let i=row+left;i<row+right;i++)
     head[i]=level[i]+head[i]/weight[i];
 }
 return {solve,head,du,dv};
}
