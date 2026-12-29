// Normalized sections: distance aft, half beam, half depth, centre height.
import {marine,tusk,mouths} from '../../web/fauna/marine.js';
import {seed} from '../../web/world.js';
const {abs,round,min,max,sin,cos,PI,sqrt}=Math;
const whales=[
 [[0,.044,.028,.011],[.03,.069,.045,.004],[.13,.095,.067,-.001],[.27,.1,.085,0],[.4,.097,.093,-.006],[.55,.081,.082,-.005],[.7,.05,.055,0],[.82,.024,.037,0],[.925,.014,.012,0]],
 [[0,.029,.029,0],[.025,.055,.055,0],[.09,.087,.087,0],[.24,.116,.119,.002],[.38,.113,.133,0],[.54,.091,.114,0],[.7,.054,.068,0],[.82,.024,.045,0],[.94,.017,.015,0]],
 [[0,.052,.065,.031],[.018,.076,.081,.026],[.09,.087,.084,.019],[.24,.093,.095,.006],[.39,.091,.1,-.003],[.5,.085,.094,-.006],[.68,.055,.067,-.008],[.85,.025,.038,0],[.94,.013,.012,0]],
 [[0,.015,.013,-.026],[.085,.03,.019,-.027],[.11,.052,.044,-.01],[.16,.081,.08,.002],[.29,.097,.101,0],[.43,.094,.097,0],[.6,.068,.072,0],[.76,.038,.049,0],[.92,.012,.017,0]],
 [[0,.024,.022,-.018],[.027,.051,.046,-.01],[.08,.091,.093,.002],[.19,.117,.113,0],[.36,.114,.118,0],[.56,.088,.095,0],[.72,.049,.064,0],[.93,.014,.015,0]],
 [[0,.052,.048,.118],[.032,.091,.082,.127],[.103,.118,.122,.131],[.17,.121,.127,.094],[.245,.133,.156,.042],[.346,.168,.175,.003],[.49,.186,.174,-.009],[.64,.154,.138,-.045],[.78,.096,.085,-.097],[.89,.043,.037,-.141]],
 [[0,.051,.062,-.039],[.04,.082,.081,-.022],[.13,.109,.103,0],[.253,.135,.13,.007],[.409,.148,.149,.01],[.54,.135,.132,.005],[.692,.074,.079,-.004],[.805,.041,.029,-.01]],
 [[0,.078,.03,.003],[.053,.102,.058,.001],[.21,.124,.089,.001],[.34,.111,.103,.001],[.54,.083,.085,0],[.7,.041,.045,0],[.835,.015,.021,0],[.923,.008,.015,0]],
 [[0,.011,.009,.005],[.056,.053,.044,.002],[.194,.097,.089,-.005],[.34,.107,.112,.004],[.46,.097,.098,.004],[.622,.062,.067,0],[.806,.021,.027,0],[.907,.009,.018,0]],
 [[0,.036,.014,0],[.07,.052,.037,0],[.171,.061,.062,0],[.324,.072,.08,0],[.52,.062,.063,0],[.694,.038,.04,0],[.81,.018,.023,0],[.9,.006,.014,0]]
];
const names=Object.keys(marine);
const palettes=[
 [0x365478,0x577faa,0x84accc,0xcee1e6],
 [0x0b1427,0x132237,0x1b2b44,0xfff3dc],
 [0x3c4757,0x586779,0x738394,0x9ba7ab],
 [0x345474,0x5c80a2,0x8eb2c7,0xeff1de],
 [0x1e3953,0x4d708a,0x90afbd,0xf2edda],
 [0x593431,0x88503b,0xa56848,0xb57552],
 [0x53616b,0x768791,0x94a5ac,0xb1bebb],
 [0x203c58,0x315874,0x6187a0,0xd6e1db],
 [0x35495d,0x526d83,0x788b99,0xf7eee0],
 [0x414951,0x5b6973,0x8e999c,0xe2ddc9]
];
const ink=0x0c1824,bone=0xffedc5;
function sample(stops,u){
 let i=1;while(i<stops.length-1&&u>stops[i][0])i++;
 const a=stops[i-1],b=stops[i],t=max(0,min(1,(u-a[0])/(b[0]-a[0])));
 return a.slice(1).map((v,j)=>v+(b[j+1]-v)*t);
}
export function sculpt(id,N){
 const kind=names.indexOf(id),shark=kind>=7,seal=kind===5,cow=kind===6;
 const [deep,back,side,white]=palettes[kind],profile=whales[kind];
 const [shoulder,width,elbow]=marine[id],voxels=new Map();
 const key=(i,j,k)=>(i+80)*65536+(j+110)*256+k+110;
 function put(i,j,k,c,b=-1){
   i=round(i);j=round(j);k=round(k);
   if(i>=N||i<0&&kind!==4)return;
   voxels.set(key(i,j,k),{i,j,k,c,b});
 }
 function dot(u,x,z,c,b=-1){put(u*N,x*N,z*N,c,b)}
 function ball(u,x,z,l,w,h,c,b=-1){
   for(let i=round((u-l)*N);i<=round((u+l)*N);i++)
    for(let j=round((x-w)*N);j<=round((x+w)*N);j++)
     for(let k=round((z-h)*N);k<=round((z+h)*N);k++)
      if(((i/N-u)/l)**2+((j/N-x)/w)**2+((k/N-z)/h)**2<=1)put(i,j,k,c,b);
 }
 function sideAt(u,z){
   const [w,h,m]=sample(profile,u);
   return w*sqrt(max(0,1-((z-m)/h)**2));
 }
 function color(u,x,z,f,i,j,k){
   const rnd=seed(i,k,abs(j)),w=abs(x);
   let c=f<-.32?white:f<.04?side:f<.7?back:deep;
   if(kind===0){
     if(f<-.22&&u<.56)c=(round(w*N*1.2+u*4)%3===0)?0x8caec1:white;
     else if(f>=-.18&&rnd<.13)c=side;
   }else if(kind===1){
     c=f<-.53+.082*cos(17*u)||u<.27&&f<-.26?white:deep;
     if(((u-.192)/.052)**2+((z-.025-(u-.19)*.35)/.018)**2<1)c=white;
     if(u>.49&&u<.739&&f<-.04-.36*abs((u-.616)/.115))c=white;
     if(u>.48&&u<.605&&f>.62+2.7*(u-.49))c=0x627285;
   }else if(kind===2){
     c=f<-.7?side:rnd<.21?deep:back;
     if(u>.34&&cos(180*u+12*z)>.64)c=deep;
   }else if(kind===3)c=f<-.26+.12*cos(12*u)?white:f<.12+.16*cos(u*8)?side:f<.51?back:deep;
   else if(kind===4){
     c=rnd<f*.56+.34?(rnd<.23?deep:back):f<.2?white:side;
     if(u<.105&&z<-.019)c=deep;
   }else if(seal)c=cos(93*u+z*19)>.82&&u>.14?0x683e31:rnd<.18?side:back;
   else if(cow)c=f<-.55?white:f<.41?side:rnd<.14?deep:back;
   else if(kind===7){
     if(f>-.36){
       const line=round((z+w)*N*.42);
       c=i%10===2&&rnd>.35?side:back;
       if((i+2*line)%4===0&&k%3===0||rnd>.966)c=0xe6f6ee;
     }
   }else c=f<-.23+(rnd-.5)*.13?white:f<.08?side:f<.65?back:deep;
   return c;
 }
 for(let i=0;i<=profile.at(-1)[0]*N;i++){
   const u=(i+.5)/N;
   if(shark&&u>.855)break;
   const [w,h,m]=sample(profile,u);
   const e=kind===2&&u<.27||kind===7&&u<.18?2.65:2;
   for(let j=-Math.floor(w*N);j<=w*N;j++)for(let k=round((m-h)*N);k<=(m+h)*N;k++){
     const x=j/N,z=k/N,f=(z-m)/h;
     if(abs(x/w)**e+abs(f)**e>1)continue;
     put(i,j,k,color(u,x,z,f,i,j,k),-1);
   }
 }
 // The hammer is a flattened, scalloped cephalofoil with lateral eyes.
 if(kind===9)for(const s of [-1,1])for(let j=0;j<=N*.202;j++){
   const v=j/(N*.202);
   ball(.046+.034*v**3,j*s/N,0,.044-.016*v+.006*cos(11*v),.014,.024-.01*v,back,8);
 }
 // Median fins curve back as their chord narrows.
 function dorsal(u,l,h,sweep,z0){
   for(let k=0;k<=h*N;k++){
     const t=k/(N*h),b=u+sweep*t**1.65,span=l*(1-t)**1.08;
     for(let i=round(N*(b-span*.54));i<=round(N*(b+span*.46));i++){
       const w=round(N*.012*(1-t));
       for(let j=-w;j<=w;j++)put(i,j,k+N*z0,j?back:deep);
     }
   }
 }
 if(kind===0)dorsal(.72,.087,.061,.031,.033);
 if(kind===1)dorsal(.422,.173,.245,.042,.099);
 if(kind===2)for(let m=0;m<6;m++){
   const u=.602+m*.041,[,h,c]=sample(profile,u);
   ball(u,0,c+h-.006,.026,.016,.039-.004*m,deep);
 }
 if(kind===3)dorsal(.461,.161,.143,.065,.08);
 if(kind===4)ball(.566,0,.084,.113,.015,.022,back);
 if(shark){
   dorsal(kind===7?.444:.389,.166,kind===9?.19:.158,.057,kind===9?.051:.074);
   dorsal(.716,.065,.052,.018,.022);
 }
 for(const s of [-1,1]){
   const root=s===-1?10:12;
   // Separate wrist, shoulder and leading-edge lobes.
   for(let i=0;i<=N;i++){
     const t=i/N;
     const u=shoulder-.017+t*(seal?.097:cow?.131:kind===0?.167:kind===2?.117:.132);
     const reach=seal?.156:cow?.092:shark?.189:kind===2?.081:kind===0?.128:.138;
     const x=s*(width*.74+reach*t);
     const z=elbow-(seal?.088:cow?.156:shark?.069:.134)*sin(t*1.53);
     const span=(seal?.084:cow?.065:kind===1?.074:shark?.062:.046)*sqrt(1-t*t)*(.68+.46*t);
     const col=kind===1?deep:seal?deep:kind===0&&t>.88?white:back;
     ball(u,x,z,max(span,.008),.017,.012+.009*(1-t),col,root);
     if(seal&&t>.52)ball(u+.017,x,-.17,.071,.019,.015,deep,root);
     if(shark&&t<.62)ball(.59+t*.109,s*(.031+t*.096),-.042-t*.064,.035*(1-t),.018,.011,back,s<0?14:15);
   }
   if(shark){
     // Asymmetric vertical caudal lobes.
     for(let j=0;j<=N;j++){
       const t=j/N,u=.827+(s>0?.165:.131)*t**1.42;
       const z=s*t*(s>0?.202:.139);
       ball(u,0,z,.043*(1-t)+.013,.012+.008*(1-t),.015,kind===7&&j%9===0?side:back,7);
     }
   }else if(cow){
     ball(.865,0,-.013,.135,.136,.019,back,7);
     ball(.79,0,-.012,.077,.071,.025,side,7);
   }else if(seal){
     for(let k=0;k<5;k++)ball(.893+.006*k,s*(.039+.022*k),-.162+.003*k,.105-.003*k,.022,.018,deep,s<0?14:15);
   }else{
     const span=kind===0?.125:kind===2?.141:.159;
     for(let j=0;j<=round(span*N);j++){
       const v=j/round(span*N),u=.886+.102*v**1.67;
       const d=.009+(.037+.03*sin(v*PI))*(1-v**1.7);
       ball(u,s*j/N,.016*v*v,d,.012,.009+.01*(1-v),v>.88?deep:back,7);
     }
   }
   if(shark)for(let g=0;g<5;g++)for(let k=0;k<=N*.075;k++){
     const z=k/N-.033,u=shoulder-.036-g*.024+.34*z;
     dot(u,s*sideAt(u,z),z,deep===0x203c58?ink:0x233847);
   }
   if(seal||cow){
     ball(.034,s*.041,seal?.107:-.048,.046,.056,.048,seal?0xbd835c:side,8);
     for(let j=0;j<10;j++){
       const v=j/10;
       dot(.002+v*.012,s*(.015+.067*v),(seal?.103:-.058)+.017*sin(j*4),j%2?bone:deep,8);
     }
     dot(.002,s*.031,seal?.136:-.022,ink,8);
     if(seal)for(let j=0;j<60;j++){
       const t=j/59;
       const nose=.021+.046*t*t,lateral=s*(.056+.032*t),h=.097-.233*t;
       ball(nose,lateral,h,.021-.01*t,.02-.009*t,.018,t>.68?0xfff5d8:bone,8);
       dot(nose,lateral,h,bone,8);
     }
   }
   const [eye,ez]=[[.218,.003],[.124,-.004],[.276,-.018],[.161,-.01],[.139,-.014],[.084,.155],[.084,-.008],[.068,.001],[.119,.008],[.071,0]][kind];
   const orb=kind===9?.202:sideAt(eye,ez);
   const d=seal||cow?.019:.012;
   ball(eye,s*orb,ez,d,.012,d,ink,8);
   dot(eye,s*orb,ez,ink,8);
   if(kind!==9)dot(eye-.008,s*(orb+.007),ez+.01,kind===1?0x8ca8b9:0xb0deeb,8);
   if(seal){
     for(let i=0;i<6;i++)for(let j=0;j<4;j++)dot(.006+.008*j,s*(.031+i*.013+j*.002),.121-.015*j-.003*i,i%2?0xcfaf8c:0xe8cc9d,8);
   }
 }
 if(seal||cow)ball(.079,0,seal?.061:-.089,.052,.075,.028,deep,9);
 if(kind===4)for(let i=1;i<=round(N*tusk/4.6);i++){
   put(-i,0,0,i%4===0?0xd5a971:bone,8);
   if(i<N*.19)put(-i,-1,0,bone,8);
 }
 if(kind<=4){
   const u=kind===2?.045:kind===3?.193:.242,[,h,z]=sample(profile,u);
   dot(u,kind===2?-.033:0,h+z,ink,8);
 }
 // Separate the dentary from the rostrum, leaving the tusks on the skull.
 const [hinge,line,,start,type]=mouths[id];
 for(let i=round(start*N);i<round(hinge*N);i++){
   const u=i/N;
   const split=round(N*(line-.005*sin(PI*(u-start)/(hinge-start))));
   let w=-1;
   for(let j=0;j<=.15*N;j++){
     const cap=voxels.get(key(i,j,split));
     if(cap&&!(seal&&j>=.038*N)&&!(kind===9&&j>.046*N))w=j;
   }
   if(w<0)continue;
   if(type==='lower')w=min(w,round((.012+.12*u)*N));
   if(seal)w=min(w,round(.037*N));
   for(let j=-round(.14*N);j<=round(.14*N);j++){
     if(abs(j)>w&&type!=='lower')continue;
     const top=voxels.get(key(i,j,split));
     if(!top)continue;
     if(type==='lower'&&abs(j)>w){
       for(let k=split-1;k>=-N*.14;k--)voxels.delete(key(i,j,k));
       continue;
     }
     for(let k=split-1;k>=-N*.15;k--){
       const v=voxels.get(key(i,j,k));
       if(v&&!(seal&&v.b===8&&abs(j)>.034*N))v.b=9;
     }
     if(!voxels.has(key(i,j,split-1)))put(i,j,split-1,seal?deep:white,9);
     if(type==='lower')put(i,j,split-2,back,9);
     if(abs(j)===w)top.c=ink;
   }
 }
 // Diagonal one-cell details (tips, baleen and tusks) need face support
 // after rounding, especially on the far mesh.
 const main=new Set(),open=[key(round(.32*N),0,0)];
 const steps=[1,-1,256,-256,65536,-65536];
 for(let n=0;n<open.length;n++){
   const pos=open[n];
   if(!voxels.has(pos)||main.has(pos))continue;
   main.add(pos);
   for(const d of steps)open.push(pos+d);
 }
 for(const [pos,v] of voxels){
   if(main.has(pos))continue;
   let best=Infinity,to;
   for(const m of main){
     const a=voxels.get(m),d=abs(v.i-a.i)+abs(v.j-a.j)+abs(v.k-a.k);
     if(d<best){best=d;to=a}
   }
   if(best>5){voxels.delete(pos);continue}
   const point={...v};
   for(const axis of ['i','j','k'])while(point[axis]!==to[axis]){
     point[axis]+=Math.sign(to[axis]-point[axis]);
     const next=key(point.i,point.j,point.k);
     if(!voxels.has(next))voxels.set(next,{...point});
     main.add(next);
   }
   main.add(pos);
 }
 return {voxels,key};
}
