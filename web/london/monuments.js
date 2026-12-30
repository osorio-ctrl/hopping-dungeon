import {iron,stone,bone,oak,brass,red,ink,moss,road,ground} from './city.js';
export function monuments({block:B,local,sign,beam,clock,stats}){
 const {cos,sin,PI,abs,max,ceil}=Math,tau=PI*2;
 const sand=0xcba464,honey=0xdebb79,bronze=0x554532,slate=0x30424b;
 function approach(x,s,y,w,edge=6.14){
   const rise=y-road(x)-.12,n=ceil(rise/.172),tread=Math.min(.277,(edge-3.1)/n);
   for(let i=0;i<n;i++){
     const h=(i+1)*rise/n;
     B(x,road(x)+.12+h/2,s*(edge-(n-i)*tread+tread/2),w,h,tread+.001,stone,2);
   }
 }
 // Elizabeth Tower. Open vestibule, continuous square stair and clock room.
 const X=165,Y=4.15,Z=-12.39;
 const t=local(X,Y,Z);
 stats.buildings++;
 approach(X,-1,Y,4.24);
 t(0,-3,0,12.16,6,12.17,sand,1);
 function finial(x,y,z,w,h){
   for(let i=0;i<10;i++)t(x,y+(i+.5)*h/10,z,w*(1-i*.097),h*.102,w*(1-i*.097),i<8?slate:brass);
 }
 for(let j=0;j<4;j++){
   const a=j*PI/2;
   function face(x,y,z,w,h,d,col,m=0,solid=true){
     t(cos(a)*x-sin(a)*z,y,sin(a)*x+cos(a)*z,w,h,d,col,m,solid,a);
   }
   if(j===0){
     for(const k of [-1,1])face(k*3.709,2.388,5.62,4.465,4.776,.63,sand,1);
   }else face(0,2.388,5.62,11.94,4.776,.63,sand,1);
   face(0,27.31,5.62,11.93,45.068,.63,honey,1);
   for(let i=-3;i<=3;i++){
     face(i*1.386,28,5.961,.802,43,.115,bronze,0,false);
     face(i*1.386,28,6.034,.181,43,.181,sand,0,false);
     for(let k=0;k<5;k++)face(i*1.386,7.33+k*9.22,6.06,.994,.386,.231,stone,0,false);
   }
   for(let i=-4;i<=4;i++)face(i*1.37,27,6.14,.307,45.35,.468,honey,0,false);
   for(const k of [-1,1]){
     face(k*5.62,30.53,5.778,1.18,61.06,1.233,sand);
     face(k*5.62,31.16,6.444,.526,61.8,.281,brass,0,false);
     face(k*5.47,56.25,6.64,.355,8.953,.251,bone,0,false);
   }
   face(0,55.441,5.65,11.667,11.188,.632,bronze);
   for(let i=-4;i<=4;i++)for(const k of [-1,1])face(i*1.12,55.4+4.31*k,6.01,.611,.601,.322,brass,0,false);
   face(0,55.49,6.144,8.327,8.327,.364,0xffffff,clock,false);
   for(const y of [5,14.6,23.86,33.06,42.29,49.15,50.45,60.49,61.48,67.22]){
     face(0,y,5.972,12.911,.45,1.28,sand,0,false);
     face(0,y+.295,6.207,13.174,.166,1.01,bone,0,false);
   }
   for(let i=-6;i<=6;i++)face(i*.875,64.44,5.7,.363,5.36,.603,brass,0,false);
   face(0,64.44,5.26,11.122,5.756,.392,slate);
   for(const k of [-1,1])face(k*3.64,2.764,6,.94,2.48,.121,slate,7);
 }
 for(let i=0;i<4;i++){
   const a=i*PI/2;
   finial(5.75*(cos(a)+sin(a)),61.74,5.75*(cos(a)-sin(a)),1.52,9.53);
 }
 for(let i=0;i<15;i++)t(0,67.8+i*.62,0,12.21-i*.546,.634,12.21-i*.546,i%4===0?brass:slate);
 t(0,78.67,0,4.16,4.21,4.16,brass);finial(0,80.56,0,4.036,12.2);
 t(0,94.15,0,.165,3.72,.165,brass);t(0,95.3,0,1.396,.26,.253,brass);
 t(0,27.43,0,3.7,54.86,3.7,0x876941,1);
 for(let j=0;j<20;j++)for(let k=0;k<17;k++){
   const a=PI+j*PI/2,u=-3.08+k*.385,y=(j*17+k+1)*.16;
   t(-cos(a)*u-sin(a)*3.84,y-.09,-sin(a)*u+cos(a)*3.84,.389,.18,1.91,oak,3,true,a);
   if(k===16)t(-cos(a)*3.84-sin(a)*3.84,y-.09,-sin(a)*3.84+cos(a)*3.84,1.91,.18,1.91,stone,2,true,a);
 }
 for(const u of [-1,1])for(const v of [-1,1]){
   t(u*2,56.71,v*2,.328,5.47,.328,oak);
   t(0,58.85,v*2,5.33,.38,.44,oak);
 }
 for(let k=0;k<6;k++)t(0,56.51+k*.339,0,3.85-k*.433,.351,3.85-k*.433,brass);
 // Westminster chambers, central aisle, two opposing banks of green seats.
 const hall=local(207,Y,-6.15,-1);
 stats.buildings++;
 hall(0,-3,7.74,69.86,6,15.52,sand,1);
 hall(0,8,15.429,69.863,16,.269,honey,1);
 for(const s of [-1,1])hall(s*34.796,8,7.7,.26,16,15.5,sand,1);
 for(let j=-11;j<=11;j++){
   const x=j*3,door=j%8===0;
   if(door)approach(207+x,-1,Y,2.73);
   hall(x,10.1,0,2.979,11.799,.266,sand,1);
   if(!door)hall(x,2.1,0,2.979,4.2,.266,honey,1);
   for(const d of [0,15.42]){
     hall(x+1.398,8.399,d,.431,16.81,.822,stone);
     for(const k of [-1,0,1])hall(x+.625*k,9.259,d+(d?.218:-.2),.462,7.98,.203,slate,7,false);
     for(let i=0;i<6;i++)hall(x,13.32+i*.25,d+(d?.218:-.2),1.817-i*.277,.261,.213,slate,7,false);
     for(let i=0;i<6;i++)hall(x+1.398,16.9+i*.473,d,.963-.14*i,.48,.963-.14*i,honey,0,false);
   }
   if(door)continue;
   for(let k=0;k<2;k++)for(let v=0;v<3;v++){
     const z=k?12.9-v*1.421:2.534+v*1.421;
     hall(x,.246,z,2.933,.492,.612,moss);
     hall(x,.653,z+(k?.27:-.27),2.933,.829,.13,oak,3);
   }
   hall(x,11.6,7.7,.29,.44,15.38,oak);
   hall(x,9.68,7.7,.053,3.84,.053,brass);
   hall(x,7.76,7.7,.938,.37,.941,0xffdd94,6,false);
 }
 for(let i=0;i<12;i++)hall(0,16.14+i*.393,7.711,70.4,.42,16.25-i*1.364,slate,5,false);
 hall(0,.017,7.72,69.13,.026,2.43,0x9b3740,5,false);
 // London Eye, static passenger capsules and two independent rim rings.
 const cx=207,cy=55,cz=47,R=53;
 const ring=(a,r,z)=>[cx+cos(a)*r,cy+sin(a)*r,z];
 for(let i=0;i<128;i++){
   const a=tau*i/128;
   for(const s of [-1,1]){
     const z=cz+s*1.786;
     beam(ring(a,R,z),ring(a+tau/128,R,z),.497,bone);
     beam(ring(a,R,z),ring(a+tau/128,R,cz-s*1.786),.155,stone);
     if(i%4===0)beam([cx,cy,cz+s*4],ring(a,R-1,cz),.109,bone);
   }
   if(i%4===0){
     const [x,y,z]=ring(a,R+1.43,cz),f=local(x,y,z);
     for(const s of [-1,1]){
       f(0,1.21*s,0,4.69,.321,2.76,bone);
       for(const u of [-2,0,2])f(u,0,s*1.25,.133,2.234,.135,bone);
       f(0,0,s*1.25,4.24,2.166,.072,0x68919f,7);
     }
     f(0,-.785,0,2.311,.45,.6,oak,3);
   }
 }
 B(cx,cy,cz,4.7,4.7,13,bone);
 for(const s of [-1,1])beam([cx+s*13,ground(cx+s*13,cz+16),cz+16],[cx,cy,cz+5.88],2.33,bone);
 // St Paul's. Nave, aisles, chancel and a coffered stepped dome.
 const church=local(296,6.17,-16.4,-1);stats.buildings++;
 approach(296,-1,6.17,9.4,16.42);
 church(0,-4,14,26,8,28,stone,2);
 for(const s of [-1,1]){
   church(s*12.819,9,14,.36,18,28,bone,2);
   church(s*7.75,5.54,4.67,10.221,11.086,.39,bone,2);
   church(s*5,10,4.67,10.181,4.29,.422,stone);
   for(let j=0;j<6;j++){
     const x=(j+1)*1.959*s;
     church(x,5.659,.715,1.02,11.32,1.091,bone);
     for(const y of [.39,10.9])church(x,y,.715,1.525,.789,1.463,stone);
   }
   for(let j=0;j<5;j++)church(s*6,8,7+j*4,.793,16,.793,stone);
   for(let j=0;j<8;j++){
     church(s*3.611,.259,8+j*1.38,3.81,.52,.521,oak,3);
     church(s*3.611,.681,7.785+j*1.38,3.81,.762,.102,oak,3);
   }
 }
 church(0,9,27.852,26,18,.257,stone,1);
 church(0,1.137,23.557,4.42,2.274,1.176,bone);
 church(0,6.096,27.457,.275,6.881,.251,brass);church(0,7.27,27.457,3.8,.24,.23,brass);
 church(0,11.694,2.278,26,.989,5.376,bone);
 for(let j=0;j<14;j++)church(0,12.28+j*.379,2.81,25.94-j*1.853,.394,5.974,stone,2);
 church(0,17.687,15.518,26,.629,25.775,bone);
 for(let i=0;i<36;i++){
   const a=i*tau/36;
   church(10.144*cos(a),23,15+10.144*sin(a),.692,10,.764,bone,0,false,a);
 }
 for(let j=0;j<17;j++){
   const r=10.756*Math.sqrt(1-(j/17)**2);
   for(let k=0;k<14;k++){
     const d=r*(k-6.5)/7;
     church(0,28+j*.926,15+d,2*Math.sqrt(r*r-d*d),.938,r/7+.001,j===0?stone:slate,0,false);
   }
 }
 church(0,44,15,4.461,8,4.47,bone);church(0,48,15,4.89,1,4.89,brass);
 church(0,51,15,.413,5.99,.422,brass);church(0,52,15,3.13,.428,.422,brass);
}
