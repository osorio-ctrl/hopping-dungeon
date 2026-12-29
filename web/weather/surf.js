import {columns} from '../water/sph.js';
import {clamp} from '../world.js';

// Depth-averaged local solver. Face velocities live on a staggered grid.
// Each flux moves the same amount of water and entrained foam out and in.
// Only the offshore wave boundary can add/remove water.
export function windSamples(n,dx,windAt,ox,oy){
  const mid=(n-1)/2,samples=[];
  for(let y=0;y<n;y+=8)for(let x=0;x<n;x+=8){
    const a=windAt((x-mid)*dx+ox,(y-mid)*dx+oy);
    samples.push(a.u,a.v);
  }
  return Float32Array.from(samples);
}

// Gradient of the signed distance in ENU. Estimate across several cells
// to remove the 3 m staircase of individual beach samples.
export function coastVector(distances,n,x,y){
  const signed=(i,j)=>{
    const k=4*(clamp(j,0,n-1)*n+clamp(i,0,n-1));
    return (distances[k+1]-distances[k])*.3;
  };
  const east=signed(x+3,y)-signed(x-3,y),north=signed(x,y+3)-signed(x,y-3);
  const length=Math.hypot(east,north);
  if(length<.01)return;
  const distance=Math.abs(signed(x,y));
  const t=clamp((72-distance)/42,0,1);
  return {east:east/length,north:north/length,distance,weight:t*t*(3-2*t)};
}

