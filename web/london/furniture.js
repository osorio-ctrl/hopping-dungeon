import {iron,stone,bone,oak,brass,red,ink,moss} from './architecture.js';

export function furniture({local,road,sign}){
 const {PI}=Math;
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
 function bench(x,z){
   const base=Math.max(road(x-.72),road(x+.72))+.12;
   const b=local(x,base,z);
   for(const u of [-.72,.72]){
     const foot=road(x+u)+.12-base;
     for(const v of [-.21,.21]){
       b(u,(.413+foot)/2,v,.065,.413-foot,.08,iron);
       b(u,foot+.022,v,.131,.044,.142,iron);
     }
     b(u,.382,0,.09,.071,.544,iron);
     b(u,.637,.191,.062,.559,.065,iron);
     b(u,.627,0,.072,.055,.57,iron);
     b(u,.51,-.215,.06,.24,.06,iron);
   }
   for(let j=0;j<6;j++)b(0,.443,j*.087-.22,1.84,.054,.078,oak,3);
   for(let j=0;j<4;j++)b(0,.567+.104*j,.241,1.84,.093,.053,oak,3);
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
 return {lamp,bench,phone,signal,bin};
}
