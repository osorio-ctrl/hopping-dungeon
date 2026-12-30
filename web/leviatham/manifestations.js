import {local,smooth,sat} from './battle.js';
import {axes,cross} from './plasma.js';
import {add,unit} from '../mage/weapons.js';
import {courseVector} from './footing.js';
const {sin,cos,PI,max,min,pow}=Math;
const ice=0xabfcff,blue=0x2386ef,white=0xf6ffff;
const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1),i));
const radial=(v,x,y,a,r)=>add(add(v,x,r*cos(a)),y,r*sin(a));
function wyrm(b,p,t,tube,bar){
 const path=b.nodes.map(q=>local(p,q)),head=path[0];
 const F=unit(add(head,path[1],-1)),[R,U]=axes(F);
 const at=(f,r,u)=>add(add(add(head,F,f),R,r),U,u);
 const width=series(path.length,(u,i)=>max(5,(122+11*sin(i-t*5))*(1-u**1.7)));
 tube(path,width,2,1,12,b.seed);
 tube(path,width.map(w=>w*.51),1,.87,8);
 // Paired swept antlers, cheek fins, two jaws, luminous eyes and teeth.
 const gap=21+18*sin(t*4+b.seed);
 bar(at(-92,0,12),at(96,0,19),226,164,0x1055a2,U,.83);
 bar(at(60,0,22),at(244,0,5),160,89,0x41c6ea,U,.63);
 bar(at(22,0,-45),at(228,0,-40-gap),144,41,0x64ebff,U,.62);
 for(const s of [-1,1]){
   bar(at(35,s*100,49),at(115,s*78,57),35,27,white,U,.28);
   bar(at(-110,s*98,20),at(-268,s*206,100),66,95,blue,U,.08);
   for(let j=0;j<3;j++){
     const a=at(-j*81,s*(70+j*38),70+j*75);
     bar(a,at(-(j+1)*81,s*(108+j*38),145+j*75),41-j*8,40-j*8,ice,U,.62);
     bar(a,at(-j*81+24,s*(122+j*38),135+j*75),24,24,white,U,.08);
   }
   for(let i=0;i<5;i++)bar(at(87+i*32,s*54,-7),at(94+i*32,s*54,-32-gap*.5),14,13,white,U,.08);
   const whisker=series(19,u=>at(206-800*u,s*(45+340*u),-22+115*sin(7*u+t*5)*u));
   tube(whisker,series(19,u=>16-13*u),0,.96,5);
 }
 for(let i=2;i<path.length-1;i++){
   const f=unit(add(path[i-1],path[i+1],-1)),[x,z]=axes(f),w=width[i];
   const tip=add(add(path[i],z,w*1.64),f,-85);
   bar(add(path[i],z,w*.72),tip,w*.52,w*.52,ice,x,.04);
   for(const side of [-1,1]){
     const q=add(path[i],x,side*w*.82);
     bar(q,add(add(q,f,-119),x,side*w*(i%7===0?.91:.23)),w*.7,w*.51,i%3?0x299dc7:ice,z,.07);
   }
 }
}
export function paint(a,e,p,wave,tube,segment){
 const t=e.time,up=[0,0,1],X=[1,0,0],Y=[0,1,0];
 const bar=(v,w,r,d=r,c=ice,n=up,end=1)=>segment(v,w,r,d,c,n,end);
 const dot=(q,r,c)=>bar(add(q,up,-r*.5),add(q,up,r*.5),r,r,c);
 function ring(q,r,width,axis=up,mode=1,gain=1,phase=0){
   if(r<2)return;
   const [x,y]=axes(axis);
   tube(series(37,u=>radial(q,x,y,2*PI*u,r)),width,mode,gain,5,phase);
 }
 function jet(from,to,r,f){
   const d=add(to,from,-1),length=Math.hypot(...d);
   if(length<1||r<1||f<.005)return;
   const axis=unit(d),[x,y]=axes(axis);
   // Reserve the first vertices for a depth-writing, capped cylinder.
   // A player looking straight into the attack must see a solid disc.
   const mid=series(25,u=>add(from,d,u));
   const cap=min(.5,length*.002);
   tube([add(from,axis,-cap),...mid,add(to,axis,cap)],[0,...mid.map(()=>r),0],6,f,32);
   const throat=a.opening.throat;
   if(throat){
     const base=[...throat.map(s=>s.center),from];
     const widths=[...throat.map((s,i)=>s.radius*(i===0?0:.88)),r];
     tube(base,widths,6,f,32);
     tube(base,widths.map(w=>w*1.13),1,f,24);
   }
   tube(mid,r*1.025,1,.58*f,32);tube(mid,r*1.24,4,f,24);
   for(let j=0;j<4;j++){
     const path=series(55,(u,i)=>radial(add(from,d,u),x,y,j*1.57+u*length*.0011-t*6+sin(i*2+t*11)*.13,r*(1.08+.055*sin(i*43-j+t*9))));
     tube(path,r*(j%2?.024:.044),0,.8*f,5);
   }
   for(let j=0;j<5;j++)ring(add(from,d,(j*.2+t*.94)%1),r*1.16,r*.034,axis,1,f);
 }
 if(a?.mouth){
   const q=a.opening.center,k=a.charge,f=a.strength;
   const dir=a.opening.direction,[x,y]=axes(dir);
   if(a.beam)jet(a.beam.from,a.beam.to,a.beam.radius,f);
   if(a.id==='beam'||a.id==='legion'||a.id==='cry'){
     const r=k*(450+40*sin(t*17))*(1-(a.id==='beam'?.94:.48)*f);
     if(r>1){
       const ball=series(21,u=>add(q,dir,r*(2*u-1)));
       const radii=series(21,u=>max(1,r*Math.sqrt(4*u*(1-u))));
       tube(ball,radii,1,1,22);tube(ball,radii.map(v=>v*.62),0,.91,16);
       tube(ball,radii.map(v=>v*1.45),4,.9,16);
       for(let i=0;i<6;i++){
         const orbit=series(29,u=>radial(add(q,dir,r*.81*sin(u*6.28+i+t*4)),x,y,u*PI*2+t+i,r*(1.15+.27*cos(6*u+t*5+i))));
         tube(orbit,17,1,k,4);
       }
     }
     for(let i=0;i<270;i++){
       const m=(i*.618+t*(.38+.1*sin(i)))%1,theta=i*2.4+t*1.9;
       const v=radial(add(q,dir,(1-m)*1600),x,y,theta,120+1750*(1-m));
       bar(v,add(v,unit(add(q,v,-1)),36+124*m),16*k,16*k,i%4?ice:white,up,.12);
     }
     if(a.id==='cry')for(let i=0;i<3;i++)ring(q,7500*((i/3+t*.57)%1),35,dir,0,f);
   }
   if(a.id==='ram'||a.id==='veil'){
     const points=series(37,(_,i)=>courseVector(p,[wave[i*32+12],wave[i*32+13],wave[i*32+14]]));
     const veil=a.id==='veil';
     const r=series(37,u=>300+1520*pow(sin(PI*(.13+.85*u)),1.6)+40*cos(u*22-t*7));
     const opacity=veil?.66*sin(a.dissolve*PI)+.038:k;
     tube(points,r,1,opacity,24);tube(points,r.map(x=>x*1.16),4,opacity,20);
     for(let j=0;j<10;j++){
       const line=points.map((v,i)=>radial(v,x,y,j*.628+i*.24+t*3,r[i]*(1+.09*sin(i+j*t))));
       tube(line,22,1,opacity,4);
       for(let i=0;i<35;i+=2){
         const v=line[i],g=(t+i*.15+j*.53)%1;
         const w=add(v,dir,-g*860);
         dot(w,veil?14:22*opacity,i%3?ice:blue);
       }
     }
     if(!veil)for(let i=0;i<4;i++)ring(add(q,dir,-i*350),920+320*i,40,dir,1,f);
   }
 }
 for(const b of e.entities){
   if(b.age<0||b.kind==='spirit')continue;
   const q=local(p,b.at),u=b.age;
   if(b.kind==='wyrm')wyrm(b,p,t,tube,bar);
   if(b.kind==='spire'){
     const z=b.top??-b.depth,r=b.radius,g=b.power;
     const base=add(q,up,-b.depth);
     ring(q,r*(1.8+.3*sin(t*9)),24,up,0,1);
     ring(q,r*(1+3*((u*.8)%1)),32,up,2,.76);
     if(b.depth>10)ring(base,r*2.1,25,up,1,.94);
     const path=series(9,v=>add(base,up,Math.max(8,z+b.depth)*v));
     tube(path,r*(.12+.51*g),0,.17+g*.78,8);
     tube(path,r,1,.38+g*.55,10,b.seed);
     if(z>-b.depth){
       tube(path,r*2.2,4,g,8);
       for(let j=0;j<2;j++)tube(path.map((v,i)=>radial(v,X,Y,i*1.4+PI*j+t*4,r*1.44)),18,2,g,4);
     }
     for(let i=0;i<20;i++){
       const phase=(i*.37+u)%1;
       dot(radial(add(q,up,phase*(g*1780+220)),X,Y,i*2.4,r*(1+phase)),18+13*g,ice);
     }
   }
   if(b.kind==='rock'){
     const dest=local(p,b.mark),r=b.radius,dir=unit(b.v),[x,y]=axes(dir);
     ring(dest,r*2.3,Math.max(1,r*.1),up,3,1);
     ring(dest,r*(2.3+4*sat(1-u/b.fall)),r*.085,up,3,1);
     const trail=series(11,v=>add(q,dir,-v*r*13));
     tube(trail,series(11,v=>r*(1.28-v*1.24)),3,1,10,b.seed);
     for(let i=0;i<31;i++){
       const w=radial(add(q,dir,r*sin(i)*.75),x,y,i*2.4+t*3,r*(.52+.27*cos(i)));
       bar(w,add(w,dir,r*(.61+.29*cos(i))),r*.88,r*.66,[0x2e1c32,0x6c3642,0x382840,0xff9838][i%4],y,.74);
     }
   }
   if(b.kind==='funnel'){
     const k=b.power;
     const path=series(39,h=>add(q,[560*sin(6*h+t)*h,430*h*cos(h*7+t),h*(b.height+b.depth)-b.depth]));
     const w=series(39,h=>k*(460+2300*h*h+115*sin(8*h+t)));
     tube(path,w,5,k,24);
     for(let i=0;i<11;i++){
       const spiral=path.map((v,j)=>radial(v,X,Y,i*2.4+b.phase*2+j*.41,w[j]*(.86+.23*sin(i*4+j*.25))));
       tube(spiral,42+7*i,i%3?5:1,k,5,i);
     }
     for(let i=0;i<5;i++)ring(q,600+((i*.2+u*.38)%1)*3100,64,up,2,k);
     for(let i=0;i<280;i++){
       const h=(i*.618+t*.25)%1,j=Math.floor(h*38);
       dot(radial(path[j],X,Y,b.phase*2+i+j*.37,w[j]*1.3),k*(26+i%48),i%3?ice:0x34759d);
     }
   }
   if(b.kind==='blast'){
     const g=u/b.life,r=(b.power*1140)*g;
     ring(q,r,35,up,b.wet?2:3,1-g);
     for(let i=0;i<43;i++){
       const v=radial(add(q,up,r*(1-g)*(1+sin(i)*.66)*2.7),X,Y,i*2.4,r*(1+cos(i)*.44));
       bar(v,add(v,up,168*(1-g)),44*(1-g),44*(1-g),b.wet?ice:i%2?0xff9738:0x442938,up,.2);
     }
   }
   if(b.kind==='wake')ring(q,750+u*1640,76,b.axis,1,1-u/b.life);
 }
}
