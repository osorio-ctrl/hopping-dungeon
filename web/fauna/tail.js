// The plume is one centreline, even when it carries two outer streamers.
// Keep voxel coordinates until the model has been normalised by wingspan.
const {min,max,ceil,hypot,sin,cos,atan2,exp}=Math;
const clamp=(v,a,b)=>min(b,max(a,v));
export function tailRig(g,extent){
 const first=g.joints.findIndex(j=>j.name==='fan');
 if(first<0)return;
 const pivot=g.joints[first];
 let end=pivot.y,z=0,n=0;
 for(const c of g.cells.values())if(c.bone===first){
   if(c.p[1]<end){end=c.p[1];z=n=0}
   if(c.p[1]===end){z+=c.p[2];n++}
 }
 const span=pivot.y-end;
 if(span<8)return;
 const count=ceil(span/2),stride=span/count,rise=(z/n-pivot.z)/count;
 const ids=[first];
 for(let i=1;i<=count;i++)
   ids.push(g.joint('rectrix',ids[i-1],0,pivot.y-i*stride,pivot.z+i*rise));
 const length=hypot(stride,rise);
 return {ids,start:pivot.y,stride,ds:length/extent,slope:atan2(rise,stride)};
}

// Re-express the previous path in the moving bird's frame. As in Leviatham,
// each link is pulled by its predecessor and projected to its rest length.
// Heading uses the globe's clockwise bearing. In the viewer it excludes
// camera rotation. Small substeps keep a sharp turn from folding the fan.
export function followTail(rig,q,a,h,buf,base,floor){
 const {ids,ds,slope}=rig.tail,root=rig.joints[ids[0]],n=ids.length;
 const bearing=a.heading??0,pitch=a.pitch||0,roll=q.angle[0];
 const anchor=k=>buf[k]*root.x+buf[k+1]*root.y+buf[k+2]*root.z+buf[k+3];
 const x=anchor(base),y=anchor(base+4),z=anchor(base+8);
 // The perch posture counterbalances the upright chest. Keep tips clear
 // of the ground even on the long fork of a scissor-tailed flycatcher.
 const rest=slope-q.twist[0]*(1-q.fold)-.045*q.fold;
 const low=a.dry&&Number.isFinite(floor)?floor+1.12*ds:-Infinity;
 const aim=max(rest,Math.asin(clamp((low-z)/((n-1)*ds),-.85,.85)));
 let path=q.trail;
 if(!path||path.p.length!==3*n){
   const p=new Float64Array(n*3),bank=new Float64Array(n).fill(roll);
   for(let i=0;i<n;i++){
     p[i*3]=x;p[i*3+1]=y-i*ds*cos(aim);p[i*3+2]=z+i*ds*sin(aim);
   }
   path=q.trail={p,bank,bearing,pitch};
 }
 const {p,bank}=path;
 const steps=ceil(h*120),dt=steps?h/steps:0;
 const delta=bearing-path.bearing;
 const turn=steps?atan2(sin(delta),cos(delta))/steps:0;
 const climb=steps?(pitch-path.pitch)/steps:0;
 const ct=cos(turn),st=sin(turn),cp=cos(climb),sp=sin(climb);
 const dx=steps?(x-p[0])/steps:0,dy=steps?(y-p[1])/steps:0,dz=steps?(z-p[2])/steps:0;
 // Travel measured in span units. The perch has slower damping and retains
 // motion from actual turns and hops without generating a looping tail beat.
 const advance=dt*(.24+.86*min(1.4,q.effort))*(1-.57*q.fold);
 const relax=1-exp(-dt*(3.7+q.fold*2)),lag=1-exp(-dt*(18+q.effort*14));
 for(let k=0;k<steps;k++){
   const ox=p[0],oy=p[1],oz=p[2];
   p[0]+=dx;p[1]+=dy;p[2]+=dz;bank[0]=roll;
   let lx=0,lz=sin(aim);
   for(let i=1;i<n;i++){
     const j=i*3;
     const u=p[j]-ox,v=p[j+1]-oy,w=p[j+2]-oz;
     const f=st*u+ct*v;
     const rx=ox+ct*u-st*v-p[j-3];
     const ry=oy+cp*f+sp*w-advance-p[j-2];
     const rz=oz+cp*w-sp*f+advance*sin(aim)-p[j-1];
     const r=max(1e-8,hypot(rx,ry,rz));
     const limit=i===1?.25:.17;
     lx=clamp(clamp(rx/r*(1-relax),lx-limit,lx+limit),-.82,.82);
     lz=clamp(clamp(rz/r+(sin(aim)-rz/r)*relax,lz-limit,lz+limit),-.78,.78);
     lz=max(lz,clamp((low-p[j-1])/ds,-1,.8));
     lx=clamp(lx,-Math.sqrt(.94-lz*lz),Math.sqrt(.94-lz*lz));
     p[j]=p[j-3]+ds*lx;
     p[j+1]=p[j-2]-ds*Math.sqrt(max(0,1-lx*lx-lz*lz));
     p[j+2]=p[j-1]+ds*lz;
     bank[i]+=(bank[i-1]-bank[i])*lag;
   }
 }
 if(steps){path.bearing=bearing;path.pitch=pitch}
 // Orient each cross-section with the local tangent. Correct for the
 // original slope so a tapered macaw tail keeps its stepped silhouette.
 const cs=cos(slope),ss=sin(slope);
 for(let i=0;i<n;i++){
   const j=3*i,k=3*max(0,i-1),l=3*min(n-1,i+1);
   let fx=p[k]-p[l],fy=p[k+1]-p[l+1],fz=p[k+2]-p[l+2];
   const r=hypot(fx,fy,fz),flat=hypot(fx,fy);
   const sx=fy/flat,sy=-fx/flat;
   fx/=r;fy/=r;fz/=r;
   const c=cos(bank[i]),s=sin(bank[i]),joint=rig.joints[ids[i]];
   const b=base+12*ids[i];
   for(let row=0;row<3;row++){
     const side=row===0?sx:row===1?sy:0;
     const up=row===0?sy*fz:row===1?-sx*fz:flat/r;
     const f=row===0?fx:row===1?fy:fz;
     const normal=side*s+up*c,o=b+row*4;
     buf[o]=side*c-up*s;
     buf[o+1]=cs*f+ss*normal;
     buf[o+2]=-ss*f+cs*normal;
     buf[o+3]=p[j+row]-buf[o+1]*joint.y-buf[o+2]*joint.z;
   }
 }
}
