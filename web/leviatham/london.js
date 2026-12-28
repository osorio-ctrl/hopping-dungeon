import {park,treeModel} from './parks.js';
import {channel,spillway,fountain} from './water.js';
import {random,deck,section} from './body.js';
const {sin,cos,PI,abs,min,max,floor,round}=Math;
const ash=0x526071,black=0x182031,slate=0x24273b,gold=0xcf965c,glass=0xffa14e,light=0x65ebdd;
export const width=x=>section(x)[0]*.592;
export const river=x=>width(x)*(.39+.069*sin(x*.0021));
export const landmarks=[
 ['La corona',1380,-165,1610],['Westminster',2830,-220,1860],['San Umbral',4260,-272,2030],
 ['Puente de las ánimas',5420,river(5420),1100],['Whitechapel',6910,-120,870],
 ['Lago de los ecos',8150,-235,930],['Bosque de luto',9520,-235,990],['Última parroquia',11320,-97,980]
];
export function london(g){
 const {box,beam}=g,r=random(269041);
 const pick=a=>a[floor(r()*a.length)];
 const masonry=[0x514452,0x725355,0x5c606a,0x75464a,0x82605b,0x5b4752,0x454653,0x746960,0x576470];
 const stone=[0x949192,0x7b777f,0x797684,0x8d827e];
 const roofs=[0x292939,0x263e49,0x344658,0x46394b,0x27515c,0x313647];
 const plots=[],signatures=new Set();
 let trees=0,bridges=0,churches=0,bakeries=0;
 const extent=(x,dx)=>Math.max(deck(x-dx/2),deck(x+dx/2),deck(x));
 function ring(x,y,z,rad,h,n,col,top=rad,angle=0){
   for(let i=0;i<n;i++){
     const a=2*PI*i/n+angle,b=2*PI*(i+1)/n+angle;
     beam([x+cos(a)*rad,y+sin(a)*rad,z],[x+cos(b)*rad,y+sin(b)*rad,z],top,h,col,col===glass?1.3:0);
   }
 }
 function spire(x,y,z,w,h,col,steps=9){
   for(let i=0;i<steps;i++){
     const t=i/steps,d=w*(1-t)**1.23;
     box(x,y+(i+.5)*h/steps,z,d,h/steps+1,d,i%4===0?ash:col);
   }
   box(x,y+h,z,3,w*.74,3,gold);
   box(x,y+h+w*.14,z,w*.29,3,4,gold);
 }
 function lancet(x,y,z,w,h,c,depth=3){
   box(x,y+h*.38,z,w,h*.76,depth,c,1.45);
   for(let k=0;k<3;k++)box(x,y+h*(.8+.08*k),z,w*(.78-.24*k),h*.1,depth,c,1.4);
   box(x,y+h*.4,z+depth*.52,w*.12,h*.87,depth*.35,black);
   box(x,y+h*.61,z+depth*.55,w,h*.045,depth*.4,black);
 }
 function clock(x,y,z,w,h,k){
   const col=pick(stone);
   box(x,y+h*.5,z,w,h,w,col);
   for(const a of [-1,1])for(const b of [-1,1]){
     box(x+a*w*.48,y+h*.5,z+b*w*.48,w*.102,h*1.04,w*.102,ash);
     spire(x+a*w*.47,y+h,z+b*w*.47,w*.14,w*.54,black,5);
   }
   for(let i=0;i<6;i++)box(x,y+h*i/6,z,w*1.1,7,w*1.1,slate);
   const cy=y+h-w*.64;
   for(let a=0;a<4;a++){
     const u=sin(a*PI/2),v=cos(a*PI/2);
     const panel=(a,b,d,ww,hh,cc,e=0)=>box(x+a*v+d*u,cy+b,z-a*u+d*v,ww,hh,4,cc,e,Math.atan2(u,v));
     panel(0,0,.514*w,.93*w,.93*w,black);
     for(let i=-7;i<=7;i++)panel(0,i*w*.05,w*.54,Math.sqrt(64-i*i)*.1*w,w*.052,0xffdc92,1.35);
     for(let j=0;j<12;j++)panel(.327*w*sin(j*PI/6),.327*w*cos(j*PI/6),.56*w,4,6,black);
     for(const t of [k*.3,2.05+k])for(let j=0;j<9;j++)panel(j*.033*w*sin(t),j*.033*w*cos(t),.59*w,4,5,black);
     for(let i=-2;i<=2;i++)panel(i*w*.146,-h*.47,.515*w,w*.057,h*.4,slate);
   }
   box(x,y+h,z,w*1.16,14,w*1.16,gold);
   box(x,y+h+w*.32,z,w*.76,w*.66,w*.76,black);
   for(let j=-2;j<=2;j++)lancet(x+j*w*.13,y+h+9,z+w*.39,w*.07,w*.45,glass);
   spire(x,y+h+w*.61,z,w*.95,w*1.56,0x32626a,13);
 }
 // A complete nave and towers, pointed archivolts, tracery and flying buttresses.
 function abbey(x,y,z,a,b,h,grand){
   const wall=pick(stone),roof=pick(roofs),n=grand?7:4;
   const front=z+b*.5,rose=h*.206;
   box(x,y+h*.45,z,a*.68,h*.9,b,wall);
   box(x,y+h*.27,z,a,h*.54,b*.89,ash);
   for(let i=0;i<11;i++)box(x,y+h*(.89+.038*i),z,a*(.76-i*.065),h*.041,b*1.05,roof);
   for(const s of [-1,1]){
     const tx=x+s*a*.4,t=a*.205,rise=h*(1.2+r()*.26);
     box(tx,y+rise/2,front-t*.33,t,rise,t,wall);
     for(let i=0;i<5;i++)box(tx,y+rise*(i+1)/5,front-t*.33,t*1.13,5,t*1.13,slate);
     for(let j=-1;j<=1;j++)lancet(tx+j*t*.24,y+rise*.65,front+t*.19,t*.136,rise*.265,glass);
     for(const l of [-1,1]){
       box(tx+l*t*.44,y+rise*.51,front+t*.19,t*.105,rise*1.04,11,ash);
       spire(tx+l*t*.44,y+rise,front+t*.19,t*.22,t*.94,slate,6);
     }
     spire(tx,y+rise,front-t*.33,t*1.18,h*(.81+r()*.47),roof,13);
     for(let i=0;i<n;i++){
       const p=z-b*.39+i*b*.74/(n-1);
       box(x+a*.488*s,y+h*.32,p,14,h*.65,11,wall);
       beam([x+a*.5*s,y+h*.52,p],[x+a*.31*s,y+h*.81,p],10,11,wall);
       spire(x+a*.488*s,y+h*.64,p,16,h*.22,slate,4);
       box(x+a*.344*s,y+h*.716,p+6,3,h*.235,11,i%2?glass:light,1.2);
       box(x+a*.506*s,y+h*.285,p+11,3,h*.29,8,glass,.85);
     }
   }
   for(let i=-1;i<=1;i++){
     const dx=x+i*a*.182;
     lancet(dx,y,front+4,a*.145,h*.372,black,8);
     for(const s of [-1,1])beam([dx+s*a*.084,y+h*.26,front+11],[dx,y+h*.406,front+11],6,6,0xc4b396);
     box(dx,y+h*.12,front+10,a*.09,h*.235,0.8,0x473137);
   }
   for(let i=0;i<16;i++){
     const t=PI*i/8;
     beam([x,y+h*.67,front+9],[x+rose*cos(t),y+h*.67+rose*sin(t),front+9],4,rose*.14,i%2?light:glass,1.6);
   }
   for(const s of [-1,1]){
     for(let j=0;j<4;j++){
       const dx=x+s*(a*.19+j*a*.028),rise=h*(.93-.062*j);
       box(dx,y+rise*.5,front+2,5,rise,8,ash);
       spire(dx,y+rise,front+2,10,25,slate,4);
     }
   }
   for(let j=-2;j<=2;j++){
     const dx=x+j*a*.095;
     lancet(dx,y+h*.9,front+5,a*.063,h*(.15-.032*abs(j)),j%2?glass:light,4);
   }
   for(const s of [-1,1])for(let j=1;j<4;j++){
     const tx=x+s*(a*.27+j*4);
     box(tx,y+h*.5,front+9,5,h*.96,8,ash);
   }
   for(const [size,color] of [[1.14,black],[.94,gold],[.56,glass],[.25,light]])ring(x,y+h*.67,front+11,rose*size,rose*.106,20,color,5);
   spire(x,y+h*1.23,z-b*.24,a*.24,h*(grand?1.2:.65),roof,11);
   box(x,y+h*1.24,front+8,4,h*.3,4,gold);
   box(x,y+h*1.29,front+8,h*.12,4,4,gold);
   churches++;
 }
 function tree(x,y,z,d,id=40+floor(r()*5)){
   trees++;treeModel(g,x,y,z,d,id);
 }
 function lamp(x,y,z,signal){
   g.detail=1;
   box(x,y+8,z,1.4,17,1.4,black);
   if(signal){
     box(x,y+16,z,4,10,3,black);
     for(let i=0;i<3;i++)box(x,y+19-i*3,z+1.7,2,2,.7,[0xf04d46,0xf1b447,0x59f2ab][i],i===0?2:.3);
   }else{
     box(x,y+16,z,3,5,3,glass,2);box(x,y+19,z,5,1.5,5,black);
   }
   g.detail=0;
 }
 function house(x,z,w,d,kind){
   const y=extent(x,w),floors=2+floor(r()*6),h=14*floors+6+r()*12;
   const wall=pick(masonry),roof=pick(roofs),bake=kind==='Panadería',end=pick([0,1,2,3]),pitch=h*.16+r()*19;
   const key=[w,d,h,pitch,floors,end].join('/');
   if(signatures.has(key))throw Error('Duplicate building');
   signatures.add(key);
   const index=plots.length;
   plots.push({x,y,z,w,d,h,kind});
   g.group(kind+' '+(index+1),x);
   box(x,y-18,z,w+6,42,d+6,ash);
   box(x,y+h*.5,z,w,h,d,wall);
   box(x,y+h,z,w+6,6,d+6,black);
   for(let j=0;j<5;j++){
     const taper=(end===2?.11:.177)*j;
     box(x,y+h+5+pitch*j/5,z,w*(end===0?1:1-taper)+4,pitch/5+2,d*(end===1?1:1-taper)+4,roof);
   }
   g.detail=1;
   // Steps, chimney pots, string courses and bespoke corner pilasters.
   for(const side of [-1,1]){
     box(x+side*(w*.5-2),y+h*.5,z,4,h,d+4,ash);
     box(x+side*w*.24,y+h+pitch*.76,z+side*d*.24,6,pitch+11,6,black);
     box(x+side*w*.24,y+h+pitch*1.26+5,z+side*d*.24,9,4,9,ash);
   }
   g.detail=0;
   const cx=x+(r()-.5)*w*.66;
   box(cx,y+h+pitch*.72,z-d*.21,10,pitch+20,9,wall);
   if(end===3){
     const off=x+w*.36;
     box(off,y+h*.55,z+d*.36,w*.38,h*1.13,d*.4,ash);
     spire(off,y+h*1.12,z+d*.36,w*.46,pitch*1.9,roof,6);
   }
   const bays=Math.max(2,floor(w/17)),door=floor(r()*bays);
   for(const s of [-1,1]){
     const f=z+d*.5*s;
     for(let i=0;i<bays;i++){
       const a=x-w*.5+w*(i+.5)/bays;
       for(let j=0;j<floors;j++){
         const glow=r()<.44,col=glow?(r()<.12?light:glass):0x181e30;
         g.detail=glow&&s>0&&j%2===0?0:1;
         const ent=j===0&&i===door;
         box(a,y+10+j*14,f+s*.6,ent?11:7,ent?15:9,2,ent?black:col,glow&&!ent?1.47:0);
         g.detail=2;
         box(a,y+5+j*14,f+1.9*s,10,1.5,3,ash);
         if(!ent)box(a,y+10+j*14,f+1.8*s,1,9,1,black);
       }
     }
     g.detail=1;
     for(let j=1;j<floors;j+=2)box(x,y+j*14+3,f+s,1+w,2,3,ash);
     for(const sign of [-1,1])for(let j=1;j<floors;j++){
       box(x+sign*w*.5,y+j*14+7,z,2,9,7,r()<.3?glass:black,.43);
     }
     const entry=x-w*.5+w*(door+.5)/bays;
     box(entry,y+3,f+s*4,15,5,9,0x938072);
     box(entry,y+2,f+s*8,18,3,8,ash);
     box(entry,y+18,f+s*2,15,2,7,slate);
     if(bake){
       for(let j=0;j<11;j++)box(x-w/2+(j+.5)*w/11,y+19,f+s*6,w/11+.2,4,14,j%2?0x9c3644:0xffdb91);
       box(x,y+26,f+2*s,w*.73,9,4,0x391c28);
       for(let j=-2;j<=2;j++)box(x+j*4,y+26+(2-abs(j)),f+5*s,4,3,2,glass,1);
       box(x,y+10,f+s*2,w*.67,8,4,glass,1.25);
     }
   }
   g.detail=0;if(bake)bakeries++;
 }
 // London strata and embankments. Continuous, overlapping slabs bend
 // with the spine. Each structure is pinned to one rigid local frame.
 channel(g,river,width);
 for(let i=0;i<248;i++){
   const x=475+48*i,y=deck(x),w=width(x),q=river(x),a=min(w*.192,122);
   g.group('Estrato '+i);
   // Lower the bed so that slab edges cannot break the water surface.
   box(x,y-71,0,55,82,w*2,0x353546);
   for(const s of [-1,1]){
     const edge=q+s*(a*.5+3),outer=s*w;
     box(x,y-20,(edge+outer)/2,55,32,abs(outer-edge),0x353546);
   }
   g.detail=1;
   // Coursed pavements, rain grooves and cobbled cross streets.
   for(let row=-5;row<=5;row++){
     const z=row*138-35;
     if(abs(z)+15>w||abs(z-q)<a*.5+15)continue;
     box(x,y-2,z,53,5,22,0x514e59);
   }
   for(let j=0;j<4;j++)box(x-18+12*j,y-1.3,0,11.3,4,46,pick([0x504f5c,0x555260,0x515461]));
   g.detail=0;
   box(x,y-3,0,54,7,63,0x696477);
   box(x,y+1,-28,54,3,5,0xaea28c);
   box(x,y+1,28,54,3,5,0xaea28c);
   box(x,y+1,0,22,1,1.3,0xd9b886);

   for(const s of [-1,1]){
     const outlet=s>0&&[5300,5540].some(u=>abs(x-u)<41);
     if(!outlet)box(x,y,q+s*a*.5,56,13,8,ash);
     for(let k=0;k<3;k++)box(x+12*k,y-36,s*(w+r()*31),32,40+r()*62,61,pick(stone));
   }
   g.detail=1;
   r();r(); // Preserve the street seed after replacing block highlights.
   g.detail=0;
   if(i%2===1)lamp(x,y,24,i%10===1);
   if(i%2===0)lamp(x,y,-24,i%10===0);
   if(i%3===1&&w>350){
     for(const a of [-1,1])tree(x,y-4,a*(w-35),41+r()*45);
   }
 }
 for(let i=0;i<24;i++){
   const x=620+i*480,q=river(x),y=deck(x),w=width(x),a=min(w*.192,122),grand=i===10;
   g.group('Viaducto '+(i+1),x);
   box(x,y+2,-w*.46,52,7,w*.90,0x686678);
   box(x,y+2,(w+q+a*.5)/2,45,7,w-q-a*.5,ash);
   box(x,y+7,q/2,46,10,q+4,ash);
   const bw=grand?87:47;
   box(x,y+10,q,bw,12,a+54,0x7c7380);
   for(const s of [-1,1]){
     box(x+bw*.48*s,y+21,q,4,12,a+55,black);
     for(let j=0;j<13;j++)box(x+bw*.49*s,y+15,q+(j-6)*(a+52)/12,4,14,5,gold);
     lamp(x+s*22,y+3,21,true);
   }
   if(grand||i===5||i===14){
     const high=grand?212:128+i;
     for(const s of [-1,1]){
       const p=q+s*(a*.5+36);
       for(const k of [-1,1]){
         const tx=x+k*bw*.48;
         box(tx,y+high*.5,p,32,high,53,0x8e8487);
         spire(tx,y+high,p,43,high*.47,0x284c5a);
         for(const side of [-1,1]){
           for(const corner of [-1,1]){
             box(tx+side*16,y+high*.5,p+corner*26,5,high,5,ash);
             spire(tx+side*16,y+high,p+corner*26,9,32,slate,5);
           }
           for(let j=0;j<4;j++)for(const off of [-11,0,11])
             box(tx+side*16,y+43+j*33,p+off,3,18,5,off===0?glass:black,off===0?1:0);
         }
         for(let j=1;j<6;j++)box(tx,y+high*j/5,p,38,6,59,slate);
         for(let j=0;j<4;j++)box(tx,y+43+j*33,p+27,10,16,3,glass,1.4);
         beam([tx,y+high*.8,p],[tx,y+32,p+s*135],7,7,0x6fb0ae);
         beam([tx,y+high*.8,p],[tx,y+50,q],6,6,0x6fb0ae);
       }
       // Stone arch and pierced crown between each pair of gatehouses.
       for(const l of [-1,1]){
         const a=x+l*(bw*.48-12);
         beam([a,y+high*.40,p],[x,y+high*.565,p],38,10,0x9a9189);
         for(let j=0;j<4;j++){
           const t=(j+.5)/4,k=high*(.19-.16*t);
           box(x+l*(1-t)*(bw*.48-12),y+high*.59-k/2,p,(bw*.48-12)*.25,k,30,ash);
         }
       }
       box(x,y+high*.72,p,bw,high*.31,48,ash);
       box(x,y+high*.85,p,bw,9,57,gold);
     }
     for(const l of [-1,1]){
       const sx=x+l*17;
       for(let j=0;j<9;j++){
         const z0=q+(j/9-.5)*(a+33),z1=z0+(a+33)/9;
         beam([sx,y+high*.70,z0],[sx,y+high*.81,z1],3,3,gold);
         beam([sx,y+high*.81,z0],[sx,y+high*.70,z1],3,3,gold);
       }
     }
     box(x,y+high*.75,q,32,19,a+46,0x365666);
     box(x,y+high*.83,q,35,6,a+46,gold);
   }
   bridges++;
 }
 // Civic monuments and gardens occupy reserved blocks, not repeated lots.
 for(const [i,[title,x,z]] of landmarks.entries()){
   const y=deck(x);
   g.group(title,x);
   if(i===3)continue;
   const a=[235,326,347,0,248,330,330,155][i],d=min(-2*z-54,a*1.32);
   if(i!==5&&i!==6)box(x,y-30,z,a+58,72,d+13,ash);
   if(i===1){
     clock(x-64,y,z+24,111,483,2);
     for(let j=-1;j<=1;j++)spire(x+73,y+177,z+j*95,66,140+r()*110,slate);
     box(x+73,y+93,z,116,180,312,0x826759);
     for(let j=-2;j<=2;j++)lancet(x+73+j*19,y+47,z+159,12,95,glass);
   }else if(i===0||i===2||i===7){
     abbey(x,y+5,z,a,d, i===2?344:i===0?206:142,i===2);
   }else if(i===4){
     box(x,y+12,z,220,13,154,0x71687a);
     fountain(g,x,y,z);
     spire(x,y+32,z,36,108,0xa5886b);
     for(let k=0;k<12;k++)lamp(x-110+k*20,y+17,z-61,false);
     for(let j=-5;j<=5;j++)for(let k=-3;k<=3;k++)box(x+j*19,y+19,z+k*20,18,2,19,(j+k)%2?0x675a63:0x786f71);
     for(let j=-2;j<=2;j++)for(const s of [-1,1]){
       const u=x+j*81,v=z-217+s*36;
       box(u,deck(u),v,62,16,54,ash);tree(u,deck(u)+7,v,66+((j+2)*23)%57);
       lamp(u+35,deck(u)+2,v,false);
     }
     for(const s of [-1,1])for(let j=-2;j<=2;j++){
       box(x+s*83,y+27,z+j*26,9,5,20,0x7b4739);
       box(x+s*88,y+31,z+j*26,3,13,20,0x402c30);
     }
   }else{
     park(g,x,y,z,177,i,tree);
     // The original layout consumed four seed draws per tree. Keep all
     // London building footprints identical when the woodland changes.
     for(let k=0;k<(i===5?43:126)*4;k++)r();
   }
 }
 for(let col=0;col<96;col++){
   const x=680+col*120;
   if(col%4===0)continue;
   const w=width(x)-39,channel=river(x),margin=min(61,w*.105)+13;
   const rows=[-104,-242,-380,-518,-656,-794,104,242,380,518,656,794];
   for(const z of rows){
     if(abs(z)+50>w||abs(z-channel)<margin+49)continue;
     if(landmarks.some(([n,l,t])=>abs(x-l)<268&&abs(z-t)<274))continue;
     if(z>0&&abs(x-5420)<190)continue;
     if(r()<.16){
       g.group('Jardín '+col+' '+z,x);
       park(g,x,deck(x),z,48,0,tree);
       for(let j=0;j<28;j++)r();
     }else if(r()<.051){
       g.group('Capilla '+churches,x);
       abbey(x,deck(x),z,91,92,79+r()*67,false);
     }else{
       const wide=r()<.27;
       const dx=wide?0:26;
       for(const a of wide?[0]:[-dx,dx])house(x+a,z+(r()-.5)*15,(wide?78:37)+r()*11,60+25*r(),
         r()<.074?'Panadería':wide?'Edificio':'Casa');
     }
   }
 }
 for(const x of [5300,5540])spillway(g,x,river(x),width(x)+119);
 return {plots,trees,bridges,churches,bakeries};
}
