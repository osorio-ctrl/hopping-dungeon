import {whaleLength} from '../leviatham/scale.js';
import {plus,minus,times,normal,cross} from './steps.js';

export const moth={
 id:'polilla-gigante', name:'Polilla gigante', predator:'leviatham-lechuza',
 preyOrder:1, wingspan:whaleLength, metresPerUnit:whaleLength/144
};
// Border, shadow, main field, silk, accent, eye, thorax, mane.
export const varieties=[
 ['Armiño','Motas de tinta','675461 bbadb9 e9dfe2 fff9ea e0ac80 33273e f2e2d9 fff9ef'],
 ['Atlas','Ventanas de seda','402436 863a34 bf5439 fff1ca f79d54 371e2c 9a4936 ffe6c1'],
 ['Selene','Lunas de jade','24364b 397279 78cab0 e4ffdc edc979 14223c ccf1cd fffbdb'],
 ['Eclipse','Ocelos de oro','17132f 433263 71509b ffedb2 f7ac51 1e1436 463453 d4b9ef'],
 ['Aurora','Bandas de frambuesa','68244a cb4d76 f493a0 fff1c6 ffc956 451c41 f8ac84 fff0bd'],
 ['Boreal','Estrellas de hielo','141f45 294679 407eb5 e9fdff 70e6e1 111532 9bceec efffff']
].map(([name,pattern,hex])=>({name,pattern,palette:hex.split(' ').map(s=>parseInt(s,16))}));

// Local +Z is forward. The two pairs hinge separately at the thorax.
const fore=[[3,7],[12,11],[30,19],[50,27],[63,30],[69,30],[72,28],[72,22],[69,12],[65,3],[60,-3],[52,-8],[43,-11],[32,-12],[18,-10],[5,-6]];
const hind=[[4,3],[25,4],[44,1],[50,-6],[51,-14],[48,-22],[43,-28],[36,-33],[28,-35],[21,-34],[16,-31],[11,-25],[7,-15]];
function edge(x,z,poly){
 let inside=false,d=Infinity;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
   const [a,b]=poly[j],[c,e]=poly[i],u=c-a,v=e-b;
   if((b>z)!=(e>z)&&x<a+(z-b)*u/v)inside=!inside;
   const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)));
   d=Math.min(d,Math.hypot(x-a-t*u,z-b-t*v));
 }
 return inside?d:-1;
}
function marking(k,x,z,d,h){
 const X=x-(h?31:42),Z=z-(h?-20:8),r=Math.hypot(X,Z);
 const u=h?x*.79-z*.56:x+.24*z, w=Math.sin((h?x-z*.52:z+x*.46)*.59);
 const eye=(a,b,size)=>Math.hypot(x-a,z-b)<size;
 if(k===0){
   if(eye(37,7,2.2)||eye(22,6,1.25)||eye(51,15,1.35)||eye(54,1,1.8)||
     eye(63,20,1.3)||eye(31,-21,1.75)||eye(22,-16,1.2)||eye(42,-17,1.1))return 5;
   if(d<1)return 1;
   if(d<3.3)return 3;
   if(d<5&&w>.62)return 0;
   return d<6||x<14||h?2:3;
 }
 if(d<1.3)return 0;
 if(d<2.6)return k===5?4:3;
 if(d<5.3)return w>.51?4:1;
 if(k===1){
   const q=Math.hypot((X-.46*Z)*.82,Z*1.14)+.31*X;
   if(q<8)return q<4.5?3:q<5.8?4:5;
   if(!h&&eye(63,22,5))return eye(64,23,2.5)?5:4;
   const band=u-(h?42:55)+1.9*w;
   if(band>0)return band<2?3:band<5?1:4;
   if(u<(h?26:28))return u<(h?22:25)?1:3;
 }else if(k===2){
   if(r<6.8)return r<3?3:r<4.4?4:r<5.5?0:1;
   if((h?u-43:u-55)+w>0)return d<7?4:1;
   if(Math.abs(z-(x*.34-5))<.58||Math.abs(z+x*.60)<.5)return 3;
 }else if(k===3){
   if(r<11.6)return r<6.4?(Math.hypot(X-2,Z-2)<5.4?5:3):r<8.6?4:r<10.2?0:1;
   if(d<7)return 4;
   if(d<9||x<20)return 0;
 }else if(k===4){
   const b=u+2*w;
   if(b<21||b>47&&b<52)return 3;
   if(b<28||b>52)return 4;
   if(r<6)return r<3?3:1;
 }else{
   const star=(x,z,s)=>Math.abs(x)+Math.abs(z)*.75<s||Math.abs(x)<1&&Math.abs(z)<2*s||Math.abs(z)<1&&Math.abs(x)<1.7*s;
   if(star(X,Z,4)||star(X-14,Z-9,1.8)||star(X+12,Z+4,1.5))return 3;
   if(d<8||Math.abs(u-21-w)<2)return 4;
   if(d<10||u<20)return 1;
 }
 return x<15||h&&d<8?1:2;
}

