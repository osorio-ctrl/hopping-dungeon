import {offset,point} from '../magic/coordinates.js';
import {clamp} from '../world.js';

// A moving window, aligned to whole cells. Its vertical velocity and foam
// are advected with the window so a wake stays in world coordinates.
export const size=129,cell=.25,mid=size>>1,span=cell*mid;
const dt=1/40,c2=4.6**2,tau=2*Math.PI;
export function amplitude(speed,lake=false){
  return (lake?.36:1)*Math.min(.76,.0028*speed*speed);
}
export function waveField(){
  const n=size,total=n*n,arr=()=>new Float32Array(total);
  const h=arr(),v=arr(),foam=arr(),drive=arr(),wet=arr(),edge=arr();
  const pixels=new Uint8Array(total*4),tmp=arr(),white=arr();
  let anchor,ox=0,oy=0,carry=0,time=0,windAge=1;
  const meteo=[];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    edge[x+y*n]=clamp(Math.min(x,y,n-1-x,n-1-y)/12,0,1);
  }
  function center(q,level,isWet,refresh=false){
    let shift=!anchor;
    if(anchor){
      const [a,b]=offset(anchor,q);
      if(Math.max(Math.abs(a),Math.abs(b))>=3||Math.abs(level-anchor.h)>1){
        const x=Math.round(a/cell),y=Math.round(b/cell);
        const warp=Math.abs(x)>=n||Math.abs(y)>=n||Math.abs(level-anchor.h)>1;
        for(const field of [h,v,foam]){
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
        ox=warp?0:ox+x*cell;oy=warp?0:oy+y*cell;
        anchor=warp?null:point(anchor,x*cell,y*cell);shift=true;
      }
    }
    if(!shift&&!refresh)return false;
    anchor??={lon:q.lon,lat:q.lat};anchor.h=level;
    for(let y=0;y<n;y+=4)for(let x=0;x<n;x+=4){
      wet[x+n*y]=isWet(point(anchor,(x-mid)*cell,(y-mid)*cell))?1:0;
    }
    interpolate(wet,4);
    for(let i=0;i<total;i++)if(wet[i]<.5)h[i]=v[i]=foam[i]=0;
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
    const k=index(q);
    if(k<0||!Number.isFinite(m3+speed+dx+dy)||!speed||!m3)return;
    const scale=clamp(Math.cbrt(Math.abs(m3))*.9,.19,1.25);
    const reach=Math.ceil(scale*2.6/cell),s=Math.hypot(dx,dy)||1;
    const force=Math.sign(m3)*Math.min(8,Math.abs(m3)*speed/(scale*scale)*1.5);
    // Balance uplift against the central depression even at a wet boundary.
    let sum=0,weight=0;
    for(let pass=0;pass<2;pass++)
    for(let y=-reach;y<=reach;y++)for(let x=-reach;x<=reach;x++){
      const j=k+x+y*n;
      if(k%n+x<1||k%n+x>=n-1||j<n||j>=total-n||wet[j]<.5)continue;
      const r2=(x*x+y*y)*cell*cell/(scale*scale),w=Math.exp(-r2);
      const f=r2-1+.65*(dx*x+dy*y)*cell/(scale*s);
      if(!pass){sum+=w*f;weight+=w;continue}
      v[j]=clamp(v[j]+force*w*(f-sum/weight),-14,14);
      foam[j]=Math.min(1,foam[j]+w*Math.abs(force)*.22);
    }
  }
  function step(elapsed,q,windAt,lake,coast){
    if(!anchor)return;
    carry+=Math.min(elapsed,.16);windAge+=elapsed;
    const [ax,ay]=offset(q,anchor);
    if(windAge>.12){
      windAge=0;
      for(let y=0;y<n;y+=4)for(let x=0;x<n;x+=4){
        const i=x+y*n,a=(x-mid)*cell,b=(y-mid)*cell;
        const wind=windAt(ax+a,ay+b),s=Math.hypot(wind.u,wind.v);
        const ux=wind.u/Math.max(.01,s),uy=wind.v/Math.max(.01,s);
        const fx=ox+a,fy=oy+b;
        const bank=coast?.(point(anchor,a,b));
        const m=meteo[i]??={};
        m.phase=(ux*fx+uy*fy)*tau/9+.36*Math.sin(fy*.56-fx*.37);
        m.cross=((ux-.56*uy)*fx+(uy+.56*ux)*fy)*tau/4.2+.32*Math.cos(fx*.54+fy*.71);
        m.height=amplitude(s,lake);m.bank=bank?.level||0;
        white[i]=bank?.foam||0;
      }
      interpolate(white,4);
    }
    while(carry>=dt){
      carry-=dt;time+=dt;
      for(let y=0;y<n;y+=4)for(let x=0;x<n;x+=4){
        const i=x+y*n,m=meteo[i];
        drive[i]=m.bank+m.height*(Math.sin(m.phase-2.617*time)+.33*Math.sin(m.cross-3.83*time));
      }
      interpolate(drive,4);
      for(let y=1;y<n-1;y++)for(let i=y*n+1;i<y*n+n-1;i++){
        if(wet[i]<.5)continue;
        const lap=h[i-1]+h[i+1]+h[i-n]+h[i+n]-4*h[i];
        const a=c2*lap/(cell*cell)+12*(drive[i]-h[i]);
        v[i]=(v[i]+a*dt)*(.972-.16*(1-edge[i]));
      }
      for(let i=n;i<total-n;i++){
        h[i]=clamp(h[i]+dt*v[i],-1.6,1.6);
        foam[i]=wet[i]<.5?0:Math.max(white[i],Math.min(1,foam[i]*.968+.025*Math.max(0,Math.abs(v[i])-1.2)));
      }
    }
  }
  function encode(){
    for(let i=0;i<total;i++){
      const k=i*4,blend=clamp((wet[i]-.55)*2.22,0,1)*edge[i];
      const p=Math.round(32768+h[i]*blend*18000);
      pixels[k]=p>>8;pixels[k+1]=p&255;pixels[k+2]=255*foam[i];pixels[k+3]=255*blend;
    }
    return pixels;
  }
  return {center,step,impulse,encode,index,h,v,foam,wet,
    height(q){const i=index(q);return i<0?0:h[i]*edge[i]*clamp((wet[i]-.55)*2.22,0,1)},
    get anchor(){return anchor},get time(){return time}};
}
