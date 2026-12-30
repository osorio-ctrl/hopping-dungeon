import {iron,stone,bone,oak,brass,red,ink,moss,road,ground} from './city.js';
export function streets({block:B,local,sign,beam,rnd}){
 const {PI,abs,sin,cos}=Math;
 for(let i=0;i<720;i++){
   const x=i*.5+.25,y=road(x);
   B(x,y-.29,0,.5,.58,6.18,0x565961,4);
   if(i%10<4)B(x,y+.006,0,.5,.012,.09,bone,0,false);
   for(const s of [-1,1]){
     const wide=s>0&&x>114&&x<250;
     const width=wide?6.5:3;
     B(x,y-.13,s*(3.09+width/2),.5,.5,width,0xcbbfac,2);
     B(x,y+.055,s*3.18,.495,.155,.19,0xa49a89,0,false);
     for(const k of [2.78,2.91])B(x,y+.009,k*s,.5,.014,.065,0xe7b958,0,false);
     if(i%26===6){
       B(x,y+.012,s*2.48,.42,.022,.38,iron,0,false);
       for(let j=-3;j<=3;j++)B(x+j*.05,y+.028,s*2.48,.014,.012,.34,0x888984,0,false);
     }
   }
 }
 // Two additional shopping lanes and a stepped cross street.
 for(const side of [-1,1]){
   const lane=side*23;
   for(let j=0;j<220;j++){
     const x=j*.5+.25,h=road(x,lane);
     B(x,h-.45,lane,.5,1.14,12.2,0xcab9a2,2);
     for(const s of [-1,1])B(x,h+.128,lane+s*2.508,.5,.016,.21,iron,0,false);
   }
   for(let j=0;j<45;j++){
     const t=j/44,y=road(95)+(road(95,lane)-road(95))*t;
     B(95,y-.42,side*(6.213+j*.245),8.44,1.08,.252,stone,2);
   }
   for(let x=6;x<110;x+=10)lamp(x,lane+side*2.76,lane);
   for(const x of [12,32,52,72,102]){
     const b=local(x,road(x,lane)+.12,lane-side*4.85);
     b(0,.288,0,2.91,.576,.937,stone,2);
     for(let k=-7;k<=7;k++)b(k*.19,.714,0,.211,.365+rnd()*.286,.862,k%3===0?0x547242:0x406647,4,false);
   }
 }
 for(const x of [15,95,153,255,333])for(let z=-2.4;z<=2.5;z+=.8)B(x,road(x)+.018,z,2.72,.028,.36,bone,0,false);
 function lamp(x,z,lane=0){
   const b=local(x,road(x,lane)+.12,z);
   b(0,1.67,0,.115,3.34,.115,iron);
   for(const [y,w,h] of [[.08,.39,.16],[.22,.31,.15],[.46,.225,.36],[.68,.26,.08],[.77,.2,.08],[2.78,.17,.09],[3.06,.23,.095],[3.2,.37,.11],[3.31,.46,.08],[3.89,.53,.08],[4.01,.29,.16],[4.19,.08,.2]]){
     b(0,y,0,w,h,w,iron,0,y<1);
   }
   for(const s of [-1,1]){
     for(const t of [-1,1])b(.205*s,3.6,.205*t,.035,.53,.035,iron,0,false);
   }
   b(0,3.613,0,.374,.56,.374,0xffe2a0,6,false);
   for(let i=0;i<6;i++)b(0,3.55+i*.055,0,.44,.055,.44,0xffedae,6,false,i*.31);
   b(0,3.02,0,.19,.046,.19,brass,0,false);
 }
 function tree(x,z){
   const h=road(x)+.12,b=local(x,h,z);
   b(0,.018,0,1.01,.036,1.02,0x463c34);
   for(let j=0;j<5;j++)b(sin(j)*.035,.42+j*.81,0,.46-j*.046,.83,.43-j*.037,0x69513e,3);
   for(let j=0;j<7;j++){
     const a=j*2.4,r=1.5+rnd(),u=cos(a)*r,v=sin(a)*r,y=4.5+rnd()*2.5;
     beam([x,h+2.68,z],[x+u,h+y,z+v],.18,0x604d3a);
     for(let k=0;k<7;k++){
       const w=.65+rnd()*1.75;
       b(u+rnd()*1.8-.9,y+rnd()*1.74,v+rnd()*1.8-.9,w,1.36,w,[0x365438,0x507237,0x789035,0x95a541,0x668635][k%5],4,false);
     }
   }
 }
 function bench(x,z){
   const b=local(x,road(x)+.12,z);
   for(const u of [-.72,.72]){
     for(const v of [-.21,.21])b(u,.22,v,.065,.44,.08,iron);
     b(u,.69,.215,.06,.55,.065,iron);
     b(u,.62,0,.062,.055,.57,iron);
     b(u,.51,-.215,.06,.24,.06,iron);
   }
   for(let j=0;j<6;j++)b(0,.428,j*.087-.22,1.84,.054,.078,oak,3);
   for(let j=0;j<4;j++)b(0,.582+.104*j,.226,1.84,.093,.053,oak,3);
 }
 function phone(x,z,s){
   const b=local(x,road(x)+.12,z,s);
   b(0,.066,0,1.02,.132,1.04,ink);
   for(const d of [-1,1]){
     for(const t of [-1,1])b(d*.449,1.12,t*.449,.095,2.15,.095,red);
     b(d*.45,.24,0,.074,.27,.88,red);
     b(d*.45,1.07,0,.024,1.55,.85,0x4a6266,7);
     for(let j=0;j<8;j++)b(.47*d,.396+j*.208,0,.064,.034,.88,red,0,false);
     for(const k of [-1,1])b(.47*d,1.12,k*.14,.064,1.5,.034,red,0,false);
   }
   b(0,1.04,.45,.87,1.93,.074,0x95131c);
   b(0,1.28,.325,.48,.55,.17,iron);b(0,1.34,.23,.31,.18,.025,bone);
   for(let j=0;j<12;j++)b(-.077+.075*(j%3),1.18-.04*Math.floor(j/3),.226,.042,.027,.024,brass,0,false);
   b(-.205,1.34,.17,.066,.366,.06,ink);
   for(const y of [1.175,1.488])b(-.21,y,.15,.115,.11,.13,ink);
   b(0,2.02,0,1,.31,1,red);
   const label=sign('TELEPHONE','#fff6d8','#23202a','Georgia',false);
   for(const t of [-1,1]){b(.51*t,2,0,.026,.16,.827,0xffffff,label,false);b(0,2,.51*t,.827,.16,.026,0xffffff,label,false)}
   for(let i=0;i<5;i++)b(0,2.19+i*.053,0,1.09-.13*i,.061,1.09-.13*i,i===0?0x931419:red,0,false);
   b(0,2.235,-.533,.15,.083,.022,brass,0,false);
 }
 function signal(x,z){
   const b=local(x,road(x)+.12,z);
   b(0,1.46,0,.112,2.92,.112,iron);b(0,2.88,0,.29,1.08,.42,ink);
   for(let i=0;i<3;i++){
     const y=3.19-.31*i;
     b(0,y,0,.319,.22,.22,[0xf74632,0x865023,0x20504b][i],i===0?6:0,false);
     b(0,y+.134,0,.54,.03,.28,iron,0,false);
   }
   b(0,1.057,0,.22,.34,.214,0xe3ae34);b(0,1.04,0,.24,.18,.169,ink);
 }
 function bin(x,z,post){
   const b=local(x,road(x)+.12,z),col=post?red:moss;
   for(let j=0;j<3;j++)b(0,.554,0,.52,1.108,.495,col,0,true,j*PI/6);
   b(0,.122,0,.58,.244,.55,ink);b(0,1.119,0,.61,.1,.61,col);
   b(0,.921,0,.615,.1,.33,ink,0,false);
   b(0,.635,-.3,.234,.27,.023,post?bone:brass,0,false);
 }
 for(const s of [-1,1])for(let i=0;i<18;i++){
   const x=i*20+(s<0?3:12);
   if(s<0&&[183,203,223].includes(x))continue;
   if(x===83||x===103||x===143||x===163||x===152||x===252)continue;
   lamp(x,s*3.54);
   if(i%2===1)bin(x+2,s*3.64,i%4===1);
 }
 for(let i=0;i<9;i++){
   const x=121+i*15;tree(x,7.68);bench(x+3,8.42);lamp(x+6,8.74);
 }
 for(let x=115;x<250;x+=1){
   const b=local(x,road(x)+.12,9.37);
   b(0,.148,0,1,.296,.31,stone);b(0,1,0,1,.113,.16,iron);
   for(let i=0;i<5;i++)b(i*.2-.4,.62,0,.034,.69,.04,iron);
   if(x%3===0){b(0,.65,0,.36,.89,.33,stone);b(0,1.129,0,.423,.16,.409,bone)}
 }
 for(const x of [95,153,255,333]){signal(x-2,3.63);signal(x+2,-3.61)}
 phone(83,-4.62,-1);phone(102,-5.36,-1);phone(158,4.3,1);phone(34,5.45,1);phone(266,-5.5,-1);
 for(const x of [22,52,83,108,278,307,342]){
   const b=local(x,road(x)+.12,3.7);
   b(0,.222,0,1.29,.44,.62,oak,3);b(0,.474,0,1.21,.11,.54,0x544034);
   for(let i=0;i<19;i++){
     const u=rnd()-.5,v=rnd()*.41-.205,h=.5+rnd()*.23;
     b(u,h,v,.182,.28,.148,moss,0,false);b(u,h+.175,v,.106,.12,.12,i%2?0xe26849:0xffdeb4,0,false);
   }
 }
 // A double-decker with an open front platform, two saloons and seats.
 const bus=local(128,road(128),1.47);
 bus(0,.45,0,10,.32,2.4,0xb51c25);
 for(const z of [-1,1]){
   for(const x of [-3.28,3.25]){
     for(let i=0;i<4;i++)bus(x,.47,z*1.12,.857,.857,.299,ink,0,true,0,i*PI/8);
     bus(x,.47,z*1.28,.466,.466,.036,0xb6aea0,0,false);
   }
   for(let j=0;j<2;j++){
     const y=.62+j*1.83,w=j?9.98:8.64,u=j?0:.67;
     bus(u,y+.267,z*1.164,w,.54,.089,red);
     bus(u,y+1.045,z*1.164,w,1.01,.038,0x486271,7);
     for(let k=0;k<9;k++)bus(-4.88+k*1.22,y+1.066,z*1.164,.072,1.5,.095,red);
     bus(0,y+1.68,z*1.164,10,.329,.086,red);
     for(let k=0;k<5;k++){
       bus(k*1.26-2.5,y+.34,.781*z,.56,.14,.62,0x393256);
       bus(k*1.26-2.23,y+.644,.781*z,.091,.672,.62,0x393256);
     }
   }
   if(z===1){
   bus(4.94,2.34,0,.12,3.55,2.35,red);
   bus(-4.95,2.29,0,.1,3.37,2.354,red);
   for(const y of [1.68,3.47])bus(-5.014,y,0,.043,.923,2.18,0x344552,7);
   }
   bus(-5.03,.842,z*.84,.061,.199,.232,0xffedb3,6);
 }
 bus(0,2.423,0,10,.126,2.41,red);bus(0,4.239,0,10.04,.14,2.462,red);
 bus(-5.032,2.477,0,.044,.521,2.19,0xffffff,sign('15   TOWER HILL','#141a20','#fff2cc','Arial'),false);
}
