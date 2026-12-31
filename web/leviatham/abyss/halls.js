const {sin,cos,PI,abs,max,min,sqrt,hypot,floor}=Math,T=PI*2;
const palette=[
 [0x365568,0xffc478],[0x16435f,0x47ddff],[0x09243f,0x69bcfc],[0x421f30,0xff7552],[0x492236,0xffb258],[0x352748,0xc6a0ff],[0x244054,0xffd085],[0x174544,0x5ce1c4],[0x413823,0xd7e159],[0x0d3b41,0x67f1e7],[0x081b21,0x54ffbe],[0x21435a,0xffd183],[0x24091c,0xff293c]];
const rgb=n=>[n>>16&255,n>>8&255,n&255].map(v=>v/255);
const cache=new Map();
export function block(out,x,y,z,w,h,d,c,g=0,a=0,b=1,yaw=0){
 if(!cache.has(c))cache.set(c,rgb(c));
 const [r,v,k]=cache.get(c),u=cos(yaw),s=sin(yaw);
 out.push(x,y,z,w*u,0,-w*s,0,h,0,d*s,0,d*u,r*b,v*b,k*b,g,a);
}
export function path(i,z){
 if(i===3||i===7||i===9||i===10||i===13)return sin((z+13)*.162)*(i===13?2:3.7);
 if(i===11)return max(0,z-4)**2*.00037;
 return 0;
}
export function height(i,x,z){
 const u=x-path(i,z);
 if(i===5)return .45+.78*cos((z+3)*.19)-.012*u*u-.24*Math.exp(-u*u);
 if(i===13)return min(2.35,max(0,(z-9)*.185));
 if(i===2||i===10)return max(-1.08,min(.28,.4-min(z+11,26-z)*.23));
 if(i===3)return max(.13,1.62-.088*(z+13));
 if(i===7)return .9+1.1*sin(.145*z);
 if(i===1||i===11)return .1;
 return .22+.17*sin(.23*z);
}
export const width=i=>[0,7,7,2.25,4.3,7.5,5,2.6,4.5,2.5,5,2.72,5,3.3][i];
export function chamber(id,flags={}){
 let seed=id*71+12;
 const R=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const data=[],lights=[],water=[],obstacles=[],ss=[-1,1],fog=rgb(palette[id-1][0]),light=rgb(palette[id-1][1]);
 const level=[1,2,3,7,8,9,10,12,13].includes(id)?([2,10].includes(id)?0:-.24):-50;
 const key=id===13?[0,12,20]:id===3?[-6,10,9]:id===11?[-5,2,0]:id===5?[0,7,26]:[0,6,14];
 const B=(...a)=>block(data,...a),glint=(x,y,z,c,r)=>lights.push(x,y,z,...rgb(c),r);
 const pathX=z=>path(id,z),H=(x,z)=>height(id,x,z),iron=0x39404c,brick=0x83635c,ivory=0xe1cfaf,amber=0xffbc59,mint=0x77ffcd;
 const fleck=()=>.74+R()*.48;
 function pillar(x,y,z,w,h,c){
  B(x,y+h/2,z,w,h,w,c);for(const t of [0,.08,.92,1])B(x,y+h*t,z,w*1.35,.24,w*1.35,c);
 }
 function ray(a,b,r,c,g=0,mode=0){
  let [x,y,z]=b.map((v,j)=>v-a[j]),l=hypot(x,y,z),k=hypot(x,z);
  if(k<.001){B(a[0],a[1]+y/2,a[2],r,l,r,c,g,mode);return}
  data.push(a[0]+x/2,a[1]+y/2,a[2]+z/2,r*z/k,0,-r*x/k,x,y,z,r*x*y/k/l,-r*k/l,r*z*y/k/l,...rgb(c),g,mode);
 }
 function arch(x,y,z,w,h,r,c,n=24,mode=0){
  let prev;
  for(let j=0;j<=n;j++){
   const a=PI*j/n,p=[x+w*cos(a),y+h*sin(a),z];
   if(prev)ray(prev,p,r,c,.02,mode);prev=p;
  }
 }
 function lamp(x,y,z,h=3){
  pillar(x,y,z,.14,h,iron);B(x,y+h,z,.46,.68,.46,amber,1.85);
  for(const s of ss)for(let t of ss)B(x+s*.235,y+h,z+t*.235,.04,.74,.04,iron);
  for(let i=0;i<4;i++)B(x,y+h+.39+i*.11,z,.74-i*.19,.12,.74-i*.19,iron);
  B(x,y+h-.4,z,.66,.12,.66,iron);glint(x,y+h,z-.32,amber,5.5);
 }
 function ghost(x,y,z,r=1,dark=false){
  let c=dark?0x1c1728:0x7ed2c4,gl=dark?0:.46;
  for(let i=0;i<8;i++)B(x,y+r*(1.1-.16*i),z,r*(.47+i*.042),r*.168,r*(.28+.029*i),c,gl,2,.95-i*.08);
  B(x,y+1.52*r,z,.48*r,.51*r,.44*r,c,gl,2);
  B(x,y+1.78*r,z,.82*r,.085*r,.7*r,c,gl,2);B(x,y+1.98*r,z,.54*r,.37*r,.51*r,c,gl,2);
  for(let s of ss){
   B(x+.11*s*r,y+1.55*r,z-.238*r,.064*r,.067*r,.052*r,dark?amber:0xffffff,2,2);
   ray([x+.24*r*s,y+1.15*r,z],[x+.5*r*s,y+.7*r,z-.22*r],.13*r,c,gl,2);
  }
  if(!dark)glint(x,y+1.3*r,z-.42*r,mint,r*2.5)
 }
 function building(x,y,z,w,h,side){
  B(x,y+h/2,z,4,h,w,brick,0,0,fleck());
  for(let i=0;i<6;i++)B(x,y+h+i*.32,z,4.5-i*.64,.34,w+.08,iron);
  B(x+.91,y+h+1.5,z-.8,.65,3,.64,brick);
  for(let t=1.3;t<h-.5;t+=2.7){
   for(let j=-1;j<=1;j++){
    let m=z+j*w*.28;
    B(x+2.02*side,y+t,m,.13,1.65,w*.2,iron);
    B(x+2.1*side,y+t,m,.09,1.29,w*.17,R()<.24?mint:amber,R()<.45?.8:-.14);
    B(x+2.15*side,y+t,m,.09,1.3,.07,iron);B(x+2.16*side,y+t+.16,m,.1,.069,w*.17,iron);
   }
   B(x+2.08*side,y+t-.91,z,.26,.14,w,ivory)
  }
 }
 function clock(x,y,z,f){
  B(x,y+f*6,z,4.7,14,4.7,0x745746);
  for(let i=0;i<11;i++)B(x,y+f*(i*1.26-1),z,5,.24,5,ivory);
  for(let j=-3;j<4;j++)for(let s of ss){
   B(x+j*.67,y+f*7,z+s*2.39,.31,8,.18,iron);
   B(x+j*.67,y+f*7,z+s*2.55,.09,8,.24,ivory);
  }
  for(let i=0;i<26;i++){
   let d=5.4*(1-i/26);
   B(x,y-f*(2.43+i*.26),z,d,.29,d,i%4?iron:ivory)
  }
  B(x,y-9.6*f,z,.13,2.2,.13,amber,.63);
  for(let j=-22;j<=22;j++)B(x,y+j*.09,z-2.51,sqrt(1-(j/23)**2)*4,.1,.16,0xffaf44,.83);
  for(let j=0;j<60;j++){let a=j*T/60,r=j%5?.084:.19;B(x+1.78*sin(a),y+1.78*cos(a),z-2.64,r,r,.14,iron)}
  // Gothic belfry, corner pinnacles and twelve radial hour markings.
  for(let s of ss)for(let t of ss){
   const u=x+2.34*s,v=z+2.34*t;
   pillar(u,y-3, v,.36,6,0xaa8554);
   for(let j=0;j<10;j++)B(u,y-f*(3+j*.26),v,.49-j*.044,.29,.49-j*.044,j===9?amber:iron,.11);
  }
  for(let i=0;i<12;i++){
    let a=i*PI/6;
    for(let k=-1;k<=1;k++){
     let b=a+k*.067;
     ray([x+1.39*sin(b),y+1.39*cos(b),z-2.66],[x+1.69*sin(b),y+1.69*cos(b),z-2.66],.046,0x1b141a)
    }
    for(let j=0;j<10;j++){
      let b=a+j*PI/60;
      B(x+2.04*sin(b),y+2.04*cos(b),z-2.6,.136,.135,.17,0xc58c38,.39)
    }
  }
  if(id===1||flags.clock)for(let [dx,dy] of [[1.28,.9],[-.49,.88]])ray([x,y,z-2.72],[x+dx,y+dy,z-2.72],.14,iron);
  glint(x,y,z-2.82,amber,6)
 }
 function organ(x,y,z,w,h,d,c,mode=0,n=22){
  for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
   let a=i/(n+.5),b=j/(n+.5),f=1-a*a-b*b;
   if(f<=0)continue;
   let r=d*sqrt(f),v=.81+.13*sin(i*.51+j*.4)+R()*.15;
   B(x+a*w,y+b*h,z,w/n*1.03,h/n*1.03,r*2,c,.07,mode,v);
   if(R()<.3)B(x+a*w,y+b*h,z-r,w/n*.94,h/n*.39,.18,c,.2,mode,v);
  }
 }
 // Walkable strips share their floor function with collision and camera.
 if(level>-20)block(water,0,level-.06,8,155,.12,164,id===9?0x9d9c27:0x215977,-1);
 const floorC=id===5?0xcd6e79:[3,1,11].includes(id)?0x756e6b:[7,13].includes(id)?ivory:id===9?0x956749:0x68617a;
 for(let j=-34;j<77;j++){
  let z=j*.5,x=pathX(z),w=width(id),n=Math.ceil(w/.56);
  for(let i=-n;i<=n;i++){
   let u=x+i*w/n,y=H(u,z),h=id===5?1.9:.82;
   B(u,y-h*.5,z,w/n*1.04,h,.55,floorC,0,0,fleck()*(abs(i)===n?1.24:1));
   if(id===5)for(let m=0;m<3;m++)B(u+R()*.35,y+.02,z+R()*.29,.11+R()*.11,.05+R()*.08,.12,0xed9291,0,0,fleck())
  }
  if(j%8===0&&id!==5)for(let s of ss)B(x+s*(w-.2),H(x,z)-2,z,.52,3.8,.54,iron);
  if(j%17===0&&j>-34)for(let s of ss){
   let u=x+s*(w-.27);
   if(id===11&&s===-1)continue;
   lamp(u,H(u,z),z,id===3?2.24:3);obstacles.push([u,z,.34])
  }
 }
 if(id!==1&&id!==12){
  const mouth=id===5,train=id===11;
  for(let j=-4;j<13;j++){
   let z=j*5,w=train?13:mouth?18:23,h=train?13:mouth?18:25;
   arch(0,-2,z,w,h,5.65,mouth?0x532a42:0x23334a,22,id===4||id===8?4:0);
   if(train){
    arch(-1.2,-1,z,8.4,7.5,.52,0x344355);
    for(let s of ss)ray([s*3.2,5.85,z],[s*3.2,5.85,z+5],.26,0x6a7562);
   }else if(!mouth){
     for(let s of ss){
       let points=Array.from({length:18},(_,k)=>[s*(w-3.4)*cos(k*PI/35),-2+(h-3.55)*sin(k*PI/35),z+sin(k*.25)*1.1]);
       for(let k=1;k<points.length;k++)ray(points[k-1],points[k],1.34-.035*k,ivory,.12,id===8?4:0);
     }
     B(0,h-5.7,z,2,1.4,4.4,ivory)
   }
  }
 }
 if(id===1||id===5){
  for(let s of ss)for(let j=-3;j<10;j++)building(s*(id===1?12.5:11),-1,j*5.4,5.26,7+R()*6,-s);
 }
 if(id===1){clock(-4.8,18,38,-1);for(let i=0;i<48;i++)B(R()*76-38,3,48+R()*15,4,8+R()*27,5,iron)}
 if(id===2||id===3){
  clock(-7.3,10.85,8,1);
  for(let i=0;i<20;i++)ghost(-6+R()*7,R()*13+1,11+R()*8,.67+R()*.44);
  for(let i=0;i<345;i++){
   let x=8.3+R()*5,z=22+R()*3;
   B(x,R()*26,z,.18,R()*6,.19,0x70c5fe,R()*.61+.24,3)
  }
  for(let j=-6;j<=6;j++)arch(j*7,0,41,3.52,6,.82,0x8b8190);
  B(0,6.23,41,90,.76,2,iron);
  for(let j=-7;j<7;j++)B(j*5,6+R()*4,48,4,5+R()*9,4,iron);
  for(let j=0;j<30;j++){
    const u=7+R()*8,v=21+R()*4;
    B(u,R()*.33,v,.66,.4,.66,0x61bdf1,.58,5);
    if(j%4===0)glint(u,.45,v-1,0x44b6ff,5);
  }
  for(let j=0;j<3;j++)glint(10,5+j*7,18,0x539bff,22);
  for(let s of ss)for(let j=0;j<8;j++){
   const x=s*(14+R()*2),z=j*5.95-5;
   for(let k=0;k<7;k++)B(x,-.82+k*.75,z,5.2-.64*k,.78,5.52-k*.46,0x202439);
   if(j%2)building(x+s,3,z,5.55,6+R()*6,-s);
   else pillar(x,0,z,1.54,13.4,ivory)
  }
  if(id===2)for(let j=0;j<18;j++)arch(0,-2,1+j*1.45,7,13,1.06,0x477281);
 }
 if(id===5){
  for(let s of ss)for(let i=0;i<89;i++){
   const x=s*(7.03+sin(i*.105)),z=i*.64-17;
   let h=5.8+R()*3;
   ray([x,h,z],[x*.71,15,z+.3],.47,0xc58c51,.19);
   ray([x*.71,15,z+.3],[x*.34,19,z+.67],.59,ivory,.12);
   for(let j=0;j<4;j++)B(x+R()*.18,h-.38,z+R()*.4,.048,1.1+R(),.06,amber,.52)
  }
  for(let j=0;j<22;j++)arch(0,-1,j*2.3-14,11,15,.78,0x994457);
  const red=0xe63632;
  B(5.7,1,-3,1.45,3.6,1.46,red,.12);
  for(let i=0;i<5;i++)for(let j=-1;j<=1;j++)B(5.7+j*.38,.13+i*.51,-3.75,.32,.41,.1,iron);
  B(5.7,2.51,-3.75,1.16,.32,.09,ivory,.85);B(5.7,2.87,-3,1.67,.19,1.63,red);
  obstacles.push([5.7,-3,1.2]);
  // Veil, hands and long articulated fingers of the widow.
  for(let j=-22;j<=22;j++){
   let x=j*.16,y=13.6-abs(j)*.08;
   B(x,y-1.6,16+abs(x)*.62,.18,3.65+R(),1,0x171322,0,2,fleck());
   B(x,y-6,17.7,.19,7+R()*3,2,0x221724,0,2,fleck());
  }
  for(let s of ss){
   B(.43*s,11.77,15.03,.16,.19,.19,amber,3,2);
   glint(.43*s,11.77,14.88,0xff6b11,1.7);
   for(let i=0;i<20;i++){
    const u=s*(.62+i*.144);
    ray([u*.64,13.38-.06*i,15.3],[u,6.2+R()*2.6,14.96+abs(u)*.22],.115,0x291d32,.025,2);
    ray([u,6.2,15.6],[u*1.18,2.2+R()*3.4,14.8],.106,0x211525,0,2)
   }
   ray([s,10,17],[s*5,11,13],.7,0x1a1420,0,2);
   ray([s*5,11,13],[s*6,7,8],.55,0x151426,0,2);
   for(let j=0;j<5;j++){
    ray([s*6,7,8],[s*(5.4+j*.31),6.8,6],.15,0x241926,0,2);
    ray([s*(5.4+j*.31),6.8,6],[s*(5+j*.46),5.64+j*.12,5.7],.114,0x241926,0,2)
   }
  }
  glint(0,3,35,amber,20);
 }
 if(id===11){
  const red=0xc1372a;
  for(let j=0;j<4;j++){
   let z=-3+j*12.4;
   B(-5,1.33,z+6,3.95,3.82,12.1,red,.26);B(-5,3.31,z+6,3.68,.33,12.1,iron);
   for(let i=0;i<6;i++)B(-5,3.36+.074*i,z+6,3.82-i*.36,.083,12.11,iron);
   B(-5,3.18,z-.14,1.8,.38,.11,0x151e26);
   for(let i=-3;i<=3;i++)B(-5+i*.19,3.18,z-.21,.085,.14,.024,amber,.91);
   B(-5,.15,z-.17,3.97,.14,.21,ivory);
   for(let i=0;i<7;i++){
    let Z=z+i*1.64+1;
    B(-3,1.94,Z,.09,1.89,1.46,0x0d1822);
    ghost(-2.91,1.03,Z,.81,true);for(let t of ss)B(-2.69,2.29,Z+t*.094,.072,.06,.057,0xbdffe4,2,2);
    B(-2.85,1.92,Z,.12,.07,1.52,0x77948d);
    for(let y of [1.06,2.8])B(-2.93,y,Z,.2,.14,1.6,iron);
   }
   for(let s of ss){
    B(-5+s*.85,1.95,z-.1,1.52,1.67,.12,0x12282d);
    ghost(-5+s*.85,1.18,z-.2,.76,true);
    B(-5+s*1.34,.55,z-.13,.39,.39,.21,mint,2);glint(-5+s*1.34,.55,z-.31,mint,4);
   }
  }
  for(let j=-19;j<44;j++){
   B(-5,-.58,j,4.25,.16,.45,0x583c33);B(4.61,2,j,1.6,8,1.02,iron,0,0,fleck());
   for(let i=0;i<10;i++)B(3.75,i*.43,j,.15,.412,.95,ivory,0,0,fleck());
   const nerve=z=>[sin(z*.82)*.32,5.04+.18*cos(z*1.64),z];
   ray(nerve(j),nerve(j+1),.15,mint,1.36);
   for(let s of ss){
     const q=[s*.82,5.18,j+.32];ray(nerve(j),q,.065,mint,.92);
     ray(q,[s*(1.13+R()),5.38,j+.82],.044,mint,.5)
   }
   if(j%4===0)glint(0,4.83,j,mint,4.1);
  }
  for(let s of ss) B(-5+s,-.45,12,.16,.18,64,0x7d9292);
  for(let j=0;j<32;j++)B(3.66,2.74+sin(j*T/32),-3+cos(j*T/32),.18,.24,.24,red,.2);
  B(3.49,2.74,-3,.23,.51,2.86,0x243c75);
 }
 if(id===13){
  // Anatomical ventricular mass and branching aorta, all driven by one pulse.
  organ(-.76,12,20,3.46,4.08,3.35,0xd51c3d,1,41);
  organ(1.5,10.36,19.34,2.6,3.62,2.95,0xd82634,1,32);
  for(let s of ss){
    organ(s*2.15,14.16,19,2.04,1.71,2.47,0xbc2945,1,21);
    for(let i=0;i<4;i++){
     let x=s*(i+.5);let p=[x*.66,13.9,20];
     for(let j=1;j<18;j++){
       let q=[x*(1+j*.16)+s*sin(j*.31),13.9+j*.58,19+cos(j*.26+i)*2.6];
       ray(p,q,1.22-j*.043,i%2?0x6a4672:0xa62531,.1,1);p=q
     }
    }
  }
  for(let i=0;i<13;i++){
   let p=[-.72,15,16.68];
   for(let j=0;j<19;j++){
    let y=14.86-j*.33,x=-1+j*.11+(i-6)*.054*min(j,10)+.16*sin(j*.62+i);
    let surf=(X,Y,Z,w,h,d)=>Z-d*sqrt(max(0,1-((x-X)/w)**2-((y-Y)/h)**2));
    let depth=min(surf(-.76,12,20,3.46,4.08,3.35),surf(1.5,10.36,19.34,2.6,3.62,2.95),surf(2.15,14.16,19,2.04,1.71,2.47),surf(-2.15,14.16,19,2.04,1.71,2.47));
    if(depth>18.5)break;
    let q=[x,y,depth-.08];if(!j)p=q;
    if(j)ray(p,q,.13-j*.004,i%3?0xff5333:0x692748,i%3?.64:0,1);p=q;
   }
  }
  for(let s of ss)for(let j=0;j<9;j++){
   let z=-8+j*5.7,x=s*10;
   pillar(x,-1,z,1.55,15,iron);arch(0,12,z,10,9,1.1,ivory);
   for(let a=0;a<3;a++){
    B(x+2*s,7,z+a*1.4,.22,14,.99,0x556785,.61);
    B(x+2*s,8,z+a*1.4+.64,.62,16,.28,iron)
   }
   if(!flags.won&&j>=2&&j<7)ghost(s*(5+R()*2),3+j*.41,z,1.57);
  }
  for(let i=0;i<48;i++){
   let a=i*T/48;
   ray([0,10,36],[7*cos(a),10+7*sin(a),36],.17,0xff613e,.68);
   B(7*cos(a),10+7*sin(a),36,.9,.9,.6,ivory)
  }
  for(let m=0;m<12;m++){
   const a=m*T/12;
   for(let i=0;i<26;i++){
    let b=i*T/26,r=4.82+2.65*cos(b),v=1.1*sin(b);
    B(r*cos(a)-v*sin(a),10+r*sin(a)+v*cos(a),35.5,.36,.35,.26,i%4?0xbf3d43:amber,.8);
   }
  }
  for(let j=0;j<13;j++)for(let s of ss)B(s*6.2,.26,j*2.4-14,3.1,.92,.33,0x413130);
  glint(0,11.5,15.52,0xff3627,19)
 }
 if(id===6||id===8){
  for(let s of ss){
   organ(s*11,8,17,5.2,7.9,13,id===8?0x874872:0x9a77ab,4,30);
   for(let j=0;j<21;j++){
    let p=[s*7,1.4,j*1.9-6];
    for(let k=1;k<22;k++){
     let q=[s*(7+.9*sin(k*.57+j*.34)),1.4+k*.76,p[2]+.45*cos(k*.31+j)];
     ray(p,q,id===6?.45:.24,id===6?0xc7a5ec:0x8de2d9,.37,4);p=q
    }
   }
   for(let j=0;j<10;j++){
    if(id===6)building(s*12,-1,4.9*j-14,4.84,4.3,-s);
    else{pillar(6.1*s,-1,j*4.8-10,.77,12,0xab7442);arch(0,10,j*4.8-10,6.1,4.8,.43,0xc28259,20,4)}
   }
  }
 }
 if(id===6){
   for(let s of ss){
    organ(3.37*s,10.2,15,3.57,3.9,4.6,0xaf7191,0,28);
    for(let i=0;i<11;i++){
     let prev;
     for(let j=-14;j<=14;j++){
      const a=(i-5)*.173+.064*sin(j*.5+i),b=j*.062,k=1-a*a-b*b;
      if(k<=0){prev=null;continue}
      const p=[s*(3.37+3.57*a),10.2+3.9*b,15-4.6*sqrt(k)];
      if(prev)ray(prev,p,.408,0xd999a9,.07);
      prev=p;
     }
    }
   }
   pillar(0,.08,10,.56,1.06,brick);B(0,1.23,10,1.64,.19,.91,iron);
   B(0,1.46,10,1.2,.38,.38,amber,.34);obstacles.push([0,10,.81])
  }
  if(id===8)for(let s of ss){
   let a=[0,17,15];
   for(let i=0;i<=10;i++){
    let b=[s*i*.92,16-i*.94,15-i*.54];
    ray(a,b,.97-.055*i,0x9f666f,.12,4);
    if(i>3)ray(b,[b[0]+s*1.26,b[1]+1.7,b[2]-.98],.32,ivory,.16,4);
    a=b
   }
  }
  if(id===4||id===10)for(let i=0;i<20;i++){
  let z=i*2.8-15;
  arch(pathX(z),-1,z,id===4?6:8,10,.85,id===4?0xb7546a:0x9c7848,28,4);
  for(let s of ss)B(pathX(z)+s*6,2,z,.83,5,2.78,brick,.07,4);
 }
 if(id===7||id===9){
  for(let j=0;j<15;j++)for(let s of ss){
   const x=s*(8+R()*5),z=j*3.9-13;
   if(id===7){
    pillar(x,-1,z,.7,12,ivory);arch(0,11,z,abs(x),9,.63,ivory)
   }else{
    B(x,.24,z,4,2,3,0x774830,0,5);pillar(x,0,z,.45,7,iron);
    ray([x,5,z],[x*.52,10,z],.36,0xca8545);
    B(x*.52,7,z,.07,6,.07,0x987f6e)
   }
   if(j%3===0)ghost(x*.7,2,z,1.31);
  }
 }
 if(id===12){
  for(let i=0;i<42;i++)B(0,i*.48,40,6-i*.06,.49,6-i*.06,i%14<7?ivory:0xc74245);
  B(0,21,40,3.5,2,3.5,amber,flags.beacon?2:.18);if(flags.beacon)glint(0,21,38,amber,32);
  for(let s of ss)for(let j=0;j<18;j++)B(s*(9+j*.68),-1+j*j*.017,2*j,5,2,5,0x6bd0da,0,0,fleck())
 }
 if(id!==5&&id!==11&&id!==13)for(let i=0;i<6;i++)ghost((i%2?1:-1)*(width(id)+R()*4),1.6+R()*3,i*6-2,1.1);
 for(let j=0;j<380;j++)B(R()*32-16,R()*12-2,R()*53-14,.041,.045,.041,j%3?mint:amber,1.24,6);
 // Brass threshold at the end of each walkable corridor.
 const Z=29,x=pathX(Z),y=H(x,Z);
 arch(x,y,Z,2.6,4.7,.27,amber,26);arch(x,y,Z+.28,2.79,4.87,.42,iron);
 for(let s of ss)lamp(x+s*2.42,y,Z,2.32);
 return {data,lights,water,level,key,fog,light,obstacles,reach:id===11?24:39};
}