// Legacy phase helper for external viewers. The live solver uses depth.
export function wavePhase(d){
  return .12*d+.08*Math.min(d,12);
}
// Rotate the weather velocity before magic gusts act on it.
export function onshore(air,bank){
  if(!bank||!bank.weight)return air;
  const speed=Math.hypot(air.u,air.v);
  if(!speed)return air;
  const a=Math.atan2(air.v,air.u),delta=Math.atan2(bank.north,bank.east)-a;
  const h=a+bank.weight*Math.atan2(Math.sin(delta),Math.cos(delta));
  air.u=speed*Math.cos(h);air.v=speed*Math.sin(h);air.speed=speed;
  return air;
}
export function surf(heights,distances,n,dx,start=0){
  const count=n*n,array=()=>new Float32Array(count);
  const bed=array(),depth=array(),east=array(),north=array(),foam=array(),wet=array();
  const fluid=columns(count),level=array();
  const volume=array(),bubbles=array(),windX=array(),windY=array();
  const pixels=new Uint8ClampedArray(4*count),nx=array(),ny=array();
  const exposure=array(),drive=array(),active=[];
  let time=start;
  for(let i=0;i<count;i++){
    // The DEM clips the sea. Taper an estimated submerged beach offshore.
    const h=heights[i];
    const d=(distances[4*i]-distances[4*i+1])*.3;
    // Give flat sand bars a gentle grade so water also drains off them.
    bed[i]=!Number.isFinite(h)?100:h<.2?-Math.min(3,.16+d*.08):Math.max(h-.2,-d*.032);
    depth[i]=Math.max(0,-bed[i]);
    const toward=coastVector(distances,n,i%n,Math.floor(i/n));
    if(toward&&toward.weight>0&&bed[i]<2){
      exposure[i]=toward.weight;
      active.push(i);
    }
  }
  function restore(old,x,y){
    time=old.time;
    for(let i=0;i<count;i++){
      if(i%n+x<0||i%n+x>=n)continue;
      const j=i+x+y*n;
      if(j<0||j>=count||Math.abs(old.bed[j]-bed[i])>.5)continue;
      depth[i]=Math.max(0,old.depth[j]+old.bed[j]-bed[i]);
      foam[i]=old.foam[j];wet[i]=old.wet[j];
      east[i]=old.east[j];north[i]=old.north[j];
    }
  }
  function setWind(windAt,ox,oy){
    setSamples(windSamples(n,dx,windAt,ox,oy));
  }
  function setSamples(samples,local=false){
    // Bilinearly distribute local wind stresses across the staggered mesh.
    const stride=8;let k=0;
    for(let y=0;y<n;y+=stride)for(let x=0;x<n;x+=stride){
      windX[y*n+x]=samples[k++];windY[y*n+x]=samples[k++];
    }
    for(const v of [windX,windY]){
      for(let y=0;y<n;y+=stride)for(let x=0;x<n-1;x+=stride){
        const i=y*n+x;
        for(let j=1;j<stride;j++)v[i+j]=v[i]+(v[i+stride]-v[i])*j/stride;
      }
      for(let i=0;i<count-n;i+=n*stride)for(let j=1;j<stride;j++)for(let x=i;x<i+n;x++)
        v[x+j*n]=v[x]+(v[x+n*stride]-v[x])*j/stride;
    }
    for(const i of active){
      const a={u:windX[i],v:windY[i]};
      if(!local)onshore(a,coastVector(distances,n,i%n,Math.floor(i/n)));
      const k=exposure[i]/Math.max(.01,Math.hypot(a.u,a.v));
      nx[i]=a.u*k;ny[i]=a.v*k;
      windX[i]=a.u;windY[i]=a.v;
    }
  }
  const dt=.08;
  function flow(i,j,speed,wind,axis){
    const a=bed[i]+depth[i],b=bed[j]+depth[j];
    const sill=Math.max(bed[i],bed[j]);
    if(Math.max(a,b)<=sill+.0001){speed[i]=0;return;}
    const h=Math.max(a,b)-sill;
    const friction=.992-.022*Math.max(0,1-h);
    // Oscillating orbital velocity projected onto this shared face. On
    // drawdown the signed flux carries both water and bubbles back to sea.
    const target=.5*(drive[i]*axis[i]+drive[j]*axis[j]);
    const drag=Math.min(1,Math.abs(axis[i])+Math.abs(axis[j]));
    const v=clamp(speed[i]*friction+dt*(9.81*(fluid.head[i]-fluid.head[j])/dx+.25*(speed===east?fluid.du[i]:fluid.dv[i])+
      .00018*wind[i]*Math.abs(wind[i])+1.65*(target-drag*speed[i])),-6,6);
    speed[i]=v;
    const from=v>=0?i:j,to=v>=0?j:i;
    const flux=Math.min(depth[from]*.24,Math.abs(v)*dt/dx*Math.max(0,bed[from]+depth[from]-sill));
    volume[from]-=flux;volume[to]+=flux;
    bubbles[from]-=flux*foam[from];bubbles[to]+=flux*foam[from];
  }
  function step(ocean=true){
    time+=dt;volume.fill(0);bubbles.fill(0);
    if(ocean){
      for(const i of active){
        const u=windX[i],v=windY[i],speed=Math.sqrt(u*u+v*v);
        // Shallow water dispersion, forced along the local wind.
        const phase=time*.79+6.3*(Math.sqrt(Math.max(.16,-bed[i]))-.4);
        const energy=Math.min(1.35,speed*.099);
        const wave=Math.sin(phase)+.17*Math.sin(2*phase-.6);
        const incoming=3.62*wave-.85;
        drive[i]=energy*incoming*(incoming>0?Math.max(0,1-Math.max(0,bed[i])*1.75):1.6);
        if(energy>0&&bed[i]<-1.05){
          // Only the offshore reservoir exchanges volume with the open sea.
          const level=energy*(wave-.34);
          depth[i]+=(Math.max(0,level-bed[i])-depth[i])*.29*Math.min(1,-bed[i]-1.05);
        }
      }
    }else drive.fill(0);
    for(let i=0;i<count;i++)level[i]=bed[i]+depth[i];
    fluid.solve(n,depth,level,east,north,dt,dx,dx);
    for(let i=0;i<count;i++){
      if(i%n<n-1)flow(i,i+1,east,windX,nx);
      if(i<count-n)flow(i,i+n,north,windY,ny);
    }
    for(let i=0;i<count;i++){
      if(bed[i]>3&&volume[i]===0&&depth[i]===0)continue;
      const before=depth[i],water=before+volume[i];
      const surge=Math.max(0,volume[i])/(.06+water);
      const breaking=Math.max(0,1-water*.64)*Math.max(0,surge-.018);
      foam[i]=water>.005?clamp((before*foam[i]+bubbles[i])/water*.956+breaking*1.75,0,1):0;
      depth[i]=water;
      // A receding shallow film stains sand before it is deep enough to
      // carry foam. This is a surface response, never extra fluid mass.
      wet[i]=Math.max(wet[i]*.992,Math.min(1,depth[i]*(bed[i]>=0?42:12)));
    }
  }
  function inject(packets){
    if(!packets)return;
    for(const [i,m3,u,v] of packets){
      if(i<0||i>=count||!Number.isFinite(m3+u+v))continue;
      const dh=Math.max(-depth[i],m3/(dx*dx));
      depth[i]+=dh;
      if(dh<=0)continue;
      const f=dh/depth[i];
      east[i]+=f*(clamp(u,-6,6)-east[i]);north[i]+=f*(clamp(v,-6,6)-north[i]);
      foam[i]=Math.min(1,foam[i]+f*Math.hypot(u,v)*.1);
    }
  }
  function encode(){
    for(let i=0;i<count;i++){
      pixels[4*i]=depth[i]*128;
      pixels[4*i+1]=foam[i]*255;
      pixels[4*i+2]=wet[i]*255;
      pixels[4*i+3]=(bed[i]+depth[i]+1)*64;
    }
    return new Uint8Array(pixels.buffer);
  }
  return {inject,step,dt,encode,setWind,setSamples,restore,windX,windY,depth,foam,bed,wet,east,north,get time(){return time;}};
}