export function boxes(){
 const data=[];
 function block(p,x,y,z,c,part){
   data.push(...p,...x,...y,...z,(c>>16)/255,((c>>8)&255)/255,(c&255)/255,part);
 }
 function box([x,y,z],w,h,d,c,part=0){
   block([x,y,z],[w,0,0],[0,h,0],[0,0,d],c,part);
 }
 function beam(a,b,w,d,c,part=0){
   const v=minus(b,a),u=normal(v),side=normal(cross(u,Math.abs(u[1])>.91?[1,0,0]:[0,1,0]));
   block(times(plus(a,b),.5),v,times(side,w),times(cross(u,side),d),c,part);
 }
 return {box,beam,block,data};
}

export function buildMoth(k=0){
 const {box,beam,block,data}=boxes(),C=varieties[k].palette;
 let seed=47;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 for(const h of [0,1]){
   // Merge contiguous same-colour pixels along each row. No texture or alpha planes.
   for(let z=-35;z<30;z++){
     let start=0,last=-1;
     for(let x=3;x<=72;x++){
       const d=edge(x+.5,z+.5,h?hind:fore);
       const c=d<0?-1:marking(k,x+.5,z+.5,d,h);
       // Bound the chord length for the travelling wave in flight.
       if(last===c&&(c===-1||x-start<5))continue;
       if(last!==-1)for(const s of [-1,1]){
         box([s*(start+x)/2,h?-.82:1,z+.5],x-start,1.48,1,C[last],1+h);
       }
       last=c;start=x;
     }
   }
 }
 // Extruded slices, then short directed guard hairs with a second, longer
 // ruff. A separate shader group bends the tips while retaining each root.
 function fluff(y,z,rx,ry,rz,color,coat,count,face=false){
   for(let i=-rz;i<rz;i++)for(let j=-ry;j<ry;j++){
     const a=1-((i+.5)/rz)**2-((j+.5)/ry)**2;
     if(a<=0)continue;
     const w=Math.round(rx*Math.sqrt(a));
     if(w)box([0,y+j+.5,z+i+.5],2*w,1,1,j<-ry*.6?C[1]:color,face?4:0);
   }
   for(let i=0;i<count;i++){
     const t=rand()*6.283,b=rand()*2-1,r=Math.sqrt(1-b*b),a=r*Math.cos(t),f=r*Math.sin(t);
     if(face&&f>.05&&b<.68&&Math.abs(a)>.28)continue;
     if(face&&f>.54&&b<.35)continue;
     const p=[a*(rx-.65),y+b*(ry-.65),z+f*(rz-.65)];
     const len=(face?1.55:2.1)+rand()*(face?1.27:1.85),w=.42+rand()*.58;
     const v=normal([a+.22*(rand()-.5),b-(face?.46:.26),f-(face?.29:1.05)]);
     const color2=rand()<.31?color:coat;
     beam(p,plus(p,v,len),w,w*.84,color2,face?7:3);
     if(i%4===0)beam(p,plus(p,v,len+.8),w*.48,w*.48,coat,face?7:3);
   }
 }
 fluff(-.5,-13,5,5,15,C[6],C[7],670);
 fluff(0,1,8,8,11,C[6],C[7],980);
 fluff(2.7,11.8,8,8,7,C[7],C[7],690,true);
 // The median tuft parts between the two eyes, above the mouthparts.
 for(let i=0;i<48;i++){
   const x=rand()*4.6-2.3,y=rand()*5.6+3;
   beam([x,y,16.2],[x*.82,y-2.6,19.9-.06*y],.58,.5,i%4?C[7]:C[6],7);
 }
 box([0,.25,18.6],2.35,1.35,1.4,0x382836,4);
 for(const s of [-1,1]){
   // Compound eyes on the anterolateral faces of the head. The local
   // depth axis points outwards and forwards, so both silhouettes are convex.
   const out=[s*.8,0,.6],tangent=[.6,0,-s*.8],center=[s*6.36,3.55,15.65];
   function facet(x,y,z,w,h,d,c){
     const p=plus(plus(plus(center,tangent,x),out,z),[0,1,0],y);
     block(p,times(tangent,w),[0,h,0],times(out,d),c,4);
   }
   for(let row=-5;row<=5;row++)for(let col=-5;col<=5;col++){
     const x=col*.68,y=row*.72,r2=(x/3.58)**2+(y/3.9)**2;
     if(r2>1)continue;
     const z=Math.round(Math.sqrt(1-r2)*5)*.52;
     const c=r2>.85?0x362936:y>1.5?0x231f30:y< -1.9?0x1d1b2e:0x10101b;
     facet(x,y,(z-1.45)/2,.685,.725,z+1.45,c);
   }
   facet(-s*.83,1.35,2.61,1.07,1.05,.29,0xfff7ec);
   facet(-s*1.65,.6,2.42,.52,.52,.29,0xbac7e3);
   facet(s*.78,-1.9,2.22,.73,.42,.18,0x726788);
   beam([.35*s,.18,18.6],[1.66*s,-1.25,19.32],1.05,1.12,C[6],4);
   // Combed antennae rise from the brow and curve apart.
   const tip=t=>[s*(3.1+14*t+1.3*Math.sin(3.14*t)),8.1+14.6*t+1.45*Math.sin(3.14*t),15.3+7*Math.sin(2.14*t)-4*t];
   for(let j=0;j<20;j++){
     const t=j/20,p=tip(t),q=tip(t+.05);
     beam(p,q,1.04-t*.57,1-t*.55,C[0],5);
     if(j<3)continue;
     const size=3.05*Math.sin((t-.09)*3.4);
     for(const b of [-1,1])beam(p,plus(p,[s*.68*b,-.58*b,-.49],size*(b===1?1:.67)),.45,.45,j%3?C[0]:C[1],5);
   }
 }
 return new Float32Array(data);
}

