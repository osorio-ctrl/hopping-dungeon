import {deck,random} from './body.js';
const {sin,cos,PI}=Math;
export function fountain(g,x,y,z){
 const {box,beam}=g;
 for(const k of [-1,1]){
   box(x+49*k,y+25,z,5,16,80,0x948d84);
   box(x,y+25,z+37*k,101,16,5,0x948d84);
 }
 g.layer=6;
 box(x,y+25,z,95,10,73,0x319daa);
 g.layer=11;
 // Travelling highlights move along each parabolic jet.
 for(let j=0;j<12;j++){
   const a=j*PI/6;
   let prev;
   for(let i=0;i<=17;i++){
     const t=i/17,r=11+24*t;
     const p=[x+cos(a)*r,y+67+83*t-120*t*t,z+sin(a)*r*.86];
     if(prev)beam(prev,p,1.14,1.14,0x75ceea,.55);
     prev=p;
   }
 }
 g.layer=0;
}
export function spillway(g,x,start,end){
 const y=deck(x),rand=random(x),{box}=g;
 g.group('Acueducto '+x,x);
 const len=end-start;
 box(x,y-13,start+len/2,39,18,len,0x454957);
 for(const k of [-1,1])box(x+19*k,y-3,start+len/2,5,17,len,0x82777d);
 g.layer=6;
 for(let i=0;i<30;i++)box(x,y-4,start+len*(i+.5)/30,34,6,len/30+.15,0x307e92);
 g.layer=7;g.detail=2;
 g.group('Cascada '+x,x);
 for(let i=0;i<870;i++){
   const d=.18+rand()*.55;
   g.fin=1+rand();
   box(x+31*(rand()-.5),y-1.6+rand(),end-.35,d,.62+rand()*.87,d*1.5,0x8cdde8,.36);
 }
 g.layer=0;g.detail=0;g.fin=0;
}
