// Local east / north / up in metres. Regularised vortex filaments produce a
// velocity anywhere in space, including where there are no visible tracers.

export function velocity(x,y,z,air,sources){
  let u=(air?.u||0)*.32,v=(air?.v||0)*.32,w=(air?.w||0)*.22;
  for(const s of sources){
    const a=x-s.x,b=y-s.y,c=z-s.z,r=s.r;
    if(a*a+b*b+c*c>36*r*r)continue;
    const axial=a*s.ax+b*s.ay+c*s.az;
    const d2=Math.max(0,a*a+b*b+c*c-axial*axial);
    const f=s.spin*r/(d2+.25*r*r)/(1+axial*axial/(r*r*4));
    const radial=s.pulse/Math.sqrt(.06+d2+axial*axial)*Math.exp(-d2/(r*r)-axial*axial/(4*r*r));
    const jet=s.jet*Math.exp(-d2/(r*r)-axial*axial/(6*r*r));
    u+=(s.ay*c-s.az*b)*f+a*radial+s.ax*jet;
    v+=(s.az*a-s.ax*c)*f+b*radial+s.ay*jet;
    w+=(s.ax*b-s.ay*a)*f+c*radial+s.az*jet;
  }
  return [u,v,w];
}

// Pairwise short-range pressure, capillary cohesion and viscosity. Equal
// and opposite changes conserve momentum before external forces are applied.
function pair(a,b,h,h2,dt){
  const x=a.x-b.x,y=a.y-b.y,z=a.z-b.z;
  const rr=x*x+y*y+z*z;
  if(rr>=h2||rr<1e-10)return;
  const d=Math.sqrt(rr),q=1-d/h;
  const pressure=dt*q*(355*q-43)/d,viscosity=Math.min(.12,dt*4*q);
  const u=x*pressure+(b.u-a.u)*viscosity;
  const v=y*pressure+(b.v-a.v)*viscosity;
  const w=z*pressure+(b.w-a.w)*viscosity;
  a.u+=u;a.v+=v;a.w+=w;b.u-=u;b.v-=v;b.w-=w;
}
export function liquid(particles,h,dt){
  const h2=h*h;
  for(let i=0;i<particles.length;i++){
    const a=particles[i];
    for(let j=i+1;j<particles.length;j++){
      pair(a,particles[j],h,h2,dt);
    }
  }
}

// The vortex source supplies force, not trajectories. Transport the resulting
// momentum on a local 3-D grid, then remove divergence by pressure projection.
// Store perturbations relative to the prevailing synoptic wind.
export function airVolume(){
  const n=20,m=n*n,layers=14,len=m*layers,dx=1.4;
  const slab=()=>new Float32Array(len),vector=()=>[slab(),slab(),slab()];
  let flow=vector(),next=vector(),p=slab(),q=slab(),div=slab();
  let x0,y0,z0;
  function interp(a,x,y,z){
    if(x<0||y<0||z<0||x>=n-1||y>=n-1||z>=layers-1)return 0;
    const i=x|0,j=y|0,k=z|0,u=x-i,v=y-j,w=z-k;
    const b=i+n*j+m*k,c=b+m;
    return (1-w)*((1-v)*((1-u)*a[b]+u*a[b+1])+v*((1-u)*a[b+n]+u*a[b+n+1]))+
      w*((1-v)*((1-u)*a[c]+u*a[c+1])+v*((1-u)*a[c+n]+u*a[c+n+1]));
  }
  function update(dt,center,air,sources,particles){
    if(x0===undefined&&!sources.length&&!particles.some(p=>p.kind==='flame'))return;
    if(x0===undefined||Math.abs(center.x-x0)>8||Math.abs(center.y-y0)>8||Math.abs(center.z-z0)>6){
      x0=center.x;y0=center.y;z0=center.z;
      for(const a of flow)a.fill(0);
    }
    for(const a of particles)if(a.kind==='flame'){
      const i=Math.round((a.x-x0)/dx+10),j=Math.round((a.y-y0)/dx+10),k=Math.round((a.z-z0)/dx+6);
      if(i>0&&i<19&&j>0&&j<19&&k>0&&k<13)flow[2][i+n*j+m*k]+=dt*.64*a.heat;
    }
    const adv=dt/dx,loss=Math.exp(-1.95*dt),force=1-Math.exp(-7*dt);
    const [u,v,w]=flow, [a,b,c]=next;
    const du=.32*(air?.u||0),dv=.32*(air?.v||0);
    for(let k=1;k<layers-1;k++)for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){
      const t=i+j*n+k*m,x=i-adv*(u[t]+du),y=j-adv*(v[t]+dv),z=k-adv*w[t];
      const f=velocity(x0+(i-10)*dx,y0+(j-10)*dx,z0+(k-6)*dx,null,sources);
      a[t]=loss*interp(u,x,y,z)+force*f[0];
      b[t]=loss*interp(v,x,y,z)+force*f[1];
      c[t]=loss*interp(w,x,y,z)+force*f[2];
    }
    const sum=(p,i)=>p[i-1]+p[i+1]+p[i-n]+p[i+n]+p[i-m]+p[i+m];
    for(let k=1;k<layers-1;k++)for(let j=1;j<n-1;j++)for(let t=k*m+j*n+1,tEnd=t+n-2;t<tEnd;t++){
      div[t]=a[t]-a[t-1]+b[t]-b[t-n]+c[t]-c[t-m];
    }
    p.fill(0);
    for(let pass=0;pass<9;pass++){
      for(let k=1;k<layers-1;k++)for(let j=1;j<n-1;j++)for(let t=k*m+j*n+1,tEnd=t+n-2;t<tEnd;t++)
        q[t]=(sum(p,t)-div[t])/6;
      [p,q]=[q,p];
    }
    for(let k=1;k<layers-1;k++)for(let j=1;j<n-1;j++)for(let t=k*m+j*n+1,tEnd=t+n-2;t<tEnd;t++){
      a[t]-=p[t+1]-p[t];b[t]-=p[t+n]-p[t];c[t]-=p[t+m]-p[t];
    }
    [flow,next]=[next,flow];
  }
  function sample(x,y,z,air,sources){
    const f=velocity(x,y,z,air,sources);
    if(x0===undefined)return f;
    const i=(x-x0)/dx+10,j=(y-y0)/dx+10,k=(z-z0)/dx+6;
    const mix=Math.max(0,Math.min(1,i,j,k,19-i,19-j,13-k));
    if(mix){
      // Preserve sub-cell jets while retaining the transported wake.
      const direct=velocity(x,y,z,null,sources);
      for(let d=0;d<3;d++)f[d]+=mix*(.46*interp(flow[d],i,j,k)-.34*direct[d]);
    }
    return f;
  }
  return {sample,update};
}

