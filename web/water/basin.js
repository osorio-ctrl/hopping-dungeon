import {columns} from './sph.js';
// SI units. Cell-centred depth, bed elevation and ice equivalent; velocities
// live on the east and north faces. No negative-depth repair that creates water.
export const gravity=9.81;
export class Basin {
 constructor(nx,ny,dx,dy=dx){
   this.nx=nx;this.ny=ny;this.dx=dx;this.dy=dy;this.area=dx*dy;
   const size=nx*ny;
   for(const key of ['bed','h','ice','u','v','qx','qy','out','foam','drag','head'])
     this[key]=new Float64Array(size);
   this.fluid=columns(size);
   this.low=0;this.high=size;
 }
 add(i,m3,u=0,v=0){
   const {h,area}=this,dh=Math.max(-h[i],m3/area);
   h[i]+=dh;
   if(dh>0){
     const t=dh/h[i];
     this.u[i]+=(u-this.u[i])*t;this.v[i]+=(v-this.v[i])*t;
     this.foam[i]=Math.min(1,this.foam[i]+t*Math.hypot(u,v)*.07);
   }
   return dh*area;
 }
 volume(){
   let sum=0;
   for(let i=0;i<this.h.length;i++)sum+=this.h[i]+this.ice[i];
   return sum*this.area;
 }
 // A donor can send its entire inventory to several neighbours in one
 // step. Scale all of its outgoing faces together before applying transfers.
 step(dt,ax=0,ay=0,drop=null){
   const {nx,dx,dy,bed,h,ice,u,v,qx,qy,out,drag,foam,head,low,high}=this;
   const fade=Math.exp(-.72*dt),decay=Math.exp(-1.04*dt);
   const face=(i,j,vel,flux,d,a)=>{
     if(!(h[i]+h[j]>1e-6)||!Number.isFinite(head[i]+head[j])){vel[i]=flux[i]=0;return}
     const dh=this.fluid.head[i]-this.fluid.head[j]+(this.pressure?this.pressure[i]-this.pressure[j]:0);
     const visc=vel===u?this.fluid.du[i]:this.fluid.dv[i];
     let speed=(vel[i]+dt*(gravity*dh/d+a+1.8*visc))*fade/(1+dt*(drag[i]+drag[j]));
     // Hydrostatic reconstruction at a sill. An uphill dry neighbour
     // remains dry until the free surface reaches the crest.
     if(this.rapid&&dh*speed>0){
       const fall=Math.sign(dh)*(bed[i]+ice[i]-bed[j]-ice[j]);
       if(fall>.001){
         const wet=dh>0?h[j]:h[i];
         const accelerated=Math.sqrt(2*gravity*Math.min(Math.abs(dh),fall))*1.8;
         speed=Math.sign(dh)*Math.max(Math.abs(speed),accelerated/(1+wet*3+drag[i]+drag[j]));
       }
     }
     const donor=speed>0?i:j;
     const depth=head[donor]-Math.max(bed[i]+ice[i],bed[j]+ice[j]);
     if(!(depth>0)){vel[i]=flux[i]=0;return}
     const limit=Math.min(.45*d/dt,this.rapid?14:Math.sqrt(2*gravity*(Math.abs(dh)+depth))+.5);
     vel[i]=Math.max(-limit,Math.min(limit,speed));
     flux[i]=vel[i]*depth*dt/d;
     out[donor]+=Math.abs(flux[i]);
   };
   const left=this.left||0,right=this.right??nx;
   out.fill(0,low,high);
   for(let row=low;row<high;row+=nx)for(let i=row+left;i<row+right;i++)head[i]=bed[i]+ice[i]+h[i];
   this.fluid.solve(nx,h,head,u,v,dt,dx,dy,low,high,left,right);
   for(let row=low;row<high;row+=nx)for(let i=row+left;i<row+right;i++){
     if(i<row+right-1)face(i,i+1,u,qx,dx,ax);
     if(i+nx<high)face(i,i+nx,v,qy,dy,ay);
   }
   for(let row=low;row<high;row+=nx)for(let i=row+left;i<row+right;i++)out[i]=out[i]>h[i]?h[i]/out[i]:1;
   const transfer=(i,j,q,sx,sy)=>{
     if(!q)return;
     const from=q>0?i:j,to=q>0?j:i;
     const dh=Math.min(h[from],Math.abs(q)*out[from]);
     if(!dh)return;
     h[from]-=dh;
     const fall=bed[from]+ice[from]-head[to];
     if(drop&&fall>1.1*dx&&drop(from,to,dh*this.area,sx,sy,fall))return;
     h[to]+=dh;
     foam[to]=Math.min(1,foam[to]+Math.min(1,dh/h[to])*(.09* Math.max(0,fall)+.3*foam[from]));
   };
   for(let row=low;row<high;row+=nx)for(let i=row+left;i<row+right;i++){
     foam[i]*=decay;
     if(i<row+right-1&&qx[i])transfer(i,i+1,qx[i],u[i],0);
     if(i+nx<high&&qy[i])transfer(i,i+nx,qy[i],0,v[i]);
   }
 }
}

// Cross section of an elliptical body below a horizontal water plane.
// The difference of consecutive samples gives actual displaced volume.
export function submerged(height,halfWidth,halfDepth,length){
 const t=Math.max(-1,Math.min(1,-height/halfDepth));
 return halfWidth*halfDepth*length*(Math.acos(-t)+t*Math.sqrt(1-t*t));
}

// The available energy is bounded by the intercepted kinetic energy.
// Returned speed and ejected volume both vanish at zero approach speed.
export function entry(displaced,normalSpeed,grazing=0){
 const speed=Math.max(0,normalSpeed);
 const energy=.5*Math.max(0,displaced)*(speed*speed+.08*grazing*grazing);
 const volume=Math.max(0,displaced)*.095;
 const launch=volume&&speed?Math.sqrt(.52*energy/volume):0;
 return {volume:launch?volume:0,launch,height:launch*launch/(2*gravity)};
}
