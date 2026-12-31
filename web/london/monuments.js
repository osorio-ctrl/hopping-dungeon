import {iron,stone,bone,oak,brass,red,ink,moss} from './architecture.js';
export function monuments({block:B,local,sign,beam,clock,stats,road,ground,live=false},part='all'){
 const {cos,sin,PI,abs,max,ceil}=Math,tau=PI*2;
 const sand=0xcba464,honey=0xdebb79,bronze=0x554532,slate=0x30424b;
 function approach(x,s,y,w,edge=6.14){
   const pavement=road(x)+.12,rise=y-pavement,n=ceil(rise/.172);
   const tread=Math.min(.277,(edge-3.1)/n);
   // Join the actual kerb and the monument footing, including the flat
   // landing before the first riser. Keep one continuous masonry base.
   if(live&&edge>6.05){
     const end=edge-.02,mid=(6.05+end)/2;
     let bottom=pavement-.6;
     for(const u of [-.48,0,.48])for(const d of [6.05,mid,end])
       bottom=Math.min(bottom,ground(x+u*w,s*d)-.24);
     B(x,(pavement+bottom)/2,s*mid,w,pavement-bottom,end-6.05,stone,2);
   }
   for(let i=0;i<n;i++){
     const h=(i+1)*rise/n;
     B(x,road(x)+.12+h/2,s*(edge-(n-i)*tread+tread/2),w,h,tread+.001,stone,2);
   }
 }
 if(part==='all'||part==='westminster'){
   // Elizabeth Tower. Open vestibule, continuous square stair and clock room.
   const X=165,Y=road(165)+2.15,Z=-12.39;
   const t=local(X,Y,Z);
   stats.buildings++;
   approach(X,-1,Y,4.24,live?6.325:6.14);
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
   // Westminster hammerbeam roof. The stepped pitches meet at the ridge.
   for(let i=0;i<12;i++)for(const s of [-1,1]){
     const y=16.14+i*.393,z=7.711+s*(7.785-i*.677);
     hall(0,y,z,70.4,.418,.722,slate,5,false);
     hall(0,y-.241,z,69.7,.087,.748,0xab7549,3,false);
     hall(s*34.796,y,7.711,.269,.421,16.25-i*1.35,sand,1,false);
     for(let x=-33;x<34;x+=6)hall(x,y-.472,z,.341,.426,.756,0x653b28,3,false);
   }
   for(const s of [-1,1])for(let x=-33;x<34;x+=6){
     hall(x,13.418,7.7+s*6.273,.317,3.967,.36,oak,3,false);
     for(let k=0;k<7;k++)hall(x,12.02+.534*k,7.7+s*(6.193-.573*k),.332,.603,.705,oak,3,false);
   }
   hall(0,20.38,7.711,70.24,.57,.584,oak,3,false);
   hall(0,.017,7.72,69.13,.026,2.43,0x9b3740,5,false);
 }
 if(part==='all'||part==='eye'){
   // London Eye, static passenger capsules and two independent rim rings.
   const cx=207,cy=55+road(207)-2,cz=47,R=53;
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
 }
 if(part==='all'||part==='cathedral'){
   // St Paul's. Nave, aisles, chancel and a coffered stepped dome.
   const churchBase=road(296)+6.17;
   const church=local(296,churchBase,-16.4,-1);stats.buildings++;
   approach(296,-1,churchBase,9.4,16.42);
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
   // Cut a real circular opening through the entablature. Every course
   // consists of two runs per row, never a hidden disk across the nave.
   function drumCourse(y,h,R,r,col,mat=0,deck=false){
     const step=y>28?.25:.5;
     for(let i=-Math.ceil(R/step);i<Math.ceil(R/step);i++){
       const z=(i+.5)*step;
       if(Math.abs(z)>=R)continue;
       const outer=deck?13:Math.ceil(Math.sqrt(R*R-z*z)/step)*step;
       const inner=Math.floor(Math.sqrt(Math.max(0,r*r-z*z))/step)*step;
       if(outer<=inner)continue;
       if(!inner)church(0,y,15+z,2*outer,h,step,col,mat,false);
       else for(const s of [-1,1])church(s*(outer+inner)/2,y,15+z,outer-inner,h,step,col,mat,false);
     }
   }
   drumCourse(17.77,.606,13,9.25,bone,2,true);
   drumCourse(17.383,.221,10.66,8.95,brass);
   drumCourse(18.225,.388,10.91,9.18,stone,2);
   drumCourse(18.59,.438,10.27,9.11,bone);
   drumCourse(19.06,.524,10.36,9.21,stone,2);
   drumCourse(27.29,.761,10.585,9.21,stone,2);
   drumCourse(26.82,.266,10.492,9.031,brass);
   drumCourse(27.841,.486,10.939,9.01,bone,2);
   // Recessed clerestory lights, pilasters and the inner crown.
   const n=24;
   function radial(a,r,y,w,h,depth,c,mat=0){
     church(r*cos(a),y,15+r*sin(a),depth,h,w,c,mat,false,a);
   }
   for(let i=0;i<n;i++){
     const a=tau*i/n,mid=a+PI/n;
     radial(a,9.91,23,.793,7.886,1.22,bone,2);
     radial(a,9.27,23,.502,7.633,.308,stone);
     radial(a,9.048,23,.134,7.142,.154,brass);
     for(const y of [19.47,26.485])radial(a,9.837,y,1.27,.412,1.607,stone);
     radial(mid,9.98,22.97,2.004,7.527,.116,0xa3cee0,7);
     radial(mid,9.836,22.97,.076,7.527,.087,brass);
     for(const y of [20.46,23,25.55])radial(mid,9.829,y,1.976,.099,.132,brass);
     for(let j=0;j<5;j++){
       for(const s of [-1,1])radial(a+s*(.036+.009*j),9.605,25.22+.302*j,.279,.334,.571,stone);
     }
   }
   // Hollow stepped shell with a warm lining, gilded ribs and lantern.
   const radius=j=>10.74*Math.sqrt(Math.max(0,1-(j/24)**2));
   for(let j=0;j<23;j++){
     const y=28.316+j*.672,outer=radius(j),inside=radius(j+1)-1.031;
     // Concentric courses share a discrete seam. Keep every light voxel
     // inside a full dark outer course, including its top and bottom.
     drumCourse(y,.672,outer,inside+.33,slate,5);
     drumCourse(y-.018,.627,inside+.42,inside,j%6===0?0xe1ba6e:0xf3dfb7,2);
     for(let k=0;k<12;k++){
       const a=tau*k/12;
       radial(a,inside-.195,y-.009,.227,.664,.538,0xb58a43);
       if(j%4===0)radial(a+PI/12,inside-.162,y-.026,.421,.48,.461,0x587787);
     }
   }
   drumCourse(43.851,.711,3.677,1.54,brass);
   drumCourse(44.321,.521,3.308,1.664,stone);
   for(let i=0;i<12;i++)radial(tau*i/12,2.219,46.5,.44,4.137,.684,bone);
   drumCourse(48.551,.429,2.81,1.7,brass);
   church(0,48.887,15,4.514,.304,4.514,0xffecc5,6,false);
   church(0,51,15,.413,5.99,.422,brass);church(0,52,15,3.13,.428,.422,brass);
   // Each aisle pier now actually reaches its capital and the vault.
   for(const s of [-1,1])for(let j=0;j<5;j++){
     const d=7+j*4;
     for(const [y,w,h] of [[.313,1.52,.623],[.861,1.184,.478],[15.6,1.39,.68],[16.24,1.78,.625]])
       church(s*6,y,d,w,h,w,stone,2,y<1);
     for(let k=0;k<7;k++){
       const u=6;
       church(s*(u+k*.399),16.443+.183*k,d,1.001,.324,.758,bone,0,false);
       if(j<4)for(const dir of [-1,1]){
         church(s*6,13.288+.516*k,d+2+dir*(1.62-.251*k),.968,.55,.457,stone,0,false);
       }
     }
     church(s*12.533,9.746,d,.141,9.63,2.335,0x688e9e,0,false);
     for(let k=-2;k<=2;k++)church(s*12.394,9.746,d+k*.543,.152,9.76,.08,brass,0,false);
     for(let k=0;k<6;k++)church(s*12.375,5.089+k*1.858,d,.131,.116,2.408,bone,0,false);
   }
   for(const s of [-1,1]){
     for(let j=0;j<4;j++){
       church(s*(2.666+j*2.718),7.54,27.527,.497,15.08,.514,stone,2,false);
       church(s*(2.666+j*2.718),14.82,27.391,.829,.61,.695,brass,0,false);
     }
     for(let j=0;j<8;j++)church(s*(2.621-j*.287),10.42+j*.539,27.404,.528,.587,.531,stone,0,false);
   }
   church(0,14.46,27.241,12.91,.143,.38,brass,0,false);
 }
}