// Fixed azimuths in the joint's own frame keep the tufts attached while
// stepping. The coat tapers before the tarsus, leaving a dark hooked tip.
const rings=Array.from({length:8},(_,j)=>Array.from({length:12},(_,i)=>{
 const a=(i+.5*(j%2))*Math.PI/6;
 return [Math.sin(a),Math.cos(a),.5+.5*Math.sin(i*5.19+j*8.73)];
}));
export function dressLeg(g,hip,knee,foot,n,C){
 const {beam,box}=g,upper=minus(knee,hip),lower=minus(foot,knee);
 const axis=normal(cross(upper,lower));
 const shade=C[0],silk=C[7],base=C[6];
 function sleeve(start,length,width,end,count){
   const across=normal(cross(axis,length));
   const at=t=>plus(start,length,t);
   beam(start,at(end),width*1.41,width*1.41,base,8);
   for(let j=0;j<count;j++){
     const t=j/count;
     const r=width*(.69+.30*Math.sin(t*3.55));
     const center=at(t*end);
     for(const [u,v,h] of rings[j]){
       const tuft=plus(times(axis,u),across,v);
       const root=plus(center,tuft,r*.63);
       const tip=plus(at(t*end+.158+.069*h),tuft,r*(1.05+.17*h-.24*t*t));
       const w=.46+width*.131;
       beam(root,tip,w,w*.93,h<.2?base:silk,8);
       if(j>0)beam(root,plus(tip,length,.06*h),w*.51,w*.54,silk,8);
     }
   }
 }
 sleeve(hip,upper,2.02,.94,5);
 sleeve(knee,lower,2.54,.66,8);
 box(knee,2.72,2.72,2.72,silk,8);
 const toe=plus(foot,n,.36);
 const ankle=plus(plus(knee,lower,.925),normal(cross(axis,lower)),.78);
 beam(plus(knee,lower,.62),ankle,1.18,1.18,shade,8);
 beam(ankle,toe,1.09,1.09,0x57485c,8);
 box(toe,1.25,.78,.78,0x292338,8);
}
