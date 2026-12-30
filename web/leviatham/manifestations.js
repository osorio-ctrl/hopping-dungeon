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
 // Carry a frame down the spine, so the crests follow bends and dives.
 let right=R;
 const fins=path.map((v,i)=>{
   const f=unit(add(path[i-1]||v,path[i+1]||v,-1));
   const normal=unit(cross(right,f));
   right=unit(cross(f,normal));
   return [right,normal];
 });
 for(const side of [-1,1]){
   const stripe=path.map((v,i)=>radial(v,...fins[i],side*1.36+.26*sin(i*.46-t*4),width[i]*1.06));
   tube(stripe,width.map(w=>w*.085),0,.94,5);
   for(let j=0;j<4;j++){
     const crest=path.slice(0,13).map((v,i)=>{
       const amp=1+sin(i*PI/12)*(.85+.24*j);
       return radial(v,...fins[i],side*(.35+j*.34+.23*sin(i*.61-t*5)),width[i]*amp);
     });
     tube(crest,series(13,u=>4+26*(1-u)),j%2?5:0,.94,5,j);
   }
 }
 for(const at of b.foam||[]){
   const base=local(p,at);
   const jet=series(8,u=>radial(add(base,[0,0,1],110*sin(u*PI)),R,F,t*.8+u*3.7,164+66*u));
   tube(jet,series(8,u=>3+32*sin(PI*u)),5,.9,4);
 }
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
   const f=unit(add(path[i-1],path[i+1],-1)),[x,z]=fins[i],w=width[i];
   const tip=add(add(path[i],z,w*1.64),f,-85);
   bar(add(path[i],z,w*.72),tip,w*.52,w*.52,ice,x,.04);
   for(const side of [-1,1]){
     const q=add(path[i],x,side*w*.82);
     bar(q,add(add(q,f,-119),x,side*w*(i%7===0?.91:.23)),w*.7,w*.51,i%3?0x299dc7:ice,z,.07);
   }
 }
}
export function paint(a,e,p,wave,tube,segment,detail=0){
 const reduced=detail>0,low=detail>1;
 const t=e.time,up=[0,0,1],X=[1,0,0],Y=[0,1,0];
 const bar=(v,w,r,d=r,c=ice,n=up,end=1)=>segment(v,w,r,d,c,n,end);
 const dot=(q,r,c)=>bar(add(q,up,-r*.5),add(q,up,r*.5),r,r,c);
 function ring(q,r,width,axis=up,mode=1,gain=1,phase=0,steps=reduced?24:36){
   if(r<2)return;
   const [x,y]=axes(axis);
   tube(series(steps+1,u=>radial(q,x,y,2*PI*u,r)),width,mode,gain,reduced?4:5,phase);
 }
 // All capped shafts precede the translucent layers in the shared stream.
 function shaft(from,to,axis,length,r,gain,sides,phase=0){
   const cap=min(.5,length*.002);
   const mid=series(sides>20?17:6,u=>add(from,axis,length*u));
   tube([add(from,axis,-cap),...mid,add(to,axis,cap)],[0,...mid.map(()=>r),0],6,gain,sides,phase);
   return mid;
 }
 function mantle(mid,r,f,sides,phase=0){
   tube(mid,r*1.025,1,.58*f,sides,phase);
   tube(mid,r*1.24,4,f,max(8,sides-6),phase);
 }
 const columns=new Map();
 for(const b of e.entities){
   if(b.kind!=='spire'||b.age<0||!(b.power>.005))continue;
   const length=b.top+b.depth;
   if(length<1)continue;
   const base=add(local(p,b.at),up,-b.depth);
   const r=b.radius*smooth(min(1,b.power*2.4));
   const mid=shaft(base,add(base,up,length),up,length,r,b.power,low?10:reduced?12:18,b.seed);
   columns.set(b,{mid,r,length});
 }
 function jet(from,to,r,f){
   const d=add(to,from,-1),length=Math.hypot(...d);
   if(length<1||r<1||f<.005)return;
   const axis=unit(d),[x,y]=axes(axis);
   const mid=shaft(from,to,axis,length,r,f,reduced?24:32);
   const throat=a.opening.throat;
   if(throat){
     const base=[...throat.map(s=>s.center),from];
     const widths=[...throat.map((s,i)=>s.radius*(i===0?0:.88)),r];
     tube(base,widths,6,f,32);
     tube(base,widths.map(w=>w*1.13),1,f,24);
   }
   mantle(mid,r,f,reduced?20:32);
   for(let j=0;j<(low?2:4);j++){
     const path=series(reduced?35:55,(u,i)=>radial(add(from,d,u),x,y,j*1.57+u*length*.0011-t*6+sin(i*2+t*11)*.13,r*(1.08+.055*sin(i*43-j+t*9))));
     tube(path,r*(j%2?.024:.044),0,.8*f,5);
   }
   for(let j=0;j<5;j++){
     const v=(j*.2+t*.94)%1;
     ring(add(from,d,v),r*(1.08+.64*v),r*.034,axis,1,f*(1-v));
   }
   // Short, branching discharges stream outwards from the ionised rim.
   for(let i=0;i<(low?5:reduced?8:12);i++){
     const start=(i*.618+t*.76)%1,angle=i*2.4+t*.8;
     const arc=series(13,(u,j)=>radial(add(from,d,start+u*min(.11,1-start)),x,y,
       angle+.7*u+.11*sin(t*21+j*7),r*(1.04+sin(u*PI)*(.43+.26*sin(17*j+i+t*13)))));
     tube(arc,series(13,u=>r*(.028-.025*u)),0,f,4);
     tube([arc[5],add(arc[6],axis,-r*.18),radial(arc[7],x,y,angle,r*.38)],[r*.017,r*.01,0],0,f,4);
   }
   const track=a.beam.track;
   if(track){
     const lo=local(p,track.from),delta=add(local(p,track.to),lo,-1);
     const side=unit(cross(up,axis));
     for(const sign of [-1,1]){
       const wall=series(35,(u,i)=>add(add(add(lo,delta,u),side,sign*r*(1.08+.17*sin(18*u-t*4))),up,
         r*(.19+.24*sin(u*PI)+.09*sin(i*8-t*11))));
       tube(wall,r*.28,5,f,8,sign);
       tube(wall.map(v=>add(v,up,r*.21)),r*.08,0,f,5);
       for(let i=0;i<54;i++){
         const u=(i*.618+t*.86)%1,base=wall[i%wall.length];
         const v=add(add(base,side,sign*r*u*.81),up,r*3.3*u*(1-u));
         bar(v,add(add(v,side,sign*r*.09),up,r*(.19-.38*u)),r*.049,r*.042,i%3?ice:blue,up,.2);
       }
     }
   }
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
     for(let i=0;i<(low?85:reduced?156:270);i++){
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
     const strands=low?6:reduced?8:10;
     for(let j=0;j<strands;j++){
       const line=points.map((v,i)=>radial(v,x,y,j*2*PI/strands+i*.24+t*3,r[i]*(1+.09*sin(i+j*t))));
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
     const r=b.radius,g=b.power,core=columns.get(b);
     const base=add(q,up,-b.depth),sides=low?12:reduced?16:24;
     // Keep the ground warning and the sea-floor source during charge.
     ring(q,r*(1.8+.3*sin(t*9)),24,up,0,1,b.seed,sides);
     if(!low||!core)ring(q,r*(1+3*((u*.8)%1)),32,up,2,.76,b.seed,sides);
     if(b.depth>10)ring(base,r*2.1,25,up,1,.94,b.seed,sides);
     if(core){
       const {mid,length,r:width}=core;
       mantle(mid,width,g,low?9:reduced?12:16,b.seed);
       // The leading cap burns through the water before breaking the surface.
       const tip=mid[mid.length-1];
       ring(tip,width*1.12,width*.09,up,0,g,b.seed,sides);
       if(!low)tube([add(tip,up,-width*.5),tip,add(tip,up,width*.46)],
         [width*1.1,width*1.32,width*.06],1,g,sides,b.seed);
       const at=(v,a,d)=>radial(add(base,up,v*length),X,Y,a,d*width);
       // Rising streamers, split corona bolts and travelling pressure rings.
       for(let j=0;j<(low?1:2);j++){
         const theta=b.seed+j*PI-u*6;
         tube(series(low?12:21,(v,i)=>at(v,theta+v*length*.0011+.12*sin(i*7+t*13),
           1.09+.05*sin(i*43-j+t*9))),width*(j?.026:.048),0,.86*g,4);
         const v=(u*.86+j*.5)%1;
         ring(add(base,up,v*length),width*(1.09+.57*v),width*.045,up,1,g*(1-v),b.seed,sides);
       }
       for(let j=0;j<(low?2:reduced?3:6);j++){
         const start=(j*.618+u*.74)%1,a=b.seed+j*2.4+t*.8;
         const arc=series(9,(v,i)=>at(start+v*min(.16,1-start),a+.6*v+.14*sin(t*18+7*i),
           1.04+sin(PI*v)*(.52+.27*sin(i*17+j+t*13))));
         tube(arc,series(9,v=>width*(.045-.041*v)),0,g,4);
         if(!reduced)tube([arc[4],at(min(1,start+.04),a-.22,1.5),at(min(1,start+.07),a-.31,1.72)],
           [width*.024,width*.014,0],0,g,4);
       }
     }
     for(let i=0;i<(low?6:reduced?11:20);i++){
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
     // The waist stays at sea level even above a deep trench.
     const path=series(low?39:57,h=>{
       const z=h*(b.height+b.depth)-b.depth,v=z/b.height;
       return add(q,[620*sin(6*v+t)*v,510*v*cos(v*7+t),z]);
     });
     const w=path.map(v=>{
       const h=(v[2]-q[2])/b.height;
       return k*(b.core+2450*max(0,h)**2+90*sin(10*h+t)+430*Math.exp(-Math.abs(h)*22));
     });
     tube(path,w,5,k,reduced?20:28);
     tube(path,w.map(r=>r*.57),1,k,16);
     // Inward curling breakers accelerate and climb into the throat.
     const breakers=low?5:7;
     for(let i=0;i<breakers;i++){
       const sheet=series(35,u=>{
         const v=1-u,theta=i*PI*2/breakers+b.phase*(.5+u*.5)+b.hand*u*4.8;
         const r=(620+2950*v*v)*(1+.045*sin(i+u*23+t*5));
         return radial(add(q,up,18+k*(870*u**5+54*sin(i+u*21-t*6))),X,Y,theta,r);
       });
       const widths=series(35,u=>k*(9+135*sin(PI*u)**.7));
       tube(sheet,widths,5,k,6,i);
       tube(sheet.map((v,j)=>add(v,up,widths[j]*.86)),widths.map(r=>.22*r),0,.82*k,4);
     }
     for(let i=0;i<(low?8:11);i++){
       const spiral=path.map((v,j)=>{
         const s=j*38/(path.length-1);
         return radial(v,X,Y,i*2.4+b.phase*2+s*.41,w[j]*(.86+.23*sin(i*4+s*.25)));
       });
       tube(spiral,42+7*i,i%3?5:1,k,5,i);
     }
     // Carry the breaking whitewater lip all the way up the bent funnel.
     const lips=low?5:8;
     for(let i=0;i<lips;i++){
       const h=(i/lips+u*.43)%1;
       const arc=series(28,v=>radial(add(q,up,b.height*(h+.085*v)),X,Y,
         b.phase*1.3+i*2.51+v*3*b.hand,(690+2820*h*h)*(1+.08*sin(i+v*7+t))));
       const widths=series(28,v=>k*(6+93*sin(v*PI)));
       tube(arc,widths,5,k*(1-h*.32),6);
       tube(arc.map((v,j)=>add(v,up,widths[j]*.86)),widths.map(r=>.22*r),0,k*.8,4);
     }
     for(let i=0;i<(low?140:reduced?210:280);i++){
       const h=(i*.618+t*.25)%1,j=Math.floor(h*(path.length-1));
       const theta=b.phase*2+i+j*.37;
       const v=radial(path[j],X,Y,theta,w[j]*(1.04+.44*cos(i)));
       const twig=!b.wet&&i%4===0;
       bar(v,add(v,[-sin(theta)*b.hand,cos(theta)*b.hand,.69],k*(64+i%137)),
         k*(16+i%36),k*(14+i%38),twig?0x614736:i%3?ice:0x34759d,up,twig?.83:.08);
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