export function wanderer(x,y,z,yaw,step,move,torch,swim){
 const p=[],u=cos(yaw),s=sin(yaw);
 function B(a,b,c,w,h,d,col,g=.09){
   block(p,x+a*u+c*s,y+b,z-a*s+c*u,w,h,d,col,g,0,1,yaw);
 }
 const ivory=0xe7efff,ink=0x20253d,sky=0x53638b,gold=0xe9a359,skin=0xefc7b2;
 B(0,1,0,.53,.68,.34,ink);B(0,.82,0,.62,.067,.38,gold);
 for(let j=0;j<5;j++)B(0,.67+j*.074,0,.73-j*.04,.079,.43-j*.012,j===0?gold:ink);
 B(0,1.49,0,.58,.54,.53,skin);
 for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
  let f=1-(i*i+j*j)/32;if(f<0)continue;
  let h=.16+.51*sqrt(f);
  B(i*.068,1.74-h*.24+((j*i)%3)*.013,j*.064,.073,j>2?h*.52:h,.076,ivory,.18);
 }
 for(let i=-4;i<=4;i++){
   for(let j=0;j<4;j++)B(i*.073,1.82-.113*j+.022*sin(i*27),-.235-.056*cos(i*.55)-j*.024,.09,.16,.099, j===3?0xabb4d6:ivory,.12);
   B(i*.079,.857+.12*cos(i*.6),-.231,.078,.052,.038,gold);
   B(i*.079,.783+.12*cos(i*.6),-.235,.078,.053,.041,sky);
  }
 for(let v of [-1,1]){
  B(.126*v,1.47,.277,.076,.094,.03,ink);B(.125*v,1.48,.296,.047,.035,.02,gold);
  for(let j=0;j<6;j++)B(v*(.28+j*.025),1.79+.21*sin(j*.46),.13-j*.075,.132-j*.014,.14-j*.014,.111,j%2?0x754e47:0xb38b68);
  for(let j=0;j<6;j++)B(v*.308,1.58-j*.071,-.21,.127,.124,.162,ivory);
  let k=sin(step)*v*move;
  B(v*.155,.45,0,.195,.4,.25,sky);B(v*.155,.228+.09*max(0,k),k*.19,.217,.39,.274,ink);
  B(v*.155,.076+.09*max(0,k),.04+k*.23,.245,.152,.36,0x483644);
  B(v*.345,1.1,-k*.11,.172,.32,.245,sky);
  B(v*(swim?.56:.401),.918,-k*.14,.18,.24,.192,ink);
  B(v*.412,.79,-k*.155,.142,.126,.154,skin)
 }
 B(.45,.59,0,.17,.244,.17,torch?0xffb754:ink,torch?1.7:0);
 for(let t of [.45,.713])B(.45,t,0,.23,.057,.23,ink);
 return p;
}
