import {stone,bone,iron,oak,brass,ink} from './architecture.js';
const {sin,cos,PI,max,min,ceil}=Math;
const lerp=(a,b,t)=>a+(b-a)*t;

export function civic({block:B,local,beam,sign,road,stats,ground}){
 const green=0x24615c,cream=0xf3e3c7,blue=0x2a516b;
 function lamp(b,x,z){
   for(const [y,w,h,c] of [[.16,.38,.32,iron],[.57,.212,.51,iron],[1.94,.092,2.35,iron],[3.13,.44,.112,brass],[3.44,.337,.519,0xffe392],[3.74,.48,.104,iron],[3.86,.254,.14,iron],[3.99,.076,.17,brass]])
     b(x,y,z,w,h,w,c,c===0xffe392?6:0,y<2);
 }
 function rail(b,x,z,along,w){
   const put=(u,y,d,h,c,solid=true)=>b(x+(along?u:0),y,z+(along?0:u),along?d:.071,h,along?.071:d,c,0,solid);
   put(0,.112,w,.18,iron);put(0,1.03,w,.081,brass);
   const count=ceil(w/.286);
   for(let i=0;i<count;i++)put(w*((i+.5)/count-.5),.567,.046,.889,iron,false);
   put(0,.561,w,.052,iron);
 }
 function fountain(b,x,z){
   // Carved, dry bowls. Water belongs exclusively to the existing simulation.
   for(let i=0;i<16;i++){
     const a=i*PI/8;
     b(x+2.24*cos(a),.248,z+2.24*sin(a),.254,.496,.91,stone,2,true,a);
     b(x+2.24*cos(a),.529,z+2.24*sin(a),.358,.081,.94,bone,0,true,a);
   }
   for(const [y,r,h,c] of [[.145,1.61,.29,stone],[.452,.78,.34,iron],[.845,.381,.49,green],[1.144,.69,.126,brass],[1.27,1.17,.132,green],[1.4,1.32,.128,brass],[1.73,.192,.546,green],[2.08,.549,.16,green],[2.189,.693,.069,brass],[2.434,.142,.422,green],[2.712,.191,.224,brass]]){
     for(let j=0;j<8;j++)b(x,y,z,r*2,h,r*.394,c,0,true,PI*j/8);
   }
   stats.fountains++;
 }
 function square(x,v,name,dir,stairs=true){
   const h=road(x,v)+.12,z=v+dir*15;
   const b=local(x,h,z,dir);
   b(0,-.525,0,25.6,1.05,17.90,0xbeb3a4,2);
   for(const s of [-1,1]){
     for(const a of [-1,1]){
       lamp(b,10.8*s,a*6.83);
       const drop=max(1.4,h-ground(x+s*11,z+dir*a*7.4)+.24);
       b(s*11,-drop/2-.373,a*7.4,1.34,drop-.746,1.47,stone,1);
       rail(b,12.55*s,5.35*a,false,6.9);
       rail(b,7.5*s,8.73*a,true,9.71);
     }
     for(const k of [-1,1]){
       const u=s*7.7,d=k*4.692;
       for(let i=0;i<5;i++)b(u,.455,d-.216+i*.108,2.34,.068,.098,oak,3);
       for(let i=0;i<4;i++)b(u,.631+.101*i,d+.261*k,2.34,.098,.072,oak,3);
       for(const t of [-1,1])b(u+t*.944,.237,d,.098,.474,.578,iron);
     }
     b(4.4*s,.018,0,.241,.027,17.72,0x897665,0,false);
   }
   if(!stairs){
     rail(b,0,8.73,true,5.29);
   }else{
   // Survey the landing beyond the back gate. Leave the original
   // trees and the ground under the stairs untouched.
   const landing=ground(x,v+dir*37.2);
   const start=23.95,run=37.2-start,n=ceil(run/.295);
   for(let i=0;i<n;i++){
     const t=(i+.5)/n,d=start+run*t,top=lerp(h,landing,(i+1)/n);
     const base=min(top-.35,ground(x,v+dir*d)-.24);
     B(x,(top+base)/2,v+dir*d,3.48,top-base,run/n,stone,2);
     if(i%4===0)for(const s of [-1,1])
       B(x+1.65*s,top+.473,v+dir*d,.067,.95,.067,iron);
   }
   for(const s of [-1,1]){
     const u=x+s*1.65;
     beam([u,h+.931,v+dir*start],[u,landing+.931,v+dir*(start+run)],.087,brass);
   }
   }
   fountain(b,0,0);
   b(-3.56,1.41,-7.54,.098,2.82,.098,iron);
   b(-3.56,2.48,-7.54,3.49,.56,.151,green);
   b(-3.56,2.48,-7.54-dir*.093,3.31,.433,.037,0xffffff,sign(name,'#1d4845'),false);
   stats.squares++;
 }
 // Inclined slabs run in either direction. The collision sample uses
 // their analytic top plane even on the ramps above the river.
 function strip(x,z,span,width,h0,h1,across=false,mat=2,colour=0xc5bcae){
   const grade=(h1-h0)/span,p=Math.atan(grade),d=.584,t=(h0+h1)/2;
   B(x+(across?0:1)*d*sin(p)/2,t-d*cos(p)/2,z+(across?1:0)*d*sin(p)/2,
     span/cos(p),d,width,colour,mat,true,across?PI/2:0,p,{x,z,across,top:t,grade,span:span/2});
 }
 // A bridge may be owned by two chunks. Split the deck exactly at the
 // midpoint and give each approach one tower, including its own cables.
 function bridge(x,style,south,half=0){
   const h0=road(x)+.12,h1=road(x,south)+.12;
   const peak=half?max(h0,h1)+1.6:max(h0,h1,style?4.3:9.4);
   const height=z=>lerp(peak,z<south/2?h0:h1,max(0,1-(min(z,south-z)-6.05)/(half?44:115)));
   const start=half<0?south/2:6.05,end=half>0?south/2:south-6.05;
   for(let i=0;i<ceil((end-start)/3);i++){
     const a=start+3*i,b=min(a+3,end),z=(a+b)/2,h=height(z);
     strip(x,z,b-a,9.26,height(a),height(b),true,style?3:2,style?0xb18969:0xd4c8ab);
     const f=local(x,h,z);
     for(const s of [-1,1]){
       const u=x+s*4.481;
       for(const y of [.14,.61,1.122])beam([u,height(a)+y,a],[u,height(b)+y,b],.084,style?blue:green);
       f(s*4.473,.575,0,.13,1.15,.138,iron);
       if(i%6===1)lamp(f,s*3.925,0);
       for(let j=0;j<8;j++)f(s*4.481,.572,(b-a)*((j+.5)/8-.5),.065,1.128,.038,iron);
       if(i%13===2){
         f(s*3.19,-11,0,1.95,21.3,2.64,stone,1);
         f(s*3.19,-1.005,0,2.79,.869,3.15,iron);
       }
     }
   }
   // Clear central openings, separate masonry piers and elevated catwalks.
   for(const v of half?[south*(half>0?.41:.59)]:[south*.41,south*.547]){
     const b=local(x,height(v),v);
     for(const s of [-1,1]){
       const l=x+s*4.431;
       for(const dir of [-1,1])for(let j=0;j<16;j++){
         const p=k=>[l,height(v)+1+15*(1-k/16)**2,v+dir*k*(dir<0&&v<south/2||dir>0&&v>south/2?(half?2.88:4.74):south*(half?.18:.137)/32)];
         beam(p(j),p(j+1),.361,style?blue:green);
         const [u,y,z]=p(j);
         beam([u,height(z)+1,z],[u,y,z],.087,iron);
       }
     }
     portal(b,style);
   }
   stats.bridges++;
 }
 function portal(b,style){
   for(const s of [-1,1]){
       for(const [y,w,h,c] of [[-6,5.2,13,stone],[6.24,4.56,12.5,cream],[12.71,5.22,.48,brass],[15.24,4.32,4.67,stone],[17.73,4.72,.52,cream]])
         b(s*5.545,y,0,w,h,w,c,2);
       for(let j=0;j<13;j++)b(s*5.545,18+j*.393,0,4.74-.35*j,.394,4.74-.35*j,style?blue:green);
       for(let k=0;k<3;k++)for(const a of [-1,1]){
         b(s*5.545,2.2+k*3.61,a*2.316,1.32,2.39,.13,ink);
         b(s*5.545,2.2+k*3.61,a*2.411,.103,2.39,.08,brass);
       }
   }
     b(0,12.55,0,7.61,1.97,3.426,stone,2);
     for(let k=-3;k<=3;k++)for(const s of [-1,1])b(k*.869,12.52,s*1.763,.511,1.14,.14,blue);
 }
 return {lamp,rail,square,strip,bridge,portal};
}
