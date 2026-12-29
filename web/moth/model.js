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
 return {box,beam,data};
}

export function buildMoth(k=0){
 const {box,beam,data}=boxes(),C=varieties[k].palette;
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
     if(face&&f>.36&&b<.63)continue;
     const p=[a*(rx-.65),y+b*(ry-.65),z+f*(rz-.65)];
     const len=(face?2:2.4)+rand()*(face?1.8:2.3),w=.48+rand()*.68;
     const v=normal([a+.35*(rand()-.5),b-.18,f-(face?.13:.68)]);
     const color2=rand()<.31?color:coat;
     beam(p,plus(p,v,len),w,w*.84,color2,face?7:3);
     if(i%4===0)beam(p,plus(p,v,len+1.3),w*.48,w*.48,coat,face?7:3);
   }
 }
 fluff(-.5,-13,5,5,15,C[6],C[7],670);
 fluff(0,1,8,8,11,C[6],C[7],980);
 fluff(2,11,7,7,6,C[7],C[7],480,true);
 for(const s of [-1,1]){
   // Stepped compound eyes, two catchlights, palps.
   const x=4.3*s;
   box([x,2.9,15.45],4.3,4.6,3.2,0x1c1527,4);
   box([x,3,15.55],2.55,6.1,2.6,0x1c1527,4);
   box([x,3,17.1],3,3.8,.7,0x0f1020,4);
   box([x-.58,4.2,17.55],1.18,1.18,.3,0xfffdf1,4);
   box([x+.8,1.86,17.52],.65,.66,.24,0x968aae,4);
   beam([.5*s,.3,16],[2*s,-1,18],1.15,1.15,C[6],4);
   const tip=t=>[s*(2+21*t),6+6*Math.sin(t*2.5)+1.2*t,13+8*t];
   for(let j=0;j<20;j++){
     const t=j/20,p=tip(t),q=tip(t+.05);
     beam(p,q,1.04-t*.57,1-t*.55,C[0],5);
     if(j<3)continue;
     const size=3.8*Math.sin((t-.09)*3.4);
     for(const b of [-1,1])beam(p,plus(p,[s*.36,-.72+b*.25,b*.69],size*(b===1?1:.67)),.45,.45,j%3?C[0]:C[1],5);
   }
 }
 return new Float32Array(data);
}
