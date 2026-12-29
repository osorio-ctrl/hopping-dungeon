// Voxel props in local street coordinates. Positive z faces the shop window.
import {random} from './body.js';
const {cos,sin,PI,abs,min,max,round,floor}=Math;
const iron=0x273049,slate=0x414668,stone=0xe9c89d,ivory=0xffe7bd,brass=0xf3a840,
 copper=0x27757a,blue=0x285093,red=0xd42d43,pane=0x254669,glow=0xffcf68,wood=0xa3523d;
const sides=[-1,1];
function local(g,x,y,z,a=0){
 const c=cos(a),s=sin(a);
 return (u,h,v,w,b,d,col,e=0,yaw=0)=>g.box(x+c*u+s*v,y+h,z+c*v-s*u,w,b,d,col,e,a+yaw);
}
function lamp(b,u,z,h=13){
 b(u,1,z,2.3,2.2,2.3,iron);b(u,2.4,z,1.65,.8,1.65,brass);
 b(u,h*.48,z,.81,h*.94,.81,iron);
 b(u,h-2.4,z,1.52,.8,1.52,brass);
 b(u,h-1.4,z,3.1,.7,3.1,iron);
 b(u,h+.45,z,2.35,3.1,2.35,glow,1.38);
 for(const a of sides)for(const v of sides)b(u+a*1.2,h+.42,z+v*1.2,.26,3.4,.26,iron);
 b(u,h+2,z,3.9,.65,3.9,iron);b(u,h+2.7,z,2.6,.8,2.6,copper);b(u,h+3.6,z,.85,1.3,.85,brass);
}
function seat(b,x,z){
 for(const s of sides){
   b(x+s*2.55,1.12,z,.55,2.25,2.4,iron);
   b(x+s*2.55,2.5,z-1,.54,3.2,.52,iron);
   b(x+s*2.55,2.4,z,.64,.4,2.6,brass);
 }
 for(let i=0;i<3;i++){
   b(x,1.55,z-.7+i*.72,6.8,.42,.56,i===1?wood:0xca7846);
   b(x,2.42+i*.68,z-1.09,6.8,.49,.38,i===1?wood:0xd5844b);
 }
}
function sign(b,x,z,type){
 b(x,3.7,z,.53,7.6,.52,iron);
 if(type===0){
   b(x,7.4,z,4,3,.58,red);b(x,7.4,z,3,4,.58,red);b(x,7.4,z,2.95,.87,.86,ivory);
 }else if(type===1){
   for(const s of sides){
     b(x,7+s,z,5,.9,.58,red);b(x+s*2,7,z,.82,2,.58,red);
   }
   b(x,7,z,6.5,1.2,.94,blue);
   for(let k=-3;k<=3;k++)b(x+k*.67,7,z,.36,.54,1,ivory);
 }else{
   b(x,7,z,5,3,.7,blue);b(x,7,z,3.5,.46,.93,ivory);
   for(const s of sides)b(x+.97,7+s*.56,z,.7,.66,.94,ivory);
 }
}
function phone(b,x,z){
 b(x,4.4,z,4.8,8.8,4.8,red);b(x,.42,z,5.3,.84,5.3,iron);
 b(x,9,z,5.5,.6,5.5,0xb51e38);b(x,9.55,z,4.4,.58,4.4,red);
 b(x,10,z,3.3,.48,3.3,red);
 for(const s of sides){
   b(x,8,z+s*2.42,3.8,1,.16,ivory,.65);b(x+s*2.42,8,z,.16,1,3.8,ivory,.65);
   for(let i=-4;i<=4;i++)b(x+i*.38,8,z+s*2.55,.23,.54,.18,iron);
   for(let j=0;j<5;j++)for(let i=-1;i<=1;i++){
     b(x+i*1.13,1.8+j*1.16,z+s*2.41,.89,.94,.16,pane);
     b(x+s*2.41,1.8+j*1.16,z+i*1.13,.16,.94,.89,pane);
   }
 }
 b(x+1.9,3.9,z+2.56,.34,1,.34,brass);
}
function omnibus(b,x,z){
 b(x,5.9,z,8,10.2,29,red);b(x,11.2,z,7.75,.73,28,ivory);
 b(x,6,z,8.26,.48,29.2,brass);
 for(const s of sides){
   for(let i=-3;i<=3;i++)for(const h of [4.1,8.6]){
     b(x+s*4,h,z+i*3.87,.22,2.85,3.42,iron);
     b(x+s*4.13,h+.14,z+i*3.87,.16,2.18,2.96,i%3===0?glow:pane,i%3===0?.8:0);
   }
   for(const q of sides){
     b(x+s*3.64,1.82,z+q*9.52,1.54,3.64,3.64,iron);
     b(x+s*4.4,1.82,z+q*9.52,.26,1.85,1.85,stone);
   }
   b(x,4.54,z+s*14.54,7.1,3.1,.25,pane);b(x,8.8,z+s*14.54,7.1,2.9,.25,pane);
   b(x,4.54,z+s*14.72,.26,3.1,.18,iron);b(x,8.85,z+s*14.72,.25,3,.18,iron);
   b(x,1.02,z+s*14.63,7.9,.58,.44,slate);b(x,1.85,z+s*14.62,2,.67,.34,brass);
   b(x+s*4.28,4.31,z+9,.27,6.85,5,iron);
   for(const t of sides)b(x+s*4.46,4.6,z+9+t*1.18,.17,5,1.83,pane);
   b(x+4.4*s,5.81,z+13.2,1.4,.4,.61,iron);b(x+5*s,5.33,z+13.3,.62,1.2,.56,slate);
   b(x,6.56,z+s*14.64,5,1,.28,iron);b(x,6.57,z+s*14.85,3,.47,.21,glow,1.3);
   for(const q of sides)b(x+q*2.84,2.28,z+s*14.62,1.04,.79,.31,s===1?glow:red,1.35);
 }
}
export function streetFurniture(g,{road,ground,owner,n,xAt,zAt}){
 const rand=random(1171),mark=new Set();
 const stats={lamps:0,benches:0,signs:0,paving:0};
 g.layer=6;g.group('Calles · bordillos y baldosas');
 const dirs=[1,n,-1,-n];
 for(let i=n;i<road.length-n;i++){
   if(!road[i]||road[i]<1118||i%n<2||i%n>=n-2)continue;
   const x=xAt(i),z=zAt(i);
   if(abs(x-5092+.19*z)<66&&abs(z)<344)continue;
   for(let j=0;j<4;j++){
     const d=dirs[j],k=i+d;
     if(road[k]||owner[k]||!ground[k]||abs(ground[k]-road[i])>3)continue;
     const key=round(xAt(k)/5)*600+round(zAt(k)/5);
     if(mark.has(key))continue;
     mark.add(key);
     const y=max(ground[k],road[i])+.94;
     const b=local(g,xAt(k),y,zAt(k),-PI/2-j*PI/2);
     g.detail=1;b(0,-.95,0,4.98,1.9,4.98,rand()<.5?0xb8a6a4:0xcab9af);
     b(0,-.48,2,4.96,1.1,.84,stone);
     stats.paving++;
     g.detail=2;
     const a=rand();
     if(a<.042){lamp(b,0,0);stats.lamps++}
     else if(a<.069){sign(b,0,0,floor(rand()*3));stats.signs++}
     else if(a<.097&&!road[k+dirs[(j+1)%4]]&&!owner[k+dirs[(j+1)%4]]){seat(b,0,0);stats.benches++}
   }
 }
 g.detail=0;
 return stats;
}

