import {offset} from '../magic/coordinates.js';
import {clamp} from '../world.js';

// Analytic wave fronts travel over the SPH surface. Keep their origins in
// geographic coordinates as the parcel grid moves. Reserve the first 40
// slots for the player so a dense school cannot erase a turn mid-stroke.
export function surfaceWake(n,cell){
 const lift=new Float32Array(n*n),froth=new Float32Array(n*n);
 const fronts=Array.from({length:104},()=>({end:-Infinity}));
 const mid=n>>1,crestHeight=.136; // metres at full strength
 let actor=0,other=0,dirty=false;
 function reset(){
   for(const f of fronts)f.end=-Infinity;
   lift.fill(0);froth.fill(0);dirty=false;
 }
 function emit(track,q,time,u,v,w,depth,radius,crossing,player=false){
   const speed=Math.hypot(u,v),motion=Math.max(speed,Math.abs(w));
   if(!crossing&&(depth>3.8||motion<.13))return;
   const size=clamp(radius,.17,1.4);
   const gain=(crossing?1:Math.exp(-1.15*Math.max(0,depth)))*
     clamp((motion-.1)*.43,crossing ? .85 : .12,1)*Math.min(1.18,.52+.74*size);
   if(gain<.032)return;
   const interval=clamp(.39/Math.max(speed,.1),player ? .068 : .11,.27);
   if(!crossing&&time-track.lastFront<interval)return;
   track.lastFront=time;
   const radial=crossing||speed<1.4;
   const ring=crossing||track.lastRing==null||time-track.lastRing>=.57;
   if(radial&&!ring)return;
   const f=fronts[player?actor++%40:40+other++%64];
   f.lon=q.lon;f.lat=q.lat;f.start=time;
   f.end=time+(player?2.65:2.1);
   f.gain=gain;f.size=size;
   f.c=clamp(speed*.46,1.15,2.25);
   f.ratio=Math.min(.64,f.c/Math.max(.1,speed));
   f.x=u/(speed||1);f.y=v/(speed||1);
   // Slow movement radiates rings. Faster travel reinforces the two
   // tangents of consecutive circles, with a wider pulse per stroke.
   f.ring=ring;
   if(f.ring)track.lastRing=time;
   f.radial=radial;
 }
 function draw(anchor,time){
   if(dirty){lift.fill(0);froth.fill(0);dirty=false}
   for(const f of fronts){
     if(time>=f.end||time<f.start)continue;
     const [east,north]=offset(anchor,f);
     const age=time-f.start,life=1-age/(f.end-f.start);
     const power=f.gain*life*(2-life)/(1+.36*age);
     const radius=.18+.43*f.size+age*f.c;
     const width=.29+.106*f.size+.04*age;
     const outer=radius+2*width,inner=Math.max(0,radius-2*width);
     const i0=Math.max(0,Math.ceil(mid+(east-outer)/cell)),i1=Math.min(n-1,Math.floor(mid+(east+outer)/cell));
     const j0=Math.max(0,Math.ceil(mid+(north-outer)/cell)),j1=Math.min(n-1,Math.floor(mid+(north+outer)/cell));
     if(i0>i1||j0>j1)continue;
     dirty=true;
     for(let j=j0;j<=j1;j++){
       const y=(j-mid)*cell-north;
       for(let i=i0;i<=i1;i++){
         const x=(i-mid)*cell-east,d2=x*x+y*y;
         if(d2>outer*outer||d2<inner*inner)continue;
         const d=Math.sqrt(d2),k=i+j*n;
         const angle=(x*f.x+y*f.y)/Math.max(.01,d)-f.ratio;
         const wing=Math.max(0,1-3.6*angle*angle);
         const amplitude=power*(f.radial?1:Math.max(f.ring ? .61 : 0,wing*wing));
         const t=(d-radius)/width;
         const crest=Math.max(0,1-t*t);
         const trough=Math.max(0,1-(Math.abs(t)-1.16)**2*1.65);
         const h=crestHeight*amplitude*(crest*crest-.35*trough*trough);
         // A single envelope bounds coincident wave fronts at any FPS.
         if(Math.abs(h)>Math.abs(lift[k]))lift[k]=h;
         froth[k]=Math.max(froth[k],amplitude*crest);
       }
     }
   }
 }
 return {emit,draw,reset,lift,froth};
}
