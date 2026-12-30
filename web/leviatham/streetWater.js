import {SPH} from '../water/sph.js';

const {min,max,abs,hypot,floor,round}=Math;
const spacing=.34,dt=1/60,limit=1560;
const side=81,mid=40,cell=2.5,total=side*side;
const clamp=(x,a,b)=>max(a,min(b,x));

// Local refinement of the dorsal solution. Parent parcels retain ownership
// of water volume; these samples carry surface momentum and contact detail
// only. Nothing is added to the spring or removed from its mass ledger.
export function streetWater(streets){
 const fine=new SPH(limit),age=new Float32Array(limit),froth=new Float32Array(limit);
 const {x,y,z,u,v,w}=fine;
 const weight=new Float32Array(total),level=new Float32Array(total);
 const ux=new Float32Array(total),uz=new Float32Array(total);
 const stats={particles:0,impacts:0,blocked:0,emitted:0,river:0};
 let count=0,cx=0,cz=0,focus,phase=0,carry=0,lastX,lastZ;
 const fields=[x,y,z,u,v,w,age,froth];
 function remove(i){
   count--;
   for(const a of fields)a[i]=a[count];
 }
 function put(a,b,c,U,V,W){
   if(count===limit||!Number.isFinite(a+b+c+U+V+W))return;
   const room=streets.sample(a,c,b-.14,.14,.14);
   if(!Number.isFinite(room.height)||b<room.height-.06||b+.14>room.ceiling)return;
   x[count]=a;y[count]=max(b,room.height+.14);z[count]=c;
   u[count]=U;v[count]=V;w[count]=W;
   age[count]=froth[count]=0;count++;stats.emitted++;
 }
 // Rasterise a compact, normalised kernel at the current chart position.
 // Its level is the surface of the original 30 m parcels, not their radius.
 function gather(water){
   cx=round(focus.x/cell)*cell;cz=round(focus.z/cell)*cell;
   weight.fill(0);level.fill(0);ux.fill(0);uz.fill(0);
   for(let k=0;k<water.n;k++){
     const a=water.x[k]-cx,b=water.y[k],c=water.z[k]-cz;
     if(abs(a)>136||abs(c)>136||b<1080||b>focus.y+34)continue;
     const i0=mid+a/cell,j0=mid+c/cell;
     for(let j=max(0,Math.ceil(j0-14));j<=min(side-1,j0+14);j++){
       const row=j*side,d=(j-j0)**2;
       for(let i=max(0,Math.ceil(i0-14));i<=min(side-1,i0+14);i++){
         const f=1-(d+(i-i0)**2)/196;
         if(f<=0)continue;
         const h=f*f,index=row+i;
         weight[index]+=h;level[index]+=(b+1)*h;
         ux[index]+=water.u[k]*h;uz[index]+=water.w[k]*h;
       }
     }
   }
 }
 // Feed only exposed, wet pavement. An interior can fill through an opening,
 // but cannot receive a source on the other side of a wall or a roof.
 // Each active source feeds adjacent rows perpendicular to the incoming
 // velocity, so impacts reach a wall as a front instead of isolated drops.
 function emit(){
   if(count>=limit)return;
   for(let t=0;t<24;t++){
     const id=phase++%289;
     const a=cx+((id*13%17)-8)*cell,c=cz+((floor(id/17)*11%17)-8)*cell;
     const i=mid+round((a-cx)/cell)+side*(mid+round((c-cz)/cell));
     if(weight[i]<.075||level[i]/weight[i]<focus.y-8)continue;
     const U=ux[i]/weight[i],W=uz[i]/weight[i],speed=hypot(U,W);
     const du=speed>.01?U/speed:1,dw=speed>.01?W/speed:0;
     const k=min(.4,7/max(1,speed)),before=count;
     for(let m=-7;m<=7;m++){
       const X=a-m*spacing*dw,Z=c+m*spacing*du;
       const j=mid+round((X-cx)/cell)+side*(mid+round((Z-cz)/cell));
       if(weight[j]<.075)continue;
       const h=level[j]/weight[j];
       if(h<focus.y-7||h>focus.y+12)continue;
       const room=streets.sample(X,Z,focus.y,.16,.16);
       if(!Number.isFinite(room.height)||room.ceiling<Infinity||h<room.height+.08||
          h-room.height>9||streets.homes?.room(X,Z,room.height+.3))continue;
       put(X,room.height+min(.65,h-room.height),Z,k*U,-.55,k*W);
     }
     if(count>before)return;
   }
 }
 // In the comoving frame, resolve both tangential sweeps before the vertical
 // constraint. No projection to the roof of an obstacle after an impact.
 function step(gx=0,gz=0,gy=-9.81){
   if(!count)return;
   fine.solve(count,spacing*1.85,65);
   for(let i=count-1;i>=0;i--){
     age[i]+=dt;
     if(age[i]>3.6||abs(x[i]-focus.x)>28||abs(z[i]-focus.z)>28||y[i]<focus.y-14){
       remove(i);continue;
     }
     u[i]=clamp(u[i]+(fine.ax[i]+gx)*dt,-10,10);
     v[i]=clamp(v[i]+(fine.ay[i]+gy)*dt,-14,8);
     w[i]=clamp(w[i]+(fine.az[i]+gz)*dt,-10,10);
     froth[i]*=.962;
     let hit=0;
     for(let axis=0;axis<2;axis++){
       const pos=axis?z:x,speed=axis?w:u;
       if(abs(speed[i])<.003)continue;
       const old=pos[i];
       pos[i]+=speed[i]*dt;
       const r=streets.sample(x[i],z[i],y[i]-.14,.14,.14);
       if(!Number.isFinite(r.height)||r.height>y[i]-.085||y[i]+.14>r.ceiling){
         pos[i]=old;hit=max(hit,abs(speed[i]));speed[i]*=-.27;stats.blocked++;
       }
     }
     const r=streets.sample(x[i],z[i],y[i]-.14,.14,.14);
     if(!Number.isFinite(r.height)||r.height>y[i]+.1||r.ceiling<r.height+.28){remove(i);continue}
     y[i]+=dt*v[i];
     if(y[i]<r.height+.14){
       hit=max(hit,-v[i]);y[i]=r.height+.14;
       v[i]=max(0,-v[i]*.16);u[i]*=.985;w[i]*=.985;
     }
     if(y[i]>r.ceiling-.14){y[i]=r.ceiling-.14;v[i]=min(0,v[i])}
     if(hit>1.1){
       stats.impacts++;froth[i]=min(1,hit*.18);
       v[i]=max(v[i],min(2.8,hit*.33));
     }
   }
   stats.particles=count;
 }
 function update(q,water,elapsed,gx,gz,gy){
   if(!q||!Number.isFinite(q.x+q.y+q.z)){focus=null;count=carry=stats.particles=0;return}
   if(!focus||hypot(lastX-q.x,lastZ-q.z)>26)count=carry=0;
   focus=q;lastX=q.x;lastZ=q.z;
   gather(water);
   carry=min(.075,carry+elapsed);
   while(carry+1e-9>=dt){emit();step(gx,gz,gy);carry-=dt}
   // Reject isolated spray overhead. Require a connected column from
   // the floor, or a splash at head height would start a swim.
   let layers=0;
   for(let i=0;i<count;i++)if(abs(x[i]-q.x)<.7&&abs(z[i]-q.z)<.7&&abs(v[i])<1){
     const layer=floor((y[i]-q.y)/spacing);
     if(layer>=0&&layer<30)layers|=1<<layer;
   }
   let depth=0;
   while(layers&1){depth+=spacing;layers>>>=1}
   q.flood=depth;
 }
 function draw(write){
   if(!focus)return;
   stats.river=0;
   // Resample the Thames BELOW the raised road. Never inflate a river
   // sample through a bridge or use a roof as a water surface.
   for(let j=0;j<side;j++)for(let i=0;i<side;i++){
     const k=i+side*j;
     if(weight[k]<.075)continue;
     const a=cx+(i-mid)*cell,c=cz+(j-mid)*cell,h=level[k]/weight[k];
     if(h>1120||h<1097||streets.riverBlocked?.(a,h,c))continue;
     write(a,h-1.9,c,2.52,0);stats.river++;
   }
   for(let i=0;i<count;i++){
     const radius=.295*min(1,(3.6-age[i])*3);
     if(radius>.015)write(x[i],y[i],z[i],radius,froth[i]);
   }
 }
 return {update,draw,stats,put,step,fine,get count(){return count},get focus(){return focus}};
}
