const {sin,cos,PI,abs,max,min,sqrt,hypot,floor}=Math,T=PI*2;
const palette=[
 [0x365568,0xffc478],[0x16435f,0x47ddff],[0x09243f,0x69bcfc],[0x421f30,0xff7552],[0x492236,0xffb258],[0x352748,0xc6a0ff],[0x244054,0xffd085],[0x174544,0x5ce1c4],[0x413823,0xd7e159],[0x0d3b41,0x67f1e7],[0x092325,0x54ffbe],[0x21435a,0xffd183],[0x24091c,0xff293c]];
const rgb=n=>[n>>16&255,n>>8&255,n&255].map(v=>v/255);
const cache=new Map();
export function block(out,x,y,z,w,h,d,c,g=0,a=0,b=1,yaw=0){
 if(!cache.has(c))cache.set(c,rgb(c));
 const [r,v,k]=cache.get(c),u=cos(yaw),s=sin(yaw);
 out.push(x,y,z,w*u,0,-w*s,0,h,0,d*s,0,d*u,r*b,v*b,k*b,g,a);
}
export function path(i,z){
 if(i===3||i===7||i===9||i===10||i===13)return sin((z+13)*.162)*(i===13?2:3.7);
 if(i===11)return -.009*max(0,z+3)**2;
 return 0;
}
export function height(i,x,z){
 const u=x-path(i,z);
 if(i===5)return .45+.78*cos((z+3)*.19)-.012*u*u-.24*Math.exp(-u*u);
 if(i===13)return min(2.35,max(0,(z-9)*.185));
 if(i===2||i===10)return max(-1.08,min(.28,.4-min(z+11,26-z)*.23));
 if(i===3)return max(.13,1.62-.088*(max(-12,z)+13));
 if(i===7)return .9+1.1*sin(.145*z);
 if(i===1||i===11)return .1;
 return .22+.17*sin(.23*z);
}
export const width=i=>[0,7,7,2.25,4.3,7.5,5,2.6,4.5,2.5,5,2.72,5,3.3][i];
export function chamber(id){
 let seed=id*71+12;
 const R=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const data=[],obstacles=[],ss=[-1,1],fog=rgb(palette[id-1][0]),light=rgb(palette[id-1][1]);
 const level=id===3||id===13?-.24:null;
 const B=(...a)=>block(data,...a),glint=(x,y,z,c,r)=>{for(let i=0;i<4;i++)B(x+.11*sin(i*7),y+.23*cos(i*4),z+.11*i,.022,.021,.021,c,.96,6)};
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
  let c=dark?0x1c1728:0x7ed2c4,gl=dark?0:.81;
  for(let i=0;i<8;i++)B(x,y+r*(1.1-.16*i),z,r*(.47+i*.042),r*.168,r*(.28+.029*i),c,gl,2,.95-i*.08);
  for(let j=0;j<8;j++)B(x,y+(1.311+.062*j)*r,z,(.29+.15*sin(j*.39))*r,.072*r,.41*r,c,gl,2);
  for(let s of ss)for(let j=0;j<8;j++){
    B(x+s*r*(.24-.023*j),y+(1.19-.055*j)*r,z-.209*r,.08*r,.069*r,.07*r,0xbee4ce,.36,2);
    B(x+s*r*(.24+.011*j),y+(.23-.071*j)*r,z,.092*r,r*(.14+R()*.15),.162*r,c,gl,2,.47)
  }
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
  for(let j=-22;j<=22;j++)B(x,y+j*.09,z-2.51,sqrt(1-(j/23)**2)*4,.1,.16,0xffc653,1.76);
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
  for(let [dx,dy] of [[1.28,.9],[-.49,.88]])ray([x,y,z-2.72],[x+dx,y+dy,z-2.72],.14,iron);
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
 
 const floorC=id===5?0xcd6e79:[3,1,11].includes(id)?0x34302d:[7,13].includes(id)?ivory:id===9?0x956749:0x68617a;
 for(let j=-62;j<77;j++){
  let z=j*.5,x=pathX(z),w=width(id),n=Math.ceil(w/.56);
  for(let i=-n;i<=n;i++){
   let u=x+i*w/n,y=H(u,z),h=id===5?1.9:.82;
   B(u,y-h*.5,z,w/n*1.04,h,.55,floorC,0,0,fleck()*(abs(i)===n?1.24:1));
   if(id===11){
    const a=w/n*.937;
    B(u,y+.021,z,a,.044,.46,i===-n?0xadb2a1:0x7e7770,0,0,.61+R()*.56);
    if(R()>.9)B(u+.02,y+.053,z+.12,.17,.048,.14,0x736968,0,0,fleck(),.6)
   }
   if(id===5)for(let m=0;m<3;m++)B(u+R()*.35,y+.02,z+R()*.29,.11+R()*.11,.05+R()*.08,.12,0xed9291,0,0,fleck())
  }
  if(j%8===0&&id!==5&&id!==11)for(let s of ss)B(x+s*(w-.2),H(x,z)-2,z,.52,3.8,.54,iron);
  if(j%17===0&&j>-17&&id!==11)for(let s of ss){
   let u=x+s*(w-.27);
   
   lamp(u,H(u,z),z,id===3?2.24:3);obstacles.push([u,z,.34])
  }
 }
 {
  const mouth=id===5,train=id===11;
  for(let j=-7;j<13;j++){
   let z=j*5,w=train?14:mouth?18:23,h=train?16:mouth?18:25;
   arch(train?pathX(z)-2.6:0,-2,z,w,h,5.65,mouth?0x532a42:0x23334a,22,0);
   if(!train&&!mouth){
     for(let s of ss){
       let points=Array.from({length:18},(_,k)=>[s*(w-3.4)*cos(k*PI/35),-2+(h-3.55)*sin(k*PI/35),z+sin(k*.25)*1.1]);
       for(let k=1;k<points.length;k++)ray(points[k-1],points[k],1.34-.035*k,ivory,.12,0);
     }
     B(0,h-5.7,z,2,1.4,4.4,ivory)
   }
  }
 }
 if(id===5){
  for(let s of ss)for(let j=-3;j<10;j++)building(s*(11),-1,j*5.4,5.26,7+R()*6,-s);
 }
 if(id===3){
  clock(-7.3,10.85,8,1);
  for(let i=0;i<17;i++){
    let a=i*.28;ghost(-3.87+2.77*sin(a),1.2+i*.88,9.6+cos(a)*4,.71+R()*.42)
  }
  for(let s of ss)for(let i=0;i<8;i++){
    const z=i*5.7-4,x=s*13.8;
    pillar(x,0,z,.82,11.4,0x555564);
    arch(x,10.93,z,2.73,4.4,.45,0x657583);
    for(let k=0;k<10;k++)B(x-s*.36,3.76+.21*k,z,.82,.17,1.2,0x445269)
  }
  for(let j=-6;j<=6;j++)arch(j*7,0,41,3.52,6,.82,0x8b8190);
  B(0,6.23,41,90,.76,2,iron);
  for(let j=-7;j<7;j++)B(j*5,6+R()*4,48,4,5+R()*9,4,iron);
  for(let j=0;j<3;j++)glint(10,5+j*7,18,0x539bff,22);
   for(let s of ss){
    const x=10.7+s*3;
    pillar(x,-1,23.2,.71,21,0x425878);
    for(let j=0;j<8;j++)B(x+s*.51,1.09*j-.37,22.46,1.56,.99,1.56,0x2f4258,0,0,fleck())
   }
   arch(10.7,18.24,23.2,3,2.93,.82,0x6e7795);
  for(let s of ss)for(let j=0;j<8;j++){
   const x=s*(14+R()*2),z=j*5.95-5;
   for(let k=0;k<7;k++)B(x,-.82+k*.75,z,5.2-.64*k,.78,5.52-k*.46,0x202439);
   if(j%2)building(x+s,3,z,5.55,6+R()*6,-s);
   else pillar(x,0,z,1.54,13.4,ivory)
  }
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
  for(let i=0;i<32;i++){
    const z=27+R()*.38;
    B(-5+i*.062,5,z,.089,12-Math.abs(16-i)*.38,.69,0xffd473,1.66)
   }
   // The mourning veil breaks into individual strips rather than a flat sheet.
   for(let j=0;j<130;j++){
    const a=T*j/130,u=cos(a),v=sin(a),f=R();
    let p=[u*.58,14.5,16.34+v*.38];
    for(let m=1;m<=16;m++){
      const w=1.64+m*.193+sin(m*.51+j)*.15;
      let q=[w*u,14.5-m*(.57+.2*f),16.35+v*(.8+m*.053)+sin(m*.28)*.42];
      if(m>4||Math.abs(q[0])>.66||v>0)ray(p,q,.111+R()*.088,0x140f1e,0,2);
      p=q
    }
   }
   for(let s of ss)B(.433*s,11.77,14.37,.1,.117,.092,0xff8422,2.44,2);
   for(let s of ss)for(let j=0;j<12;j++){
     let x=8.46*s,z=j*4.67-13;
     for(let i=0;i<10;i++){
       B(x-s*i*.094,3.59-i*.11,z,.159,.145,3.54,0x3c2831);
       B(x-s*.92,2.38,z-1.47+.33*i,.181,.4,.328,i%2?0x773631:0x9a623c)
     }
     for(let m of ss)B(x-.93*s,1.18,z+1.58*m,.092,2.49,.103,0x54382a)
   }
   glint(0,3,35,amber,20);
 }
 if(id===11){
  const red=0x97312d,rust=0x875335,frame=0x302624,brass=0xc38a4e,coal=0x10191c,tile=0xe5cdb9,green=0x164438,glass=0x062825;
  const curve=z=>pathX(z);
  function ring(x,y,z,r,w,c,rot=0,glow=0){
   for(let i=0;i<32;i++){
    let a=i*T/32,b=(i+1)*T/32;
    const P=k=>[x+cos(k)*r*cos(rot),y+sin(k)*r,z+cos(k)*r*sin(rot)];
    ray(P(a),P(b),w,c,glow)
   }
  }
  function traveller(x,y,z,angle,lady,scale=1){
   const coat=lady?0x4d9280:0x245445,skin=0x73af95,trim=0xa2d5b6;
   function G(a,b,w,h,c,g=.31,f=0){
    B(x+a*cos(angle)-f*sin(angle),y+b*scale,z+a*sin(angle)+f*cos(angle),w,h*scale,.084,c,g,0,1,-angle)
   }
   for(let j=0;j<14;j++)G(0,.052*j,.77-.016*j,.067,coat,.41);
   for(let s of ss)for(let i=0;i<6;i++)G(s*(.093+.026*i),.411+i*.067,.079,.084,i===5?trim:0x468270,.5,-.06);
   for(let i=0;i<9;i++)G(0,.81+i*.047,.31+.061*sin(i*.43),.054,skin,.35);
   for(let s of ss){
     G(.105*s,1.034,.046,.043,0xf2fff6,2.3,-.066);
     G(.196*s,1.018,.042,.075,skin,.3,-.03);
     for(let k=0;k<10;k++){
      G((.39-.008*k)*s,.066*k,.095,.073,coat,.33,-.048);
      G((.088+.013*k)*s,.25+.043*k,.034,.058,trim,.4,-.069)
     }
    }
    for(let k=0;k<4;k++)G(.032,.151+.067*k,.022,.026,brass,.4,-.09);
    G(0,.59,.065,.18,coal,.21,-.092);
    G(0,.693,.084,.062,coal,.29,-.099);
   G(0,1.239,lady?.88:.64,.052,coat,.6,-.033);
   G(0,1.286,.43,lady?.13:.38,coat,.46);
   G(0,1.28,.46,.035,trim,.69,-.045);
   if(lady)for(let j=0;j<8;j++)G(-.13+j*.043,1.391+.054*sin(j*2),.095,.091,trim,.45,-.065);
   for(let j=0;j<19;j++)G((R()-.5)*.85,.16*R(),.09,.16*R(),mint,.31,-.082)
  }
  // The first car has a rounded five-panel driver cab. Rivets are real geometry.
  for(let car=0;car<5;car++){
   let z=-11.35+car*11.8;
   for(let j=0;j<8;j++){
    let u=z+.72+j*1.45,x=curve(u)-5.15,angle=Math.atan((curve(u+.5)-curve(u-.5)));
    function P(a,b,k,w,h,d,c,g=0,v=1){B(x+a*cos(angle)+k*sin(angle),b,u-a*sin(angle)+k*cos(angle),w,h,d,c,g,0,v,angle)}
    P(0,1.85,0,4.03,4.77,1.61,red,.06,fleck());
    for(let i=0;i<7;i++)P(0,4.23+i*.081,0,4.02-i*.39,.099,1.63,i%3?frame:rust);
    P(2.044,2.57,0,.13,2.02,1.29,frame);
    P(2.119,2.58,0,.058,1.79,1.09,glass,.22);
    traveller(x+2.19*cos(angle),1.69,u-2.19*sin(angle),PI/2+angle,R()>.65,.99+R()*.12);
    for(let s of ss){
      P(2.101,2.19,.64*s,.14,4.29,.091,frame);
      for(let i=0;i<13;i++)P(2.187,.173+i*.327,.64*s,.038,.038,.038,i%4?rust:brass,.15)
    }
    for(let y of [.031,1.53,3.57,4.14])P(2.107,y,0,.163,.098,1.53,frame);
    for(let i=0;i<10;i++)P(2.034,.91+R()*.4,R()-.5,.056,R()*.32,.056,rust);
    P(1.48,-.34,0,.45,.78,1.08,coal)
   }
  }
  for(let i=-2;i<=2;i++){
    let a=i*.293,x=-5.15+sin(a)*3.24,z=-8.49-3.24*cos(a);
    function F(u,y,k,w,h,d,c,g=0,v=1){B(x+u*cos(a)-k*sin(a),y,z+u*sin(a)+k*cos(a),w,h,d,c,g,0,v,-a)}
    F(0,1.97,.036,.989,4.48,.368,red,.081,fleck());
    F(0,2.64,-.175,.927,2.02,.09,frame);F(0,2.64,-.231,.81,1.844,.046,glass,.17);
    traveller(x+.268*sin(a),1.73,z-.268*cos(a),a,i===0||i===-2,1.09);
    for(let y of [.02,1.61,3.66,4.09])F(0,y,-.257,1.02,.114,.149,frame,.09);
    for(let k=0;k<7;k++){
     F(0,4.22+.061*k,.019*k,.963,.063,.31,k%2?frame:rust,.04);
     F(-.317+.089*k,4.09,-.36,.034,.034,.034,brass,.24)
    }
    F(.448,2.06,-.287,.085,4.03,.117,frame);
    for(let k=0;k<17;k++)F(.448,.17+k*.23,-.358,.038,.041,.043,brass,.18);
    for(let j=0;j<4;j++)for(let k=0;k<6;k++)F(.18*j-.27,.16+k*.22,-.161,.183,.23,.054,j===2?0x602016:red,.13,fleck());
    if(abs(i)===1){
      for(let j=0;j<4;j++)ring(x+.39*sin(a),.91,z-.39*cos(a),.335-.059*j,.082,j===0?rust:j===1?brass:mint,a,j>1?1.71:.18);
      F(0,.91,-.43,.244,.244,.058,0xacffed,2);for(let j=0;j<12;j++){let b=T*j/12;F(.359*sin(b),.91+.359*cos(b),-.442,.047,.047,.032,brass,.28)}
    }
  }
  for(let s of ss){
    B(-5.15+s*1.51,-.51,-10.5,.41,.87,1.83,coal);
    B(-5.15+s*.55,.734,-11.93,.067,1.32,.079,brass,.079)
   }
   B(-5.15,.025,-11.99,3.81,.23,.31,frame);
   B(-5.15,-.19,-11.97,3.66,.146,.35,coal);
   for(let j=-26;j<49;j++){
   let u=curve(j);
   B(u-5.1,-.854,j,5.6,.18,.46,0x604334);
   for(let s of ss)B(u-5.1+s*1.32,-.675,j,.14,.19,1.18,0x857a66,.08,0,1,Math.atan(curve(j+.5)-curve(j-.5)));
   B(u+3.49,2.68,j,.54,6.3,1.25,coal);
   for(let k=0;k<16;k++)for(let l=0;l<3;l++){
     let broken=R()<.046,band=k===2||k===3||k===13;
     B(u+3.14+(broken?.06:0),.185+k*.365,j+l/3,.159,.352,.33,broken?rust:band?green:tile,.01,0,fleck())
   }
   for(let k=0;k<4;k++)for(let l=0;l<4;l++)
    B(curve(j+l*.25)-2.58+.125*k,.167,j+l*.25,.124,.058,.243,k===3?green:0xc88f39,.16,0,fleck());
   if(j%3===0){
    for(let k=0;k<12;k++){
      const z=j+k*.076;
      B(curve(z)+3.032,1.71-k*.083,z+.076*sin(2*k),.099,.105,.075,0x27181b)
    }
   }
   for(let i=0;i<7;i++)B(u+2.59+R()*.4,.157,j+R(),R()*.122,.067+R()*.11,.134,brick,0,0,fleck(),R()*2);
   if(j<47){
    for(let i=0;i<8;i++){
     const nerve=t=>[curve(t)-2.6+.12*sin(t*1.57),6.52+.095*sin(t*4.),t];
     const a=nerve(j+i/8),b=nerve(j+(i+1)/8);
     ray(a,b,.135,mint,1.36,7);
     for(let s of ss){
      let q=a.map((v,k)=>v+[s*(.16+R()*.09),.14*R()-.07,0][k]);
      ray(q,[b[0]+s*.2,b[1],b[2]],.037,mint,.86,7);
      if(R()<.135)for(let k=0;k<10;k++){
       let end=[q[0]+s*(R()*.2),q[1]+R()*.21-.08,q[2]+.13];ray(q,end,.033,mint,1.17,7);q=end
      }
     }
    }
   }
  }
  for(let j=-22;j<46;j+=5){
   const u=curve(j),x=u+2.94;
   // Rib voussoirs, nerve sheaths, chipped ceramic, iron braces and lanterns.
   for(let s of ss){
    let p;
    for(let i=0;i<=36;i++){
      const a=i/36*PI/2,q=[u-2.6+s*(5.83*cos(a)),1.43+5.69*sin(a),j+.29*sin(2*a)];
      if(p)ray(p,q,.36+.2*R(),i%4?0xb5ad91:0xe0cbaa,.082);
      p=q;
    }
   }
   ring(u-2.6,6.52,j,.46,.31,ivory);
   B(x,2.65,j,.49,5.33,.48,coal);
   for(let k=0;k<8;k++){
    let a=T*k/8;
    B(x+.27*cos(a),2.67,j+.27*sin(a),.105,5.31,.108,0x2a3634)
   }
   for(let i=0;i<14;i++)B(x-1.38+i*.102,5.39,j-.074,.026,.056,.048,brass,.32);
   for(let i=0;i<9;i++){
    B(x, .57*i,j,.62,.081,.61,i%2?brass:frame);
    for(let s of ss)B(x-.32,.57*i+.015,j+s*.16,.04,.048,.043,brass,.2)
   }
   ray([x,5.42,j],[x-1.68,5.42,j],.112,frame);
   for(let i=0;i<15;i++){
    let a=i*PI/30;
    B(x-1.54+1.38*cos(a),4.34+sin(a),j,.154,.136,.12,brass,.08)
   }
   ring(x-.52,4.95,j,.23,.056,brass);
   B(x-1.48,5.04,j,.084,.75,.084,brass);
   for(let i=0;i<6;i++){
     B(x-1.48,4.09+.092*i,j,.29+.043*i,.099,.29+.043*i,amber,1.71);
     B(x-1.48,4.654+.062*i,j,.63-.099*i,.069,.63-.099*i,frame,.18)
   }
   for(let s of ss)for(let k of ss)ray([x-1.48+.14*s,4.04,j+k*.14],[x-1.48+.267*s,4.67,j+.267*k],.039,brass,.16);
   B(x-1.48,4.021,j,.37,.087,.37,brass)
  }
  ring(2.99,3.07,-9.53,.83,.189,0xc33416,PI/2,.23);
  B(2.85,3.07,-9.53,.138,.41,2.29,0x17305e,.13);
  for(let s of ss)B(2.84,3.07+.227*s,-9.53,.16,.042,2.33,brass,.19);
  for(let j=0;j<13;j++)B(2.988,1.76-j*.081,-9.5+j*.041+.07*sin(j),.15,.116,.065,frame);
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
   if(j>=2&&j<7)ghost(s*(5+R()*2),3+j*.41,z,1.57);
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
  for(let j=0;j<13;j++)for(let s of ss){
    const u=6.48*s,z=j*2.4-14;
    B(u,.26,z,3.09,.92,.33,0x413130);
    B(u,.31,z+.38,3.1,.14,.69,0x734536);
    for(let t of ss){
     B(u+1.49*t,.48,z,.15,1.32,.52,0x603327);
     B(u+1.49*t,1.19,z,.12,.12,.14,amber,.61);
    }
   }
   // Filigree, stained-glass rosettes and candles.
   for(let j=0;j<8;j++)for(let s of ss){
    let z=-8+j*5.7;
    for(let k=0;k<6;k++){
      const a=T*k/6;
      B(11.54*s,8+2.49*sin(a),z+1.53+.93*cos(a),.26,1.33,.47,k%2?0xbb5054:0x7e609e,.48)
    }
    for(let k=0;k<5;k++){
      const x=s*(5.8+R()*.81),y=.36+R()*.77;
      B(x,y/2,z,.095,y,.096,ivory);
      B(x,y+.067,z,.072,.16,.072,amber,1.71)
    }
    for(let v of ss)B(s*10+v*.52,7,z-.68,.32,15,.37,0x6b575f);
   }
   for(let j=0;j<8;j++){
    let a=T*j/8;
    let p=[-1.52+.38*cos(a),14.26,18+.38*sin(a)];
    for(let k=1;k<=30;k++){
     const q=[-1.55+3.2*(1-cos(PI*k/30))*.5+.42*cos(a),14.26+3.9*sin(PI*k/30),18+.43*sin(a)];
     ray(p,q,.37,0xc83a36,.12,1);p=q
    }
   }
  glint(0,11.5,15.52,0xff3627,19)
 }
 for(let j=0;j<480;j++)B(R()*32-16,R()*12-2,R()*53-14,.021,.022,.021,j%3?mint:amber,.79,6);
 for(let s of ss)B(0,7,s*49+9,92,72,2,0x03090f);
 B(0,-3,8,105,.52,112,0x041923);
 return {data,level,fog,obstacles};
}