// Use the same pressure and viscosity kernel as the confined ball. Hash the
// stream in 3D so detached splashes do not pay for all pairs in a long jet.
export function streamForces(drops,h,dt){
  const cells=new Map();
  for(const a of drops){
    if(!a.jet||a.bounces)continue;
    const key=Math.floor(a.x/h)+4096*(Math.floor(a.y/h)+4096*Math.floor(a.z/h));
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
      const neighbors=cells.get(key+i+4096*(j+k*4096));
      if(neighbors)for(const b of neighbors)pair(a,b,h,h*h,dt);
    }
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(a);
  }
}

// Sweep instead of testing only the end of a step. Resolve velocity along
// the surface normal so a cliff sends water back and a slope sheds it.
export function sweep(p,t,sample){
  const {x,y,z,u,v,w}=p;
  const segments=Math.max(1,Math.ceil(Math.hypot(u,v,w)*t/.16));
  for(let i=1;i<=segments;i++){
    const a=i*t/segments;
    p.x=x+u*a;p.y=y+v*a;p.z=z+w*a;
    const h=sample(p.x,p.y);
    if(!Number.isFinite(h)||p.z>h+p.r*.55)continue;
    let lo=a-t/segments,hi=a;
    for(let j=0;j<4;j++){
      const m=(lo+hi)*.5;
      if(z+w*m>sample(x+u*m,y+v*m)+p.r*.55)lo=m;else hi=m;
    }
    p.x=x+u*lo;p.y=y+v*lo;p.z=z+w*lo;
    const at=(dx,dy)=>sample(p.x+dx,p.y+dy);
    const dx=(at(-.24,0)-at(.24,0))/.48,dy=(at(0,-.24)-at(0,.24))/.48;
    const nz=1/Math.hypot(dx,dy,1),nx=dx*nz,ny=dy*nz;
    if(!Number.isFinite(nx+ny+nz))return false;
    const normal=Math.min(0,u*nx+v*ny+w*nz);
    const bounce=.19+.19*(1-nz),slide=.74;
    p.u=slide*u-(slide+bounce)*normal*nx;
    p.v=slide*v-(slide+bounce)*normal*ny;
    p.w=slide*w-(slide+bounce)*normal*nz;
    p.x+=nx*.055;p.y+=ny*.055;
    p.z=Math.max(p.z+nz*.055,at(0,0)+p.r*.56);
    p.bounces=(p.bounces||0)+1;
    return true;
  }
  return false;
}
