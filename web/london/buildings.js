import {iron,stone,bone,oak,brass,red,ink,moss,plot} from './architecture.js';
const shops=[
 ['HART & SONS','#183e3b','books'],['THE FOX','#6d2530','pub'],['BLOOM','#35564a','flowers'],
 ['BAKER & CO','#3b4858','cafe'],['PAPER MOON','#682535','books'],['CLARENDON','#284043','hotel'],
 ['ROSE TEA','#71462c','cafe'],['THE GALLERY','#2c3643','gallery']
];
export function buildings({local,beam,sign,poster,rnd,stats,addresses,road,live=false,distant=false,extra=[],lots}){
 function terrace(x,s,id,show=false,lane=0){
   const [label,bg,kind]=show?['LYRIC THEATRE','#7d1e30','theatre']:shops[id%shops.length];
   const front=parseInt(bg.slice(1),16),clay=[0xa65236,0xbc8663,0xcfbda3,0x934638,0xb7603f,0xb5987e,0x86473e][id%7];
   const y=road(x,lane)+.125,b=local(x,y,lane+s*6.07,s),H=3.42,L=show?3:3+id%3;
   stats.buildings++;
   addresses.push({x,s,lane,label,y,L});
   const scheme=((Math.floor(x/10)*7+id*3+(s<0?1:0)+Math.round(Math.abs(lane)))%5+5)%5;
   const glazes=[0x307277,0x934438,0xe4d4a9,0x4e6688,0x9e772f];
   function vase(u,v,d,k){
     const glaze=glazes[k%5];
     for(const [h,w,t,c] of [[.026,.154,.052,brass],[.121,.217,.138,glaze],[.21,.165,.04,glaze],[.264,.091,.068,glaze],[.31,.119,.026,brass]])
       b(u,v+h,d,w,t,w,c,0,false);
     b(u,v+.324,d,.068,.004,.068,ink,0,false);
   }
   // The 1.38 m gallery at the right links both ends of the stair.
   // Its footprint and the two landings stay clear on every floor.
   const roof=L*H;
   // Keep the footing when the simplified facade replaces the interior.
   if(!distant||live)b(0,-4.06,4.5,9.96,8.12,9.05,0x84756a,1);
   // The same address, palette and storey count at skyline distances.
   if(distant){
     b(0,roof/2,4.5,9.96,roof,9.05,clay,1);
     b(0,1.61,-.14,9.85,3.22,.4,front);
     for(const u of [-2.5,2.5])b(u,1.51,-.37,3.8,2.12,.12,0xffd495,6);
     for(let j=0;j<L;j++){
       if(j)for(let k=0;k<4;k++)
         b(-3.432+2.288*k,j*H+1.725,-.09,1.391,1.681,.2,k===j%4?0xffd592:0x354b57,k===j%4?6:0);
       for(const u of [-3.26,-.52,2.24])b(u,j*H+1.74,9.11,1.42,1.7,.19,0x384956);
       b(0,j*H+3.34,9.13,9.98,.155,.32,stone);
     }
     for(let j=0;j<3;j++)b(0,roof+.46+j*.92,4.5,9.97,.93,9.4-3*j,0x33434c);
     b(-3.65,roof+3.1,4,1.13,1.5,.86,clay,1);
     return;
   }
   function trimDoor(u,v,d,w){
     for(const side of [-1,1])b(u+side*(w/2+.036),v+1.124,d,.072,2.248,.202,oak,3,false);
     b(u,v+2.289,d,w+.155,.097,.202,oak,3,false);
     b(u,v+2.76,d,w,.862,.141,0xe6d8bc);
   }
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
     const chain=v+H>=roof-.01?.79+.575*Math.min(d,9-d):.65;
     b(a,v+2.623+chain/2,d,.022,chain,.022,iron,0,false);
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
         for(let i=0;i<4;i++)for(const u of [-3.89,-3.14,-2.39,.74,1.49,2.24])chair(u,0,2.7+i*.96,-1);
         return;
       }
       if(kind==='pub'||kind==='cafe'||kind==='hotel'){
         kitchen(-2.07,0,8.3);
         b(-2.04,.49,6.465,4.031,.98,.667,front,3);b(-2.04,1.025,6.465,4.218,.104,.795,oak,3);
         panel(-2.02,1.91,7.841,1.985,.925,sign(kind==='hotel'?'RECEPTION':'COFFEE   •   TEA|S O U P   &   P I E','#1f3432'));
         table(-2.88,0,3.08);table(1.54,0,3.6);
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
           else if(live)vase(a,.95,d,j);
           else for(let k=0;k<7;k++)b(a+rnd()*.45-.2,1.112+rnd()*.28,d+rnd()*.47-.24,.16,.41,.13,k%2?moss:red);
         }
         panel(-1.25,1.91,8.811,1.7,2.21,poster);
       }
       return;
     }
     // A full-width entrance, dry corridor and two independently
     // accessible rooms. Keep the wet wall behind the washbasin.
     const style=(scheme+j)%5;
     const plaster=[0xe1ceb1,0xd2d8c5,0xbfcdd4,0xe2c4b1,0xe4d8ca][style];
     const wall=(l,r)=>b((l+r)/2,v+1.62,4.95,r-l,3.24,.142,plaster);
     wall(-4.87,-2.34);wall(-1.1,-.24);wall(.96,1.43);
     trimDoor(-1.72,v,4.95,1.24);trimDoor(.36,v,4.95,1.2);
     b(-.667,v+1.62,6.96,.148,3.24,4.01,plaster);
     b(1.366,v+1.62,6.96,.141,3.24,4.01,plaster);
     // Wainscoting and framed prints on the landing, flush with the wall.
     for(const a of (j===L-1?[1.462]:[1.462,2.85])){
       const c=a<2?1:-1,d=a<2?6.966:4.494,len=a<2?3.885:5.199;
       b(a,v+.412,d,.044,.824,len,moss,0,false);
       for(const w of [.116,.829])b(a+c*.017,v+w,d,.063,.076,len,oak,3,false);
       for(let k=0;k<len-.26;k+=.462)b(a+c*.026,v+.45,d+len/2-k-.172,.033,.686,.048,0x476155,0,false);
       for(const z of [d-.802,d+.802]){
         b(a,v+1.662,z,.061,1.072,.805,oak,3,false);
         b(a+c*.032,v+1.662,z,.021,.985,.734,brass,0,false);
         b(a+c*.047,v+1.662,z,.012,.915,.662,0xffffff,poster,false);
       }
     }
     if(style===1||style===3){
       // Twin beds with an open aisle at the foot and a shared locker.
       for(const a of [-4.181,-2.263]){
         b(a,v+.262,7.666,.962,.524,2.206,oak,3);
         b(a,v+.581,7.652,.978,.114,2.162,bone);
         b(a,v+.671,7.375,.989,.075,1.636,glazes[style],5);
         b(a,v+.708,8.396,.834,.144,.422,bone);
       }
       b(-3.213,v+.307,8.346,.641,.614,.746,oak,3);
       vase(-3.21,v+.614,8.4,style+1);
     }else{
     b(-3.223,v+.276,7.567,2.07,.552,2.376,oak,3);
     b(-3.223,v+.593,7.593,2.08,.154,2.317,bone);
     b(-3.223,v+.691,7.248,2.11,.092,1.687,id%2?moss:0xb16a50,5);
     for(const a of [-3.74,-2.706])b(a,v+.737,8.363,.892,.169,.505,bone);
     b(-3.223,v+.642,8.793,2.147,1.284,.164,oak,3);
     }
     b(-1.255,v+1.098,8.446,.894,2.196,.728,0x815a40,3);
     for(const u of [-1.33,-1.18])b(u,v+1.03,8.062,.045,.154,.041,brass,0,false);
     b(-2.577,v+.021,5.724,2.64,.032,.941,0x6e7160,5,false);
     b(.353,v+.021,6.932,1.878,.034,3.81,0xc3d0c9,2,false);
     b(.353,v+.309,8.396,1.827,.603,.817,bone);
     b(.353,v+.621,8.396,1.609,.05,.642,0x80a7ae,0,false);
     for(const a of [-.499,1.205])b(a,v+.647,8.396,.115,.094,.816,bone);
     for(const d of [8.031,8.756])b(.353,v+.647,d,1.686,.094,.088,bone);
     for(const a of [-.321,-.153])b(a,v+.74,8.751,.048,.137,.054,brass,0,false);
     b(-.237,v+.786,8.619,.049,.045,.246,brass,0,false);
     b(-.562,v+1.451,6.312,.052,.034,.799,brass,0,false);
     for(const d of [6.144,6.464])b(-.534,v+1.185,d,.052,.593,.287,d>6.3?bone:0x64828c,0,false);
     b(.999,v+.461,6.463,.49,.922,.781,moss,3);
     b(.988,v+.941,6.463,.566,.128,.848,bone);
     b(1.236,v+1.577,6.463,.056,.827,.748,0x809c9e,7,false);
     b(1.125,v+1.093,6.463,.16,.171,.05,brass,0,false);
     for(const [a,d] of [[-2.529,6.161],[.365,7.09]])lamp(a,v,d);
     kitchen(-3.416,v,4.532);
     // Place seating beside the windows and keep the approach to both
     // doorways free. No chair intersects the bed, stairs or kitchen.
     b(-3.992,v+.263,1.57,1.035,.526,2.226,0x37635e);
     b(-4.444,v+.689,1.57,.16,.778,2.34,moss);
     for(let k=0;k<3;k++)b(-3.941,v+.555,.844+k*.728,.846,.136,.701,0x658b7a);
     b(-2.72,v+.424,1.591,.66,.072,1.365,oak,3);
     for(const a of [-2.97,-2.47])for(const d of [1.04,2.143])b(a,v+.198,d,.056,.396,.056,iron);
     if(style===2){
       shelf(-.46,v,.578,1.986);
     }else if(style===4){
       b(-.487,v+.764,.631,1.966,.079,.754,oak,3);
       for(const a of [-1.332,.341])b(a,v+.365,.629,.103,.734,.591,oak,3);
       chair(-.563,v,1.398,-1);
       b(-.584,v+.816,.693,.412,.024,.298,bone,0,false);
       vase(.162,v+.804,.597,2);
     }else{
     b(-.362,v+.502,.612,2.008,1.004,.541,oak,3);
     b(-.362,v+1.425,.548,1.43,.803,.079,ink);
     b(-.362,v+1.425,.596,1.355,.722,.022,0x425762,0,false);
     for(const k of [-1,1]){
       const d=1.57+k*.799;
       b(-4.009,v+.788,d,.335,.329,.471,id%2?0xd5a274:0xe4d6b6,5,false);
       b(-3.981,v+.595,d+k*.294,1.07,.385,.137,moss);
     }
     for(let n=0;n<3;n++)b(-2.714+n*.02,v+.49+.046*n,1.596,.266,.043,.347,[ink,brass,red][n],0,false,n*.106);
     b(-2.757,v+.558,1.159,.123,.198,.125,bone,0,false);
     b(-2.677,v+.554,1.159,.056,.08,.054,bone,0,false);
     vase(.492,v+1.004,.619,style);
     b(-.362,v+1.015,.542,.558,.049,.178,iron,0,false);
     }
     vase(-4.34,v+.954,4.481,style+2);
   }
   for(let j=0;j<L;j++){
     const v=j*H;
     if(j){
       b(-1,v-.104,4.5,7.98,.207,9,0xb18965,3);
       for(const d of [.9375,8.035])b(3.936,v-.104,d,1.904,.207,1.875,0xb18965,3);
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
       // Fold the open leaf against the inside of the glazing. Leave
       // room for a right turn into the stair hall at the threshold.
       b(1.541,1.07,.201,1.492,2.14,.075,oak,3);
       b(2.087,1.004,.276,.13,.053,.089,brass,0,false);
       b(0,.009,0,1.537,.024,.314,brass,0,false);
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
         if(!live&&j===1&&id%3===0){
           b(a,v+.723,-.303,1.586,.244,.431,iron);
           for(let k=0;k<10;k++)b(a-.669+k*.145,v+.932+rnd()*.129,-.33,.144,.242,.212,k%3?moss:red,0,false);
         }
       }
     }
     if(j>0&&(j+scheme)%3===1&&!show){
       const a=scheme%2?-2.29:2.29;
       b(a,v-.065,-.75,4.33,.174,1.449,stone,2);
       for(const k of [-1,1]){
         b(a+1.491*k,v-.31,-.594,.239,.325,1.023,stone);
         b(a+2.08*k,v+.994,-.788,.069,.072,1.382,iron);
         for(let i=0;i<6;i++)b(a+2.08*k,v+.512,-.182-.235*i,.044,.964,.044,iron);
       }
       for(let i=0;i<21;i++)b(a-2.08+i*.208,v+.51,-1.442,.04,.976,.04,iron);
       b(a,v+1.015,-1.442,4.26,.062,.089,brass);
     }
     b(0,v+3.376,-.055,10,.116,.55,stone,0,false);
     // A closed stringer on the first flight prevents walking into
     // the triangular void. Treads above it leave the previous run clear.
     if(j<L-1){
       for(let i=0;i<19;i++){
         const rise=.18*(i+1),d=1.874+(i+.5)*.275;
         const thick=j?.195:rise;
         b(3.902,v+rise-thick/2,d,1.805,thick,.275,oak,3);
         b(3.899,v+rise-.022,d-.141,1.802,.044,.025,0xbc885a,0,false);
       }
     }else{
       for(let i=0;i<19;i++)b(2.94,v+.496,2+i*.275,.058,.992,.058,iron,0,false);
       b(2.94,v+.995,4.47,.12,.089,5.205,oak,3);
     }
     if(j<L-1)b(2.928,v+1.687,4.49,.13,3.374,5.222,0xe1ccab);
     if(j>0){
       b(2.924,v+.094,4.485,.116,.188,5.194,oak,3);
       b(1.973,v+.009,6.349,.815,.016,4.19,0x905146,5,false);
     }
     // Lined joists without a ceiling plate above the upper flat.
     for(const d of [1.091,4.59,7.903])b(-.983,v+3.144,d,7.767,.141,.17,0x805b42,3,false);
     room(j);
   }
   // Hollow stepped slate roof. Only the two slopes and the gable
   // ends close the attic, so the rafters are visible from below.
   for(let k=0;k<13;k++){
     const run=.372,level=roof+.107+k*.215;
     for(const side of [-1,1]){
       const d=4.5+side*(4.645-k*run);
       b(0,level,d,10.02,.219,.409,0x44505b,5,false);
       b(0,level-.112,d,9.89,.061,.421,0xb98960,3,false);
       b(0,level-.014,d-side*.195,9.893,.21,.028,0x96694a,3,false);
       b(side*4.901,level,4.5,.182,.217,9.343-k*run*2,clay,1,false);
     }
   }
   const truss=(a,h,d)=>[x+a,y+roof+h,lane+s*(6.07+d)];
   for(const a of [-4.21,-1.65,1.65,4.21]){
     for(const d of [.05,8.95])beam(truss(a,-.211,d),truss(a,2.358,4.5),.17,0x654331);
     b(a,roof+1.709,4.5,.16,.148,2.455,oak,3,false);
   }
   b(0,roof+2.402,4.5,9.939,.358,.335,0x633e2a,3,false);
   b(0,roof+2.839,4.5,10.03,.187,.447,iron,5,false);
   for(const a of [-2.62,2.62]){
     b(a,roof+.403,-.277,1.539,1.313,.58,clay,1,false);
     b(a,roof+.449,-.592,1.149,.967,.062,0x33434c,0,false);
     for(const k of [-1,0,1])b(a+k*.561,roof+.449,-.642,.055,.979,.069,bone,0,false);
     b(a,roof+1.146,.323,1.842,.132,2.157,iron,5,false);
     for(const k of [-1,1])for(let j=0;j<5;j++){
       const h=1.079-.215*j;
       b(a+.706*k,roof+1.078-h/2,-.446+.401*j,.126,h,.402,clay,1,false);
     }
   }
   b(-3.65,roof+3.102,4,1.132,1.151,.861,clay,1,false);
   b(-3.65,roof+3.689,4,1.246,.124,.951,stone,0,false);
   for(let i=0;i<3;i++)b(-3.952+i*.309,roof+3.999,4,.215,.55,.211,oak,0,false);
 }
 if(lots){
   for(const {x,s,id,show,lane} of lots)terrace(x,s,id,show,lane);
   return;
 }
 for(const [x,s,id,lane] of extra)terrace(x,s,id,false,lane);
 for(let i=0;i<36;i++)for(const s of [-1,1]){
   const x=i*10+5;
   if(!plot(x,s))continue;
   terrace(x,s,i+(s<0?0:3),i===27&&s<0||i===28&&s>0);
 }
 for(const side of [-1,1]){
   for(let i=0;i<11;i++)terrace(i*10+5,side,3*i+2,false,side*23);
 }
}
