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

export function surf(heights,distances,n,dx){
  const count=n*n,array=()=>new Float32Array(count);
  const bed=array(),depth=array(),east=array(),north=array(),foam=array(),wet=array();
  const volume=array(),bubbles=array(),windX=array(),windY=array();
  const pixels=new Uint8ClampedArray(4*count),nx=array(),ny=array();
  let time=0;
  for(let i=0;i<count;i++){
    // The DEM clips the sea. Taper an estimated submerged beach offshore.
    const h=heights[i];
    bed[i]=!Number.isFinite(h)?100:h<.2?-Math.min(3,.16+distances[4*i]*.024):h-.2;
    depth[i]=Math.max(0,-bed[i]);
    if(bed[i]<0){
      const toward=coastVector(distances,n,i%n,Math.floor(i/n));
      if(toward){nx[i]=toward.east*toward.weight;ny[i]=toward.north*toward.weight;}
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
  function setSamples(samples){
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
  }
  const dt=.08;
  function flow(i,j,speed,wind){
    const a=bed[i]+depth[i],b=bed[j]+depth[j];
    const sill=Math.max(bed[i],bed[j]);
    if(Math.max(a,b)<=sill+.0001){speed[i]=0;return;}
    const h=Math.max(a,b)-sill;
    const friction=.992-.022*Math.max(0,1-h);
    const v=clamp(speed[i]*friction+dt*(9.81*(a-b)/dx+.00018*wind[i]*Math.abs(wind[i])),-4,4);
    speed[i]=v;
    const from=v>=0?i:j,to=v>=0?j:i;
    const flux=Math.min(depth[from]*.24,Math.abs(v)*dt/dx*Math.max(0,bed[from]+depth[from]-sill));
    volume[from]-=flux;volume[to]+=flux;
    bubbles[from]-=flux*foam[from];bubbles[to]+=flux*foam[from];
  }
  function step(ocean=true){
    time+=dt;volume.fill(0);bubbles.fill(0);
    for(let i=0;i<count;i++){
      if(i%n<n-1)flow(i,i+1,east,windX);
      if(i<count-n)flow(i,i+n,north,windY);
    }
    for(let i=0;i<count;i++){
      if(bed[i]>3)continue;
      const before=depth[i],water=before+volume[i];
      const surge=Math.max(0,volume[i])/(.06+water);
      const breaking=Math.max(0,1-water*.64)*Math.max(0,surge-.018);
      foam[i]=water>.005?clamp((before*foam[i]+bubbles[i])/water*.956+breaking*1.75,0,1):0;
      depth[i]=water;
      if(ocean&&bed[i]<-1.05){
        const u=windX[i],v=windY[i],speed=Math.sqrt(u*u+v*v);
        // Crests follow equal distance to each bank. With increasing
        // time the same phase moves toward smaller distances. Wind adds
        // small variations and energy, never reverses the incoming front.
        const push=(u*nx[i]+v*ny[i])/Math.max(1,speed);
        const bend=.19*Math.sin((i%n)*.37+Math.floor(i/n)*.21+time*.2);
        const amplitude=.51+Math.min(.44,speed*.04);
        const phase=distances[i*4]*.035+time*.79+bend;
        const level=amplitude*(1+.12*push)*(Math.sin(phase)+.21*Math.sin(phase*1.7)-.29);
        depth[i]+=(level-bed[i]-water)*.29*Math.min(1,-bed[i]-1.05);
      }
      wet[i]=Math.max(wet[i]*.992,Math.min(1,depth[i]*12));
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
  return {step,dt,encode,setWind,setSamples,restore,depth,foam,bed,wet,east,north,get time(){return time;}};
}
