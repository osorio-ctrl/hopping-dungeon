// One original Fluido solver per east/north slice. Vertical fluxes exchange
// material between slices at the APK's fixed 30 Hz, in ENU metres.
import {Fluido} from './fluid.js';
import {traits} from '../materials.js';

const N=44,H=12,dx=.5,dz=.65;
const radius=[4.2,3.2,5.8,3.2],density=[.80,.12,.30,.24];
const burst=[1.3,.07,.6,1],push=[3,2.6,5.2,2.4];
const down=[0,-3,0,-1.4,0,0],rise=[2.9,0,0,0,3.3,1.8];
const make=()=>{
  const f=new Fluido(N,N);
  f.it=8; // Nucleo.Luta
  f.flux=f.q.map(()=>new Float32Array(f.n));
  return f;
};
export function wizardVolume(){
  let layers=[],ox,oy,oz,life=0;
  const visible=[],emissions=[];
  function emit(p,spell,dir,impact=false,amount=1,area=1){
    if(!Number.isFinite(p.x+p.y+p.z)||emissions.length>=96)return;
    emissions.push({x:p.x,y:p.y,z:p.z,u:p.u??Math.sin(dir)*13,
      v:p.v??Math.cos(dir)*13,spell,impact,amount,area});
    life=105;
  }
  function clear(){
    layers=[];visible.length=emissions.length=life=0;
  }
  function locate(p){
    // Snap the moving window to whole cells. Keep the overlap in world
    // space when a projectile reaches the rim, including pressure and marks.
    if(layers.length&&Math.abs(p.x-ox)<7&&Math.abs(p.y-oy)<7&&Math.abs(p.z-oz)<2.5)return;
    const x=Math.round(p.x/dx)*dx,y=Math.round(p.y/dx)*dx,z=Math.round(p.z/dz)*dz;
    const a=Math.round((x-ox)/dx),b=Math.round((y-oy)/dx),c=Math.round((z-oz)/dz);
    const old=layers;
    layers=Array.from({length:H},(_,k)=>{
      const f=old[k+c];
      if(!f||Math.abs(a)>=N-2||Math.abs(b)>=N-2)return make();
      f.sol.fill(0);
      if(a||b){
        const lo=Math.max(1,1-a),hi=Math.min(N-1,N-1-a);
        for(const buf of [f.u,f.v,f.p,...f.q,f.tem,f.exp,f.lava,f.lama,f.gelo,f.cinza,f.poca,f.umi,f.quei,f.trin]){
          for(let r=0;r<N;r++){
            const j=b<0?N-1-r:r,t=j*N,src=t+b*N+a;
            if(j+b<=0||j+b>=N-1||j===0||j===N-1)buf.fill(0,t,t+N);
            else{
              buf.copyWithin(t+lo,src+lo,src+hi);
              buf.fill(0,t,t+lo);buf.fill(0,t+hi,t+N);
            }
          }
        }
        f.acorda(N/2,N/2,N);
      }
      return f;
    });
    ox=x;oy=y;oz=z;
  }
  function inject(p){
    const x=(p.x-ox)/dx+N/2,y=(p.y-oy)/dx+N/2,k=(p.z-oz)/dz+H/2;
    if(x<1||x>N-2||y<1||y>N-2||k<0||k>=H)return;
    const m=traits(p.spell),hit=p.impact;
    const v=(hit?.4:.9)/(30*dx);
    for(let j=Math.max(0,Math.floor(k)-1);j<=Math.min(H-1,k+1.5);j++){
      const f=layers[j],w=Math.max(0,1-Math.abs(j-k)/1.5);
      if(!w)continue;
      // Radii use the same proportions as proj/estoura in nucleo.js.
      for(const [i,on] of [m.fire,m.water,m.wind,m.earth].entries())if(on){
        const r=(hit?(i===2?11:9.5):radius[i])*.56*p.area;
        f.sopra(x,y,r,p.u*v,p.v*v,i,(hit?burst:density)[i]*p.amount*w,hit?.25:.7);
        if(hit)f.empurra(x,y,9.52*p.area,push[i]*w*.55);
      }
      if(m.swirl)f.gira(x,y,7*p.area,1.2*w,.12);
    }
  }
  function step(sample,ground){
    if(!life)return;
    if(emissions.length)locate(emissions.at(-1));
    for(const p of emissions)inject(p);
    emissions.length=visible.length=0;
    for(let k=0;k<H;k++){
      const f=layers[k],z=oz+(k-H/2)*dz;
      if(f.x1<=f.x0)continue;
      const x1=Math.min(N-1,f.x1+2),y1=Math.min(N-1,f.y1+2);
      for(let j=Math.max(1,f.y0-2);j<y1;j++)for(let i=Math.max(1,f.x0-2);i<x1;i++){
        const index=j*N+i,x=ox+(i-N/2)*dx,y=oy+(j-N/2)*dx;
        if(!f.tem[index]&&!f.sol[index])continue;
        f.sol[index]=ground(x,y)>z+.2?1:0;
        if(!f.tem[index]||f.sol[index])continue;
        const [u,v,w]=sample(x,y,z);
        f.u[index]+=(u/(30*dx)-f.u[index])*.16;
        f.v[index]+=(v/(30*dx)-f.v[index])*.16;
        for(let n=0;n<6;n++){
          const value=f.q[n][index];
          if(value<=0)continue;
          const speed=w+down[n]+rise[n]*Math.min(1,value*2);
          const to=layers[k+Math.sign(speed)];
          if(!to||!speed||speed<0&&ground(x,y)>z-dz+.2)continue;
          const flux=Math.min(.48,Math.abs(speed)/(30*dz))*value;
          f.q[n][index]-=flux;to.flux[n][index]+=flux;
          to.acorda(i,j,1);
        }
      }
    }
    // Apply vertical exchanges simultaneously, then advect, react and
    // project each slice. Never move material through two layers per tick.
    for(let k=0;k<H;k++){
      const f=layers[k],z=oz+(k-H/2)*dz;
      if(f.x1<=f.x0)continue;
      for(let j=f.y0;j<f.y1;j++)for(let i=f.x0;i<f.x1;i++){
        const index=j*N+i;
        for(let n=0;n<6;n++){
          const v=f.flux[n][index];
          if(v){f.q[n][index]+=v;f.flux[n][index]=0;f.tem[index]=1}
        }
      }
      f.passo();f.chao();
      for(let j=f.y0;j<f.y1;j++)for(let i=f.x0;i<f.x1;i++){
        const index=j*N+i;
        if(!f.tem[index])continue;
        const x=ox+(i-N/2)*dx,y=oy+(j-N/2)*dx;
        if(ground(x,y,z)>z+.2)continue;
        for(let n=0;n<6;n++){
          const value=f.q[n][index];
          if(value>.04)visible.push({x,y,z,n,value});
        }
      }
    }
    if(--life===0)clear();
  }
  function mix(p){
    if(!layers.length)return;
    const i=Math.round((p.x-ox)/dx)+N/2,j=Math.round((p.y-oy)/dx)+N/2;
    const f=layers[Math.round((p.z-oz)/dz)+H/2],t=j*N+i;
    if(!f||i<=0||i>=N-1||j<=0||j>=N-1||!f.tem[t])return;
    const gain=p.kind==='drop'?.007:.038;
    p.u+=(f.u[t]*30*dx-p.u)*gain;p.v+=(f.v[t]*30*dx-p.v)*gain;
    if(p.kind==='flame')p.heat=Math.max(0,p.heat+f.q[2][t]*.04-f.q[1][t]*.27);
  }
  return {emit,step,mix,clear,visible,get active(){return life>0},get layers(){return layers}};
}
