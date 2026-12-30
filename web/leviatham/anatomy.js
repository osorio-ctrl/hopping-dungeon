import {section,lipHeight,surface} from './body.js';

// Voxel lobes and tapered ducts. All dimensions are in the resting spine frame.
// Layers 2–5 allow the camera to look through the near half of the rib cage.
export function anatomy(g){
 const {box,beam}=g,{sin,cos,PI,sqrt}=Math;
 const ivory=0xc8e8de,joint=0x789ba6,artery=0xf35568,vein=0x638ee0;
 function lobe(x,y,z,w,h,d,c,e=.21,n=6){
   for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
     const a=i/(n+.5),b=j/(n+.5),f=1-a*a-b*b;
     if(f>0)box(x+w*a,y+h*b,z,w/(n+.5)+.8,h/(n+.5)+.8,2*d*sqrt(f),c,e);
   }
 }
 function duct(points,d,c,e=.23){
   for(let i=1;i<points.length;i++)beam(points[i-1],points[i],d,d,c,e);
 }
 const sides=[-1,1];
 g.layer=2;
 g.group('02 · Cráneo y mandíbulas');
 for(const s of sides){
   duct([[140,-100,0],[830,40,s*320],[2200,294,s*630],[2670,435,s*660],[3180,503,s*280]],167,ivory);
   duct([[2690,315,s*1110],[2900,48,s*1010]],145,ivory);
   box(2900,48,s*1010,212,184,188,joint);
   g.lower=true;
   duct([[142,-226,0],[380,-257,s*640],[850,-334,s*880],[1740,-384,s*1110],[2610,-196,s*1200],[2900,48,s*1010]],124,ivory);
   g.lower=false;
   duct([[2420,320,s*620],[2690,315,s*1110],[3090,104,s*750],[3220,450,0]],140,ivory);
   duct([[2940,221,s*540],[3170,453,s*410],[3430,590,0]],220,ivory);
 }
 g.group('02 · Columna y arcos neurales');
 for(let j=0;j<50;j++){
   const x=3330+200*j,[w,h,c]=section(x),f=Math.min(1,h/844),y=c+h*.55;
   box(x,y,0,161,194*f,237*f,ivory,.34);
   box(x+99,y,0,40,119*f,144*f,joint);
   beam([x,y,0],[x+68*f,y+222*f,0],57*f,77*f,ivory,.32);
   for(const s of sides)beam([x,y,0],[x+21,y-49*f,s*349*f],76*f,69*f,ivory,.28);
 }
 g.group('02 · Caja torácica y esternón');
 for(const s of sides){
   for(let i=0;i<14;i++){
     const path=[];
     for(let j=0;j<=24;j++){
       const f=j/24,x=3410+i*252+f*(85+30*i),[w,h,c]=section(x);
       const t=f*(2.95-.061*i);
       path.push([x,c+h*(.705*cos(t)-.081),s*w*(.13*cos(t)+.785*sin(t))]);
     }
     duct(path,74-1.8*i,ivory,.42);
   }
   duct([[3240,-815,0],[3500,-892,s*234],[3830,-820,0]],114,ivory);
   duct([[9150,-255,s*265],[9380,-290,s*287],[9540,-204,s*211]],48,ivory);
   for(let j=0;j<8;j++)beam([3560,-118,s*994],[3640+j*94,293+93*sin(j*.52),s*867],99,73,ivory,.34);
   g.fin=s;
   duct([[3560,-138,s*997],[3760,-310,s*1430],[3980,-630,s*1810]],133,ivory);
   for(const k of [-1,1])duct([[3980,-630,s*1810],[4150+104*k,-840,s*2170],[4360,-1100,s*2640]],70,ivory);
   for(let j=-1;j<=2;j++){
     const pts=[[4360,-1100,s*2640]];
     for(let i=0;i<9-Math.abs(j);i++){
       const t=.45+i*.065;
       pts.push([3720+2660*t**1.55+j*164*(1-t),-220-1170*sin(2.12*t)+110*sin(t*6),s*(1190+3520*t)]);
     }
     duct(pts,36,ivory);
   }
   g.fin=0;
 }
 g.layer=3;
 g.group('03 · Lengua y barbas');
 // Both oral surfaces close along the same seam as the mantle. The
 // tongue and floor rotate together, the palate and baleen stay above.
 g.lower=true;
 lobe(1630,-474,0,1180,197,655,0xab607f);
 for(let x=36;x<2860;x+=72){
   const y=lipHeight(x),w=surface(x,y);
   const span=h=>1.99*Math.min(surface(x-38,y),surface(x-38,y+h),surface(x+38,y),surface(x+38,y+h));
   g.lower=true;
   box(x,y-34,0,76,68,span(-68),0x673a58);
   g.lower=false;
   box(x,y+34,0,76,68,span(68),0x4c3753);
   if(x>=324)for(const s of sides)box(x,y+13,s*w*.718,78,82,128,0x925b71);
 }
 for(const s of sides)for(let k=0;k<57;k++){
   const x=430+36*k,y=lipHeight(x),z=s*surface(x,y)*.718;
   const h=145+96*sin(k/18);
   box(x,y+14-h*.5,z,23,h,76,0xd9c7a0);
   box(x,y+17-h,z-s*7,15,34,48,ivory);
 }
 g.group('03 · Encéfalo, médula y oído interno');
 for(const s of sides){
   lobe(2850,370,s*139,248,162,140,0xfab0a3);
   lobe(3020,329,s*461,82,59,62,0xb48aa1,.22,3);
 }
 g.group('03 · Ojos, nervios ópticos e hipófisis');
 lobe(2790,209,0,47,44,51,0xfba69c,.23,3);
 for(const s of sides){
   lobe(2580,95,s*1303,104,91,110,0x346e84,.36);
   duct([[2580,95,s*1291],[2510,160,s*752],[2690,286,s*138]],36,0xb0d8d5);
 }
 const cord=[[2860,368,0]];
 for(let x=3290;x<10800;x+=170){
   const [,h,c]=section(x);cord.push([x,c+h*.67,0]);
 }
 duct(cord,45,0xfddbb2);
 g.group('03 · Espiráculos, laringe, tráquea y bronquios');
 for(const s of sides){
   duct([[2430,918,s*110],[2560,525,s*80],[2980,20,0],[3560,145,0],[4140,198,s*403]],104,0x93c4c6);
   for(let i=0;i<4;i++)duct([[4050,198,s*374],[4800,190,s*442],[5160+110*i,57+97*i,s*648]],48,0xb5ddd7);
 }
 g.group('03 · Tiroides y tejido tímico');
 for(const s of sides){
   lobe(3300,2,s*97,92,59,61,0xd48173,.22,4);
   lobe(3760,-198,s*226,169,88,118,0xc98588,.24,4);
 }
 g.layer=5;
 for(const s of sides){
   g.group('05 · Pulmón '+(s>0?'izquierdo':'derecho'));
   lobe(4830,212,s*493,1270,368,408,0xbe7595,.34,10);
   lobe(5550,191,s*476,795,302,344,0xc57b9b,.33);
   for(let j=0;j<7;j++){
     const x=4050+222*j;
     duct([[x,172,s*760],[x+130,96,s*856],[x+241,54,s*839]],20,0x944977);
   }
 }
 g.layer=4;
 g.group('04 · Corazón');
 lobe(4290,-401,72,378,303,336,0xdd203e,.72,10);
 lobe(4470,-565,100,228,228,251,0xf7364c,.79);
 for(const s of sides)lobe(4160,-202,48+s*173,190,162,156,s>0?0xf54c54:0xbd3556,.65);
 for(let j=0;j<3;j++)duct([[4100,-201,346],[4190,-315,414],[4380+j*45,-412,402],[4580,-615+j*60,301]],18,0xff996e,.83);
 g.layer=3;
 g.group('03 · Arco aórtico y circulación pulmonar');
 duct([[4310,-253,65],[4160,10,45],[4230,229,0],[4510,324,0],[4960,345,0],[6160,404,0],[7880,348,0],[9650,242,0],[11300,159,0]],83,artery,.53);
 duct([[4110,-322,201],[3970,-141,152],[3890,159,0],[3260,240,0]],73,vein);
 for(const s of sides){
   duct([[4200,-304,95],[4500,-132,s*187],[4590,102,s*526]],71,vein);
   duct([[4300,-207,0],[4740,-94,s*288],[5100,60,s*579]],44,artery);
 }
 g.group('03 · Diafragma');
 for(let i=-9;i<=9;i++)box(5850+71*i,61*i,0,51,91,1640*sqrt(1-(i/10)**2),0x925370);
 g.group('03 · Hígado');
 for(const s of sides)lobe(6130,-481,s*280,679,282,459,0x913f58,.32,9);
 g.group('03 · Esófago y estómago multicompartimental');
 duct([[2420,-275,0],[3190,-124,0],[4390,-52,-121],[5370,-93,-68],[6260,-72,197]],58,0xe69692);
 lobe(6410,6,250,416,286,421,0xe78a71);
 lobe(6760,-114,391,330,229,328,0xdb766d);
 lobe(6990,-106,312,186,139,189,0xf1aa79);
 g.group('03 · Bazo, páncreas y duodeno');
 lobe(6795,99,606,139,105,140,0x903656);
 lobe(6950,-15,-62,354,88,164,0xeabb7a);
 duct([[7020,-121,380],[7300,-59,375],[7290,-257,335],[7010,-340,337]],122,0xf0af83);
 for(const s of sides){
   g.group('03 · Riñón lobulado, suprarrenal y uréter '+s);
   for(let j=-5;j<=5;j++)for(let k=-2;k<=2;k++){
     if(j*j+4*k*k>30)continue;
     lobe(7430+j*105,261+k*67,s*(385+42*cos(j*2+k)),96,73,151,0x9f485f,.23,2);
   }
   lobe(6880,269,s*375,93,64,79,0xcb9f56,.3,3);
   duct([[7440,193,s*251],[8250,105,s*302],[9020,-110,s*122]],28,0xd6aa83);
 }
 g.group('03 · Asas del intestino delgado');
 const gut=[];
 for(let j=0;j<=480;j++){
   const t=j/480,x=7010+1810*t,a=t*PI*18+.38*sin(t*23);
   gut.push([x+76*sin(a)+33*sin(3*a),-211+102*t+(232+55*cos(38*t))*sin(a*2)+48*sin(29*t), (563-172*t)*cos(a)+38*sin(a*3)]);
 }
 gut.unshift([7010,-340,337]);
 duct(gut,115,0xf5a079,.35);
 g.group('03 · Colon y recto');
 const colon=[gut.at(-1)];
 for(let j=0;j<=90;j++){
   const t=j/90;
   colon.push([8740-1600*t,27+43*cos(t*24)+34*sin(t*11),438+208*t+50*sin(t*19)]);
 }
 colon.push([7020,-120,597],[7070,-381,494],[8170,-420,297],[8920,-321,182],[9650,-362,0]);
 duct(colon,134,0xd97665,.35);
 g.group('03 · Vasos renales y cavas');
 for(const s of sides){
   duct([[7540,278,s*375],[7480,343,0],[6790,348,0]],42,artery);
   duct([[7430,257,s*369],[7490,182,0],[6540,124,-88],[5360,-124,-121],[4270,-286,-119]],57,vein);
 }
 g.group('03 · Vejiga y aparato reproductor');
 lobe(8970,-206,0,230,131,119,0xe6a665);
 lobe(9000,32,0,254,145,210,0xbd6687);
 for(const s of sides){
   lobe(8550,115,s*319,89,65,76,0xd88e98);
   duct([[8540,113,s*319],[8780,142,s*282],[8980,47,0],[9460,-304,0]],71,0xd87997);
   lobe(8980,-364,s*239,290,63,105,0xa8647c);
 }
 g.layer=0;
}
