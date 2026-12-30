import {anatomy} from './anatomy.js';
// Metres from the rostrum, half-width, half-depth and centre height.
const stations=[
 [0,130,100,-115],[120,552,350,-85],[350,855,565,-50],[700,1070,760,-32],
 [1250,1250,900,-15],[1850,1375,1015,-8],[2700,1470,1090,0],[3900,1510,1150,0],
 [4900,1480,1140,0],[6400,1310,1020,12],[8000,1030,850,27],[9400,775,640,57],
 [10800,520,428,84],[11850,348,320,116],[12550,250,228,130],[13250,230,148,130],
 [13600,30,40,130]
];
export function section(x){
 let i=1;
 while(i<stations.length-1&&stations[i][0]<x)i++;
 const a=stations[i-1],b=stations[i],f=Math.max(0,Math.min(1,(x-a[0])/(b[0]-a[0])));
 return a.slice(1).map((n,j)=>n+(b[j+1]-n)*f);
}
export function surface(x,y){
 const [w,h,c]=section(x);
 return w*Math.sqrt(Math.max(0,1-((y-c)/h)**2));
}
export const deck=x=>{const [,h,c]=section(x);return c+h*.895};
export function random(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
const {abs,sin,cos,PI,round,sqrt}=Math;
const lip=x=>-.06-.20*sin(Math.min(PI,x/920))+.12*Math.max(0,(x-2340)/650);
export function lipHeight(x){
 const [,h,c]=section(x);
 return c+h*lip(x);
}
// The town normally covers the cut in the dorsal skin. Complete the
// missing rows separately to keep the whale's seeded details unchanged.
export function back(g){
 g.group('01 · Lomo');g.layer=1;
 for(let x=36;x<12380;x+=72){
   if(x<=450)continue;
   const [,h,c]=section(x),n=Math.ceil(h/54),step=h/n;
   for(let i=1;i<=n;i++){
     const y=c+i*step;
     if(y<=deck(x))continue;
     const z=Math.max(24,round(surface(x,y)/24)*24);
     const inner=Math.max(0,Math.min(z-52,surface(x,y+step)-12,surface(x-72,y),surface(x+72,y)));
     for(const sign of [-1,1])g.box(x,y,sign*(z+inner)*.5,74,step+2,z-inner+5,0x315568);
   }
 }
 g.layer=0;
}
export function whale(g){
 const {box,beam}=g,r=random(3701);
 const bone=[0xabbfbb,0xd6e1cd,0x859eab,0xdaf2df,0xb3d0c9],ink=0x101a32;
 const pick=a=>a[Math.floor(r()*a.length)];
 const skin=[0x26495f,0x234053,0x315568,0x345b6c,0x1e3a50];
 anatomy(g);
 g.group('01 · Manto translúcido');
 g.layer=1;
 // Interlocking hollow courses. Each course reaches the inner edge
 // of its neighbours, including the steep drop at the throat.
 for(let x=36;x<13590;x+=72){
   const [w,h,c]=section(x),n=Math.ceil(h/54),step=h/n;
   for(let i=-n;i<=n;i++){
     const y=c+i*step,v=i/n,z=Math.max(24,round(surface(x,y)/24)*24);
     if(x>450&&x<12380&&y>deck(x))continue;
     const inner=Math.max(0,Math.min(z-52,surface(x,c+(abs(i)+1)*step)-12,
        surface(x-72,y),surface(x+72,y)));
     let col=v<-.42?pick([0x81aabd,0x84adbc,0xa9cdda]):v>.49?pick(skin):pick([0x3c7495,0x437997,0x41728b,0x34617c]);
     if(x<2970&&abs(v-lip(x))<.045)col=ink;
     g.lower=x<3180&&v<lip(x);
     for(const s of [-1,1]){
       box(x,y,s*(z+inner)*.5,74,step+2,z-inner+5,col);
       if(r()<.085&&v>.04)box(x,y,s*(z+7),25+r()*36,15+r()*30,23,0x95d7e1,.32);
     }
   }
 }
 // Parallel rorqual grooves radiate out from under the chin.
 for(let j=-14;j<=14;j++){
   let prev;
   for(let i=0;i<=86;i++){
     const t=i/86,x=107+t*(6210-abs(j)*123),[w,h,c]=section(x);
     const a=j*.082*(1-.32*t),p=[x,c-(h+17)*cos(a),(w+17)*sin(a)];
     g.lower=x<3250;
     if(prev)beam(prev,p,18+22*sin(t*PI),29,j%3===0?0xb8eeee:0xb0ccd7,.33);
     prev=p;
   }
 }
 g.lower=false;
 for(let i=0;i<15;i++){
   const x=9890+36*i,h=36+i*13;
   box(x,deck(x)-12+h/2,-section(x)[0]*.49,52,h,72,0x315e77);
 }
 // Rostral tubercles and emergent islands of barnacles.
 for(const s of [-1,1]){
   for(let j=0;j<3;j++)for(let k=0;k<13;k++){
     const x=135+k*145+r()*66,[w,h,c]=section(x),a=.14+j*.274+.08*r(),d=47+r()*47;
     box(x,c+h*sin(a),s*w*cos(a),d*1.13,d,d,pick([0x779bb0,0x568199,0x93acbb]));
   }
   g.layer=10;
   g.group('01 · Órbita '+s,2600);
   // The rim stays fixed. The iris, pupil and catchlight travel together.
   for(let j=0;j<6;j++){
     if(j===2){g.layer=12;g.group('01 · Iris '+s,2600)}
     const x=2600+(j===5?-15:0),y=95+(j===5?21:0);
     const d=[466,378,192,138,57,27][j],h=[266,216,129,108,72,29][j];
     for(let k=-4;k<=4;k++){
       const px=x+k*d/9,py=y+k*d*.009;
       box(px,py,s*(surface(px,py)+22+j*17),d/9+2,h*sqrt(1-(k/4.44)**2),97,
        [0x496277,0x101927,0x105064,0x48efed,0x051828,0xeaffff][j],[0,0,.4,1.65,0,2.4][j]);
     }
   }
   g.layer=1;g.group('01 · Aletas '+s);
   // Long swept pectorals with rays and a scalloped external edge.
   for(let j=0;j<68;j++){
     const t=j/67,x=3720+2660*t**1.55,y=-220-1170*sin(2.12*t)+110*sin(t*6),z=s*(1190+t*3520);
     const chord=134+1070*(1-t)**.66+120*sin(t*PI);
     for(let k=0;k<9;k++){
       const u=(k-4)/9,h=48+(1-t)*245*(1-3.6*u*u);
       g.fin=s;
       box(x+u*chord,y+110*u,z,chord/9+48,h,104,k===0||j>64?pick(bone):k===8?0x55c1c9:pick(skin),k===8?.65:0);
       if(k===0&&j%5===0)box(x+u*chord-87*(1-t),y+110*u,z,117,128,106,pick(bone));
       if(j%11!==1)box(x+u*chord,y+110*u-h*.46,z,chord/9+39,47,72,pick(bone));
       g.fin=0;
     }
   }
   // Wide, notched horizontal flukes. The thin peduncle pitches first.
   for(let j=0;j<40;j++){
     const t=j/39,z=s*(24+t*2100),x=12860+1445*t**1.45;
     const chord=126+(1-t)**.67*(1100+650*sin(t*PI));
     for(let k=0;k<10;k++){
       const u=k/9,px=x+chord*(u-.48);
       box(px,135+260*t*t-85*sin(t*PI)+66*sin(u*PI),z,chord/9+49,55+220*(1-t)*sin(.2+2.77*u),79,
         k===0||t>.95?pick(bone):k===9?0x7cffff:pick(skin),k===9?.8:0);
     }
   }
   g.layer=1;
   g.group('01 · Epibiontes '+s);
   for(let j=0;j<96;j++){
     const x=675+r()*11200,[w,h,c]=section(x),y=c+h*(.52+.25*r()),z=surface(x,y);
     const d=(24+r()*72)*Math.min(1,w/500);
     for(let k=0;k<5;k++){
       const xx=x+r()*130,yy=y+r()*57,zz=s*(z+9);
       box(xx,yy,zz,d,d*1.25,d,pick(bone));
       box(xx,yy,s*(z+d*.52),d*.55,d*.55,d*.25,ink);
     }
   }
 }
 g.layer=0;
}
