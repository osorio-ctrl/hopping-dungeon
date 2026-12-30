import {surfaceWake} from './wake.js';
import {windSea,waveAmplitude} from './swell.js';
import {SPH} from './sph.js';
import {offset,point} from '../magic/coordinates.js';
import {clamp} from '../world.js';

// A moving window, aligned to whole cells. Its vertical velocity and foam
// are advected with the window so a wake stays in world coordinates.
export const size=129,cell=.25,mid=size>>1,span=cell*mid;
const dt=1/40;
export function amplitude(speed,lake=false){
  return waveAmplitude(speed,lake);
}
export function waveField(){
  const sea=windSea(),swell=sea.state;
  const n=size,total=n*n,arr=()=>new Float32Array(total);
  const wake=surfaceWake(n,cell);
  const h=arr(),v=arr(),foam=arr(),drive=arr(),wet=arr(),edge=arr();
  const pixels=new Uint8Array(total*4),tmp=arr(),white=arr();
  // 65² mobile parcels over a deep reservoir. Only the render samples
  // and the wind probes are interpolated. Integrate the parcels at 40 Hz.
  const stride=mid+1,particles=new SPH(stride*stride);
  const sx=arr(),sy=arr(),ux=arr(),uy=arr(),spacing=2*cell;
  let anchor,carry=0,time=0,windAge=1;
  const meteo=[];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    // The square grid is storage only. Keep a full zero-weight border
    // so bilinear samples never expose the last row, even diagonally.
    const r=Math.hypot(x-mid,y-mid)*cell;
    const t=clamp((15-r)/6,0,1);
    edge[x+y*n]=t*t*(3-2*t);
  }
  function reset(){
    wake.reset();
    for(const f of [h,v,foam,sx,sy,ux,uy])f.fill(0);
    anchor=null;carry=0;windAge=1;
  }
  function center(q,level,isWet,refresh=false){
    let shift=!anchor;
    if(anchor){
      const [a,b]=offset(anchor,q);
      if(Math.max(Math.abs(a),Math.abs(b))>=3||Math.abs(level-anchor.h)>1){
        const x=2*Math.round(a/spacing),y=2*Math.round(b/spacing);
        const warp=Math.abs(x)>=n||Math.abs(y)>=n||Math.abs(level-anchor.h)>1;
        for(const field of [h,v,foam,sx,sy,ux,uy]){
          tmp.fill(0);
          if(!warp){
            const left=Math.max(0,-x),right=Math.min(n,n-x);
            for(let j=Math.max(0,-y);j<Math.min(n,n-y);j++){
              const i=(j+y)*n+x;
              tmp.set(field.subarray(i+left,i+right),j*n+left);
            }
          }
          field.set(tmp);
        }
        anchor=warp?null:point(anchor,x*cell,y*cell);shift=true;
      }
    }
    if(!shift&&!refresh)return false;
    anchor??={lon:q.lon,lat:q.lat};anchor.h=level;
    for(let y=0;y<n;y+=4)for(let x=0;x<n;x+=4){
      wet[x+n*y]=isWet(point(anchor,(x-mid)*cell,(y-mid)*cell))?1:0;
    }
    interpolate(wet,4);
    for(let i=0;i<total;i++)if(wet[i]<.5)h[i]=v[i]=foam[i]=sx[i]=sy[i]=ux[i]=uy[i]=0;
    windAge=1;
    return true;
  }
  function interpolate(a,k){
    for(let j=0;j<total;j+=k*n)for(let x=j;x<j+n-1;x+=k)
      for(let b=1;b<k;b++)a[x+b]=a[x]+(a[x+k]-a[x])*b/k;
    for(let j=0;j<total-n;j+=k*n)for(let b=1;b<k;b++)
      for(let i=j;i<j+n;i++)a[i+b*n]=a[i]+(a[i+k*n]-a[i])*b/k;
  }
  function index(q){
    if(!anchor)return -1;
    const [x,y]=offset(anchor,q),i=mid+Math.round(x/cell),j=mid+Math.round(y/cell);
    return i<1||j<1||i>=n-1||j>=n-1?-1:i+j*n;
  }
  function impulse(q,m3,speed,dx=0,dy=0){
    const center=index(q);
    if(center<0)return;
    const k=2*Math.round((center%n)/2)+2*n*Math.round(Math.floor(center/n)/2);
    if(k<0||!Number.isFinite(m3+speed+dx+dy)||!speed||!m3)return;
    const scale=clamp(Math.cbrt(Math.abs(m3))*.9,.38,1.25);
    const reach=Math.ceil(scale*2.6/cell),s=Math.hypot(dx,dy)||1;
    const force=Math.sign(m3)*Math.min(8,Math.abs(m3)*speed/(scale*scale)*1.5);
    // Balance uplift against the central depression even at a wet boundary.
    let sum=0,weight=0;
    for(let pass=0;pass<2;pass++)
    for(let y=-reach;y<=reach;y++)for(let x=-reach;x<=reach;x++){
      if((x&1)||(y&1))continue;
      const j=k+x+y*n;
      if(k%n+x<1||k%n+x>=n-1||j<n||j>=total-n||wet[j]<.5)continue;
      const r2=(x*x+y*y)*cell*cell/(scale*scale),w=Math.exp(-r2);
      const f=r2-1+.65*(dx*x+dy*y)*cell/(scale*s);
      if(!pass){sum+=w*f;weight+=w;continue}
      v[j]=clamp(v[j]+force*w*(f-sum/weight),-14,14);
      foam[j]=Math.min(1,foam[j]+w*Math.abs(force)*.22);
    }
  }
  // Transfer the pressure impulse to the existing 40 Hz SPH surface.
  // Pair each wet depression with a wet bank, even near a curved shoreline.
  function divide(start,end,power){
    if(!anchor||!(power>0))return;
    const [a,b]=offset(anchor,start),[x,y]=offset(anchor,end);
    const length=Math.hypot(x-a,y-b);
    if(length<.01)return;
    const dx=(x-a)/length,dy=(y-b)/length;
    for(let j=2;j<n-2;j+=2)for(let i=2;i<n-2;i+=2){
      const k=j*n+i;
      if(wet[k]<.5||edge[k]<.1)continue;
      const u=(i-mid)*cell-a,v0=(j-mid)*cell-b;
      const along=u*dx+v0*dy,side=u*dy-v0*dx;
      if(along<0||along>length||Math.abs(side)>1.65)continue;
      const s=side<0?-1:1;
      const m=i+2*Math.round(dy*s*2.5/spacing),l=j-2*Math.round(dx*s*2.5/spacing);
      if(m<2||m>=n-2||l<2||l>=n-2)continue;
      const bank=m+n*l;
      if(wet[bank]<.5||edge[bank]<.1)continue;
      const push=Math.min(14+v[k],14-v[bank],power*9*(1-(side/1.65)**2));
      v[k]-=push;v[bank]+=push;
      foam[bank]=Math.max(foam[bank],Math.min(1,push*.19));
    }
  }
  function step(elapsed,q,windAt,lake,coast,wind,maxSteps=Infinity){
    if(!anchor)return;
    carry+=Math.min(elapsed,.16,maxSteps*dt);windAge+=elapsed;
    const [ax,ay]=offset(q,anchor);
    sea.advance(elapsed,anchor,wind??windAt(0,0),lake);
    if(windAge>.12){
      windAge=0;
      for(let y=0;y<n;y+=4)for(let x=0;x<n;x+=4){
        const i=x+y*n,a=(x-mid)*cell,b=(y-mid)*cell;
        const wind=windAt(ax+a,ay+b),s=Math.hypot(wind.u,wind.v);
        const bank=coast?.(point(anchor,a,b));
        const m=meteo[i]??={};
        m.x=a;m.y=b;m.strength=amplitude(s,lake);m.bank=bank?.level||0;
        white[i]=bank?.foam||0;
      }
      interpolate(white,4);
    }
    while(carry>=dt){
      carry-=dt;time+=dt;
      for(let y=0;y<n;y+=4)for(let x=0;x<n;x+=4){
        const i=x+y*n,m=meteo[i];
        // The atmosphere drives a continuous pressure wave. Local wind
        // and the coast modulate it without rotating every cell separately.
        const energy=.72+.28*Math.min(2,m.strength/Math.max(.015,swell.height));
        drive[i]=m.bank+energy*sea.sample(m.x,m.y);
      }
      interpolate(drive,4);
      const p=particles;
      let k=0;
      for(let y=0;y<n;y+=2)for(let x=0;x<n;x+=2,k++){
        const i=y*n+x;
        p.mass[k]=wet[i]>=.5?1:0;
        p.u[k]=ux[i];p.v[k]=uy[i];p.w[k]=v[i];
        p.x[k]=x*cell+sx[i];p.y[k]=y*cell+sy[i];p.z[k]=h[i]+v[i]*dt*.5;
      }
      p.solve(k,1.85*spacing,48,stride);
      k=0;
      for(let y=0;y<n;y+=2)for(let x=0;x<n;x+=2,k++){
        const i=y*n+x;
        if(!p.mass[k])continue;
        ux[i]=.84*(ux[i]+dt*(p.ax[k]-94*sx[i]));
        uy[i]=.84*(uy[i]+dt*(p.ay[k]-94*sy[i]));
        sx[i]=clamp(sx[i]+dt*ux[i],-.07*spacing,.07*spacing);
        sy[i]=clamp(sy[i]+dt*uy[i],-.07*spacing,.07*spacing);
        const a=p.az[k]+35*(drive[i]-h[i]);
        v[i]=clamp((v[i]+a*dt)*(.937-.12*(1-edge[i])),-14,14);
        h[i]=clamp(h[i]+dt*v[i],-1.6,1.6);
        foam[i]=wet[i]<.5?0:Math.max(white[i],Math.min(1,foam[i]*.968+.025*Math.max(0,Math.abs(v[i])-1.2)));
      }
    }
    interpolate(h,2);interpolate(v,2);interpolate(foam,2);
    for(let i=0;i<total;i++)if(wet[i]<.5)h[i]=v[i]=foam[i]=0;
  }
  function encode(seconds=time){
    if(anchor)wake.draw(anchor,seconds);
    for(let i=0;i<total;i++){
      const k=i*4,blend=clamp((wet[i]-.55)*2.22,0,1)*edge[i];
      const p=Math.round(32768+(h[i]+wake.lift[i])*18000);
      const whitecap=Math.max(foam[i],Math.min(1,1.11*wake.froth[i]));
      pixels[k]=p>>8;pixels[k+1]=p&255;pixels[k+2]=255*whitecap*blend;pixels[k+3]=255*blend;
    }
    return pixels;
  }
  return {wake,particles,sea,reset,center,step,impulse,divide,encode,index,h,v,foam,wet,
    height(q){
      if(!anchor)return 0;
      const i=index(q),[x,y]=offset(anchor,q);
      if(i<0)return sea.sample(x,y);
      if(wet[i]<.5)return 0;
      const w=edge[i]*clamp((wet[i]-.55)*2.22,0,1);
      return (h[i]+wake.lift[i])*w+sea.sample(x,y)*(1-w);
    },
    get anchor(){return anchor},get time(){return time}};
}
