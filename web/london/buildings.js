import {iron,stone,bone,oak,brass,red,ink,moss,road,ground,plot} from './city.js';
const shops=[
 ['HART & SONS','#183e3b','books'],['THE FOX','#6d2530','pub'],['BLOOM','#35564a','flowers'],
 ['BAKER & CO','#3b4858','cafe'],['PAPER MOON','#682535','books'],['CLARENDON','#284043','hotel'],
 ['ROSE TEA','#71462c','cafe'],['THE GALLERY','#2c3643','gallery']
];
export function buildings({local,sign,poster,rnd,stats}){
 function terrace(x,s,id,show=false,lane=0){
   const [label,bg,kind]=show?['LYRIC THEATRE','#7d1e30','theatre']:shops[id%shops.length];
   const front=parseInt(bg.slice(1),16),clay=[0xa65236,0xbc8663,0xcfbda3,0x934638,0xb7603f,0xb5987e,0x86473e][id%7];
   const y=road(x,lane)+.125,b=local(x,y,lane+s*6.07,s),H=3.42,L=show?3:3+id%3;
   stats.buildings++;
   function panel(a,v,d,w,h,c){b(a,v,d,w,h,.047,0xffffff,c,false)}
   function sash(a,v,w,h,d=0){
     // Real reveals and slim timber muntins, with a recessed sash.
     b(a,v,d,w,h,.081,0x385264,7);
     for(let i=-1;i<=1;i++){
       b(a+i*w*.5,v,d-.064,i?.092:.043,h+.13,.13,bone,0,false);
       b(a,v+i*h*.5,d-.069,w+.1,i?.093:.049,.14,bone,0,false);
     }
     b(a,v-h*.5-.083,d-.081,w+.31,.122,.29,stone,0,false);
     b(a,v+h*.5+.124,d-.074,w+.26,.174,.224,stone,0,false);
   }
   function chair(a,v,d,dir=1){
     for(const u of [-.201,.201])for(const t of [-.17,.17])b(a+u,v+.22,d+t,.045,.44,.045,oak);
     b(a,v+.456,d,.52,.065,.48,0x764034);
     b(a,v+.708,d+dir*.208,.497,.45,.067,0x915136);
   }
   function table(a,v,d){
     b(a,v+.74,d,1.28,.081,.73,oak,3);
     for(const u of [-.48,.48])for(const t of [-.275,.275])b(a+u,v+.35,d+t,.062,.7,.062,iron);
     b(a-.3,v+.804,d,.238,.028,.214,bone,0,false);b(a-.3,v+.897,d,.101,.16,.101,bone,0,false);
     b(a+.25,v+.891,d,.12,.211,.12,moss,0,false);
     for(const j of [-1,1])chair(a,v,d+j*.753,j);
   }
   function shelf(a,v,d,w=1.9){
     b(a,v+1.04,d,w,2.08,.24,oak,3);
     for(let j=0;j<5;j++){
       b(a,v+.23+j*.377,d-.152,w+.08,.057,.317,0x522e22);
       for(let i=0;i<12;i++){
         const h=.17+.14*rnd();
         b(a+(i-5.5)*w/12,v+.258+j*.377+h/2,d-.182,w/12-.016,h,.143,[red,brass,bone,moss,iron,0x5e414e][(i*j+i+id)%6],0,false);
       }
     }
   }
   function lamp(a,v,d){
     b(a,v+2.948,d,.022,.65,.022,iron,0,false);
     b(a,v+2.586,d,.443,.18,.422,brass,0,false);
     b(a,v+2.477,d,.366,.083,.348,0xffdf96,6,false);
   }
   function kitchen(a,v,d){
     for(let i=-1;i<=1;i++){
       const u=a+i*.88;
       b(u,v+.44,d,.862,.878,.615,moss);b(u,v+.912,d,.88,.083,.66,stone);
       b(u,v+.747,d-.317,.215,.039,.037,brass,0,false);
       b(u,v+1.998,d+.11,.867,.725,.359,0xe1d4bf);
     }
     b(a,v+.954,d,.62,.036,.433,0x667577);
     b(a,v+1.113,d+.229,.039,.315,.042,iron);
     b(a,v+1.265,d+.106,.042,.041,.26,iron);
     for(let j=0;j<4;j++)b(a+.63+.15*j,v+1.064,d,.112,.222,.135,[oak,red,bone,brass][j]);
   }
   function room(j){
     const v=j*H;
     lamp(-2.34,v,2.6);lamp(1.44,v,6.48);
     b(-1,v+.016,2.9,3.67,.027,2.375,0x943c39,5,false);
     if(j===0){
       if(kind==='theatre'){
         b(-.9,.198,7.9,6.2,.396,2.2,oak,3);
         b(-.9,1.67,8.83,5.91,2.8,.21,0x711b2b);
         panel(-.9,1.75,8.682,1.58,2.1,poster);
         for(const x of [-3.45,1.65])for(let i=0;i<6;i++)b(x+i*.12,1.75,8.471,.128,3.09,.22,i%2?red:0x812333);
         for(let i=0;i<4;i++)for(const u of [-3.52,-2.79,-2.06,.01,.74,1.47])chair(u,0,2.7+i*.96,-1);
         return;
       }
       if(kind==='pub'||kind==='cafe'||kind==='hotel'){
         kitchen(-2.07,0,8.3);
         b(-2.04,.49,6.465,4.031,.98,.667,front,3);b(-2.04,1.025,6.465,4.218,.104,.795,oak,3);
         panel(-2.02,1.91,7.841,1.985,.925,sign(kind==='hotel'?'RECEPTION':'COFFEE   •   TEA|S O U P   &   P I E','#1f3432'));
         table(-2.88,0,2.66);table(1.64,0,3.44);
       }else if(kind==='books'){
         for(let i=0;i<3;i++)shelf(-3.47+i*2.15,0,8.44);
         shelf(-3.45,0,4.977);shelf(1.422,0,5.83);
         b(-2.391,.491,2.239,2.31,.98,.679,oak,3);
         for(let j=0;j<9;j++)b(-3+j*.16,1.02+j%3*.037,2.262,.13,.081,.251,j%2?moss:red,0,false);
         table(-1.07,0,6.53);
       }else{
         for(let j=0;j<6;j++){
           const a=-3.5+(j%3)*2.47,d=3.2+Math.floor(j/3)*3.69;
           b(a,.475,d,.715,.95,.711,stone,3);
           if(kind==='gallery')b(a,1.278,d,.449,.641,.449,brass,0,true,.7,.35);
           else for(let k=0;k<7;k++)b(a+rnd()*.45-.2,1.112+rnd()*.28,d+rnd()*.47-.24,.16,.41,.13,k%2?moss:red);
         }
         panel(-1.25,1.91,8.811,1.7,2.21,poster);
       }
       return;
     }
     // Flat with living room, separate bedroom, bathroom and galley.
     b(-3.324,v+1.582,4.8,3.164,3.167,.14,0xd1b995);
     b(-.293,v+1.582,4.8,.7,3.167,.14,0xd1b995);
     b(.022,v+1.582,6.89,.132,3.167,4.3,0xdec39d);
     b(-2.75,v+.29,7.15,2.19,.58,2.57,bone);
     b(-2.75,v+.594,6.837,2.278,.17,1.896,id%2?moss:0xb16a50,5);
     for(const a of [-3.36,-2.2])b(a,v+.69,8.027,.9,.221,.457,bone);
     b(-2.78,v+.712,8.59,2.308,1.422,.12,oak,3);
     b(-.491,v+1.075,7.58,.714,2.15,2.29,0x825a3e,3);
     b(1.423,v+.29,8.424,2.334,.58,.722,bone);b(1.423,v+.61,8.424,2.18,.071,.571,0x96b6b0);
     b(2.534,v+1.57,6.47,.119,3.14,2.814,0xc1ad98);
     b(1.591,v+.475,5.441,.638,.95,.48,bone);b(1.591,v+1.62,5.233,.67,.81,.042,0x829fa7,7,false);
     b(-3.571,v+.329,2.72,1.005,.65,2.63,0x37635e);
     b(-4.02,v+.744,2.72,.19,.751,2.68,moss);
     for(let i=0;i<3;i++)b(-3.46,v+.675,1.92+i*.81,.827,.112,.787,0x658b7a);
     table(-1.45,v,2.8);kitchen(1.315,v,4.201);
   }
   // Below-street foundations are individually sized for each plot.
   b(0,-4.06,4.5,9.96,8.12,9.05,0x84756a,1);
   for(let j=0;j<L;j++){
     const v=j*H;
     if(j){
       b(-1,v-.104,4.5,7.98,.207,9,0xb18965,3);
       for(const d of [.95,8.12])b(3.974,v-.104,d,1.974,.207,1.897,0xb18965,3);
     }
     for(const side of [-1,1])b(4.9*side,v+H/2,4.51,.174,H,8.99,clay,1);
     b(0,v+H/2,8.99,9.83,H,.182,clay,1);
     // Rear bays, lintels and rainwater pipe face the cross streets.
     const back=9.15;
     for(const u of [-3.26,-.52,2.24]){
       b(u,v+1.74,back,1.42,1.696,.146,0x384956,0,false);
       for(const k of [-1,0,1]){
         b(u+k*.733,v+1.746,back+.089,.058,1.765,.068,bone,0,false);
         b(u,v+1.746+k*.86,back+.099,1.51,.056,.086,bone,0,false);
       }
       b(u,v+.81,back+.146,1.7,.122,.314,stone,0,false);
       b(u,v+2.71,back+.08,1.73,.186,.185,stone,0,false);
     }
     b(4.168,v+1.71,9.229,.108,3.42,.11,iron,0,false);
     b(0,v+3.34,9.152,9.98,.155,.317,stone,0,false);
     if(j===0){
       for(const a of [-4.71,-.91,.91,4.71])b(a,1.58,0,.303,3.16,.357,front);
       for(const a of [-2.798,2.798]){
         b(a,.293,0,3.592,.586,.198,front);
         sash(a,1.566,3.495,1.905,.031);
         // The sash is recessed behind the front sill.
         b(a,.665,-.222,3.706,.115,.291,brass,0,false);
       }
       b(0,2.953,0,9.829,.83,.431,front);panel(0,2.966,-.238,7.023,.618,sign(label,bg));
       b(0,2.328,.001,1.622,.354,.143,0x415765,7);
       b(.755,1.055,.743,.064,2.106,1.485,oak,3);
       b(.711,1.004,1.3,.079,.211,.058,brass,0,false);
       panel(-.915,1.809,-.21,.233,.237,sign(String(id+11),'#182931',undefined,'Arial'));
       if(show){
         b(0,3.562,-.926,9.922,.588,2.418,red);
         panel(0,3.535,-2.152,9.693,.452,sign('MIDNIGHT   ON   THE   THAMES','#97212e'));
         for(let n=0;n<45;n++)for(const h of [3.269,3.838])b(-4.84+n*.22,h,-2.156,.093,.096,.073,0xffd268,6,false);
         for(const a of [-3.18,3.18])panel(a,5.999,-.341,2.464,3.829,poster);
       }
     }else{
       b(0,v+.445,0,9.947,.89,.257,clay,1);
       b(0,v+2.99,0,9.947,.86,.257,clay,1);
       for(let i=0;i<5;i++)b(-4.576+i*2.288,v+1.727,0,.909,1.684,.26,clay,1);
       for(let i=0;i<4;i++){
         const a=-3.432+i*2.288;
         sash(a,v+1.725,1.391,1.681);
         if(id%2)for(let k=-3;k<=3;k++)b(a+k*.19,v+2.771-.015*k*k,-.151,.183,.262,.16,stone,0,false,0,-k*.141);
         if(j===1&&id%3===0){
           b(a,v+.723,-.303,1.586,.244,.431,iron);
           for(let k=0;k<10;k++)b(a-.669+k*.145,v+.932+rnd()*.129,-.33,.144,.242,.212,k%3?moss:red,0,false);
         }
       }
     }
     b(0,v+3.376,-.055,10,.116,.55,stone,0,false);
     if(j<L-1){
       // 19 rises of 18 cm. Open well and a clear landing at both ends.
       for(let i=0;i<19;i++)b(3.944,v+.18*(i+1)-.081,1.966+i*.2775,1.918,.162,.28,oak,3);
       b(2.932,v+1.575,4.52,.112,3.15,5.27,0xe1ccab);
     }
     room(j);
   }
   b(0,L*H+.12,4.426,10,.239,9.4,iron,5);
   for(let i=0;i<7;i++)b(0,L*H+.164+i*.271,4.5,9.984,.298,9.5-i*1.31,0x49505b,5,false);
   b(-3.65,L*H+1.84,4,1.132,2.183,.861,clay,1);
   for(let i=0;i<3;i++)b(-3.952+i*.309,L*H+3.209,4,.215,.55,.211,oak);
 }
 for(let i=0;i<36;i++)for(const s of [-1,1]){
   const x=i*10+5;
   if(!plot(x,s))continue;
   terrace(x,s,i+(s<0?0:3),i===27&&s<0||i===28&&s>0);
 }
 for(const side of [-1,1]){
   for(let i=0;i<11;i++)terrace(i*10+5,side,3*i+2,false,side*23);
 }
}