function clock(b,x,y,z){
 b(x,y,z,21,21,1.6,iron);
 for(let j=-7;j<=7;j++){
   const w=2*round(Math.sqrt(59-j*j));
   b(x,y+1.2*j,z,w*1.23,1.21,2.1,ivory,.75);
 }
 for(let i=0;i<12;i++)b(x+7.6*sin(i*PI/6),y+7.6*cos(i*PI/6),z,1.25,1.25,2.56,wood);
 for(let j=0;j<6;j++){
   b(x-j*.85,y+j*.53,z,1.16,1.23,2.8,iron);
   b(x+j*.74,y+j,z,1.2,1.29,2.8,iron);
 }
 b(x,y,z,2.1,2.1,3,brass);
}
function pinnacle(b,x,y,z,r){
 for(let i=0;i<10;i++){
   const w=r*(1-i*.096);
   b(x,y+r*(.07+i*.14),z,w,r*.142,w,i===2||i===7?brass:i%2?0x2f697a:copper);
 }
 b(x,y+r*1.59,z,r*.073,r*.46,r*.073,brass);
 b(x,y+r*1.85,z,r*.12,r*.12,r*.12,glow,1.4);
}
export const bridgeAngle=-Math.atan(.19);
function bridge(g){
 g.group('London Bridge · Portal de las mareas');
 const b=local(g,5092,1150,0,bridgeAngle);
 b(0,-6,0,88,11.7,598,slate);b(0,-1,0,68,2,607,0x454356);
 for(let i=-22;i<=22;i++)b(0,.13,i*13,1.18,.28,6,ivory);
 for(const s of sides){
   for(let j=0;j<9;j++)b(0,-4.1-j*.85,s*(303+j*6),67-j,8,6.1,0x454356);
   for(let i=-29;i<=29;i++)b(33*s,1,i*10,17.8,.4,9.87,i%2?stone:0xdfb98d);
   b(33*s,-.12,0,19,2.15,604,stone);b(24*s,.31,0,1,.6,604,brass);
   for(const h of [-10,-4,3,6])b(43*s,h,0,2.8,2.1,606,h===-4?brass:copper);
   for(let i=-36;i<=36;i++)b(43*s,3.6,i*8.3,2.68,8,2.68,slate);
   for(let i=-9;i<=9;i++)if(abs(i)!==5)lamp(b,38*s,i*32,14);
   for(const t of sides){
     const x=32*s,z=t*159;
     b(x,-28,z,67,47,76,slate);
     for(const k of [-31,-22,-14,-5])b(x,k,z,69,2,78,k===-5?brass:0x8b7984);
     for(const a of sides)for(let j=-2;j<=2;j++){
       b(x+33*a,-20,z+14*j,4,30,5,0x9e8690);
       b(x+14*j,-20,z+38*a,5,30,4,0x9e8690);
     }
     b(x,-10,z,61,18,73,stone);
     b(x,65,z,35,132,47,stone);
     for(const h of [7,21,67,93,131])b(x,h,z,40,4,51,h===67?brass:ivory);
     for(const a of sides)for(const v of sides){
       const u=x+a*16,w=z+v*21;
       b(u,76,w,8,152,8,0xf6d6a5);
       for(let k=0;k<5;k++)b(u,31*k+12,w,9,2,9,0xb56a47);
       b(u,151,w,11,4,11,brass);pinnacle(b,u,153,w,14);
     }
     for(const a of sides){
       for(let k=-1;k<=1;k++)for(const h of [39,78,108]){
         b(x+k*8,h,z+a*23.6,5,15,1.6,iron);
         b(x+k*8,h,z+a*24,3,11,1.8,glow,1.17);
         b(x+k*8,h+8,z+a*23.8,3,3,1.8,iron);
         b(x+a*17.6,h,z+k*9,1.8,18,5,iron);
         b(x+a*18.1,h,z+k*9,1.8,15,3,glow,1);
       }
     }
     pinnacle(b,x,133,z,41);
   }
   for(let k=-37;k<=37;k++){
     const z=k*8,f=abs(z)/159,y=f<1?33+78*f*f:111-102*Math.pow((abs(z)-159)/137,.69);
     b(43*s,y,z,4.2,10,8.2,copper);b(43*s,y+5,z,4.3,2,8.3,brass);
     if(!(k%2))b(43*s,(y+4)/2,z,1.6,y-4,1.6,ivory);
   }
   const z=159*s;
   for(let k=-6;k<=6;k++)b(k*3.75,55-abs(k)**2*.4,z,4,9,36,ivory);
   b(0,66,z,54,22,34,stone);b(0,78,z,54,4,38,copper);
   for(const q of sides)clock(b,0,66,z+q*17.3);
   for(let j=-3;j<=3;j++)b(j*6,85,z,3.3,11,32,slate);
 }
 for(const s of sides){
   b(30*s,96,0,15,8,286,copper);b(30*s,108,0,16,3,285,brass);
   for(let i=-15;i<=15;i++)b(30*s,102,i*8.8,14,10,2.2,stone);
 }
 for(const t of sides)for(let k=-4;k<=4;k++)b(4.4*k,.22,t*255,2.6,.48,12,ivory);
 for(const t of sides){
   b(26*t,6,270*t,1.3,12,1.3,iron);
   b(26*t,11,270*t,3.6,8.4,3,iron);
   for(let i=0;i<3;i++)b(26*t,13.6-i*2.5,272*t,2.2,1.97,1.2,[red,brass,0x50ecc0][i],i===(t===1?2:0)?1.3:0);
 }
 omnibus(b,11,39);omnibus(b,-11,-102);
 // Low arches on Southwark Bridge, iron lattice on the railway crossing.
 for(const [x,z,a,len,w,rail] of [[3948,-277,-.315,568,55,false],[4362,-154,-.31,584,76,true],[3130,-420,-.034,734,18,false]]){
   const q=local(g,x,rail?1148:1144,z,a);
   q(0,-6,0,w,9,len,slate);
   for(const s of sides){
     q(s*w/2,2,0,3,5,len,rail?red:copper);
     for(let j=0;j<60;j++){
       const v=(j-29.5)*len/60,t=abs((j%15)-7)/7;
       q(s*w/2,rail?6+24*(1-t*t):-8-21*t*t,v,4,8,len/60+1,rail?red:brass);
       if(rail)q(s*w/2,15-10*t*t,v,2.5,26-18*t*t,2.5,wood);
       else if(j%5===0)lamp(q,s*(w/2-3),v,11);
     }
   }
   for(let j=-1;j<=1;j++)q(0,-26,j*len/4,w+10,49,22,stone);
 }
}
export function skyline(g,candidates){
 g.detail=0;g.layer=6;
 bridge(g);
 g.group('The Shard · agujas de cristal');
 const b=local(g,5350,1124,983);
 // Split glass blades, with different inclinations and broken tips.
 for(let j=0;j<4;j++){
   const a=j*PI/2+.3;
   for(let k=0;k<68-j*5;k++){
     const t=k/68,r=55*(1-t)+9,w=134*(1-t)+11,y=k*12;
     const x=cos(a)*r+15*t,z=sin(a)*r-14*t;
     b(x,y+6,z,27,12.3,w,[0x4f94b6,0x75ccd3,0x48759f,0x92d1de][j],0,-a);
     b(x,y+11,z,28,1.8,w+2,k%6===0?ivory:0x30557f,0,-a);
     for(const side of sides)b(x+side*sin(a)*w/2,y+6,z-side*cos(a)*w/2,29,13,4,ivory,.35,-a);
     for(let p=-3;p<=3;p++)if((p+3*k+j)%5===0)b(x+14*cos(a)-p*sin(a)*w/8,y+6,z+14*sin(a)+p*cos(a)*w/8,2,5,w/9,glow,1,-a);
   }
 }
 b(0,17,0,172,59,180,0x38607a);
 const chosen=[];
 for(const t of candidates.sort((a,b)=>b.r-a.r)){
   const {x,y,z,r}=t;
   if(chosen.some(a=>Math.hypot(a.x-x,a.z-z)<440)||Math.hypot(x-5350,z-983)<340)continue;
   chosen.push(t);
   g.group('Aguja · '+chosen.length,x);
   const q=local(g,x,y-5,z),h=min(65,r*1.26),style=chosen.length%4;
   if(style===2){
     q(0,53,0,h,112,h,stone);
     for(let k=0;k<6;k++)q(0,19*k,0,h+4,3,h+4,k%2?wood:ivory);
     for(const s of sides)clock(q,0,81,s*h/2);
     pinnacle(q,0,112,0,h*1.12);
   }else{
     const count=style===0?15:style===1?22:12;
     for(let k=0;k<count;k++){
       const f=k/count,a=style===1?f*2.14:0,w=h*(style===0?1-.68*f:style===1?.91+.14*sin(f*PI):1.28-.85*f*f);
       const cy=k*11;
       q(0,cy+5,0,w,11.3,w,style===1?0x398599:style===0?0xa54e5e:0x545d8d,0,a);
       q(0,cy+10,0,w+4,2.8,w+4,k%4===0?brass:ivory,0,a);
       for(const s of sides)for(const v of sides){
         const u=s*w*.47,l=v*w*.47;
         q(u*cos(a)+l*sin(a),cy+6,l*cos(a)-u*sin(a),5,11.6,5,glow,.89,a);
       }
       for(let side=0;side<4;side++){
         const theta=a+side*PI/2;
         for(let j=-2;j<=2;j++){
           const dx=j*w*.16,dz=w*.501;
           const lit=(k*17+j*5+side*3+chosen.length)%7<2;
           q(dx*cos(theta)+dz*sin(theta),cy+5,dz*cos(theta)-dx*sin(theta),w*.12,5,1.4,lit?glow:pane,lit?1:0,theta);
         }
       }
     }
     pinnacle(q,0,count*11,0,h*.59);
   }
   if(chosen.length>=12)break;
 }
 return {towers:chosen.length,bridges:4,spires:chosen};
}
const letters={T:[7,2,2,2,2],E:[7,4,6,4,7],A:[2,5,7,5,5],P:[6,5,6,4,4],U:[5,5,5,5,7],B:[6,5,6,5,6],I:[7,2,2,2,7],N:[5,7,7,7,5],K:[5,5,6,5,5],S:[7,4,7,1,7],O:[7,5,5,5,7]};
function lettering(b,word,x,y,z){
 for(let i=0;i<word.length;i++)for(let j=0;j<5;j++)for(let k=0;k<3;k++){
   if(letters[word[i]][j]&(4>>k))b(x+(4*i+k-2*word.length+1)*.81,y+(2-j)*.81,z,.79,.79,.62,0xffe796,1);
 }
}
export function embankment(g){
 g.group('Paseo · London Bridge');g.layer=6;g.detail=0;
 const b=local(g,5308,1127,-278,-.15);
 b(0,-13,0,186,25,87,0x735166);b(0,-2,0,188,3,89,stone);
 for(let i=-9;i<=9;i++){
   b(i*10,-10,43,3.5,21,4,slate);
   b(i*10,2,42,1.7,6,1.7,iron);b(i*10,5,42,2,1,2,brass);
 }
 for(const h of [1,3.6])b(0,h,42,188,.6,.6,copper);
 const rand=random(775);
 g.detail=1;
 for(let j=0;j<12;j++)for(let i=-18;i<=18;i++){
   b(i*5,-.51,41-j*4.9,4.91,1,4.81,[0xb3a2a4,0xcab4a9,0xd4bcad,0xdfc5ac][floor(rand()*4)]);
 }
 for(let i=-18;i<=18;i++){
   b(i*5,.18,30,5,.47,1,ivory);
   b(i*5,.18,4,5,.47,1,stone);
 }
 for(let i=-14;i<=14;i++)b(i*6,.13,17,3.1,.3,.57,ivory);
 for(let j=0;j<4;j++){
   const x=j*43-65,w=39,h=[52,72,58,44][j],paint=[copper,0xa43349,blue,0x794967][j],roof=[slate,copper,0x87394d,0x545985][j];
   const label=['TEA','PUB','INK','BOOKS'][j];
   g.detail=0;
   b(x,h/2,-27,w,h,32,[0xffd4a8,0xd67b59,0xf4af79,0xe5a28b][j]);
   for(let k=0;k<10;k++)b(x,h+1+k*2,-27,w+4-4*k,2.1,35,k%3===0?paint:roof);
   b(x+12,h+10,-30,5,24,6,wood);b(x+12,h+22,-30,6,2,7,stone);
   b(x,8.5,-10,w+1,17,3,paint);
   b(x,15,-7.9,w,6,1.4,iron);lettering(b,label,x,15,-6.98);
   b(x,5.1,-8,6.5,10,1.5,wood);b(x,6.8,-7.17,4,5,.38,pane);b(x+2,4,-7,.75,.74,.68,brass);
   g.detail=1;
   b(x,1.72,-7.11,4.6,2.2,.35,0x7b3941);b(x,3,-7,2,.32,.48,brass);
   b(x,7,-6.9,.32,4.5,.47,iron);b(x,6.7,-6.9,4.25,.31,.47,iron);
   for(const s of sides){
     b(x+s*11.7,5.5,-8,12,7.5,1,glow,.99);
     for(let k=-2;k<=2;k++)b(x+s*11.7+k*2.53,5.5,-7.3,.46,8,.72,iron);
     b(x+s*11.7,6.73,-7.19,12,.58,.56,iron);
     b(x+s*18.4,9,-8,1.64,18,2,brass);
     b(x+s*11.7,2.28,-6.79,12,.6,2.4,wood);
     for(let q=-2;q<=2;q++){
       const u=x+s*11.7+2*q,ht=1.45+rand()*1.24;
       if(j===1){
         const col=rand()<.5?0x5b392e:0x155248;
         b(u,3.55,-6.78,1.37,2,1,col);b(u,4.85,-6.78,.61,.89,.6,col);
         b(u,5.32,-6.78,.75,.28,.74,brass);b(u,3.4,-6.18,1.06,.81,.22,ivory);
       }else if(j===0){
         b(u,3.31,-6.78,1.47,1.47,1.38,q%2?ivory:paint);b(u,4.07,-6.78,1.69,.23,1.58,brass);
       }else{
         b(u,2.54+ht/2,-6.77,1.5,ht,1.45,[wood,red,blue,copper,slate][q+2]);b(u,3.19,-6,.96,.3,.16,brass);
       }
     }
   }
   for(let k=-8;k<=8;k++)for(let t=0;t<4;t++)b(x+k*2.31,11.85-t*.84,-7+t*1.21,2.33,1,1.42,k%2?ivory:paint);
   for(let k=0;k<floor((h-18)/11);k++){
     const u=24+k*11;
     b(x,u-5,-10.86,40,1.5,2.3,stone);
     for(let q=-1;q<=1;q++){
       const l=x+q*12;
       b(l,u,-10.8,8.3,9.3,1,ivory);b(l,u,-10,6.6,7.6,1,iron);
       for(const s of sides)for(const v of sides)b(l+s*1.6,u+v*1.84,-9.32,2.54,3,.4,rand()<.48?glow:pane,.75);
       b(l,u-4.15,-9,9,1.26,3,paint);
       if((q+j+k)%3===0){
         b(l,u-3.32,-8.5,7,1.5,2,wood);
         for(let m=-2;m<=2;m++)g.land.plant(45+(m+2)%4,5308+cos(.15)*(l+m)-sin(.15)*(-8.5),1127+u-2.8,-278+sin(.15)*(l+m)-cos(.15)*8.5,2.5,rand()*PI,-1);
       }
     }
   }
 }
 for(let i=-3;i<=3;i++){
   lamp(b,i*26,35);lamp(b,i*26,1);
   if(i<3)seat(b,i*26+13,37);
 }
 phone(b,-33,34);phone(b,65,34);sign(b,9,32,1);sign(b,43,2,0);sign(b,-65,3,2);
 for(let i=0;i<8;i++)b(-48,.21,6+i*3.11,9,.3,1.6,ivory);
 for(const x of [-72,-16,30,75]){
   b(x,1.2,34,6,2.4,6,wood);b(x,2.6,34,6.5,.65,6.5,brass);
   for(let i=-1;i<=1;i++)g.land.plant(45+i+1,5308+cos(.15)*(x+i)-sin(.15)*34,1129.5,-278+sin(.15)*(x+i)+cos(.15)*34,4,i,-1);
 }
}
