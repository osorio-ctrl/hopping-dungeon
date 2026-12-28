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
export function whale(g){
 const {box,beam}=g,r=random(3701);
 const bone=[0xabbfbb,0xd6e1cd,0x859eab,0xdaf2df,0xb3d0c9],ink=0x101a32;
 const pick=a=>a[Math.floor(r()*a.length)];
 const skin=[0x26495f,0x234053,0x315568,0x345b6c,0x1e3a50];
 g.group('01 · Leviatham');
 // A single cross-body voxel course per layer keeps the interior solid.
 for(let x=36;x<13590;x+=72){
   const [w,h,c]=section(x);
   for(let i=-Math.floor(h/66);i<=Math.floor(h/66);i++){
     const y=c+i*66,v=i*66/h,z=round(surface(x,y)/39)*39;
     if(x>450&&x<12380&&y+34>deck(x)-6)continue;
     const front=x<2450+480*v+180*sin(6*v);
     const lip=-.18-.15*sin(Math.min(PI,x/1060))+.17*Math.max(0,(x-2100)/800);
     let col=front?pick(bone):pick(skin);
     if(v<-.48)col=pick([0x65909a,0x507686,0x517582,0x789c9e]);
     if(v>.55)col=pick([0x172e43,0x294958,0x183543]);
     if(x<3000&&abs(v-lip)<.095)col=ink;
     if(z<30)continue;
     box(x,y,0,74,68,z*2+16,col);
     for(const s of [-1,1]){
       if(x<2740&&abs(v-lip)<.061&&i%2===0)
         box(x,y,s*(z+11),73,21,20,0x70eeeb,1.1);
       if(x>2850&&r()<.18)
         box(x,y,s*(z+10),24+r()*44,12+r()*28,28,r()<.13?0x70fffc:0x598393,r()<.22?.8:0);
     }
   }
 }
 for(const s of [-1,1]){
   // Bony brow and sockets. Cyan core, deep pupil and orbit.
   for(let j=0;j<5;j++){
     const x=2140+j*23,y=95+(j===4?24:0);
     const d=[760,610,410,232,84][j],h=[420,322,210,160,96][j];
     for(let k=-4;k<=4;k++){
       const px=x+k*d/9;
       box(px,y+4*k,s*(surface(px,y)+22+j*30),d/9+2,h*sqrt(1-(k/4.44)**2),97,
        [0x496277,0x101927,0x105064,0x48efed,0xeaffff][j],[0,0,.4,1.65,2.4][j]);
     }
   }
   for(let i=0;i<12;i++){
     const x=1610+i*94,y=290+95*sin(i*.35);
     box(x,y,s*(surface(x,y)+58),122,97,142,pick(bone));
   }
   for(let k=0;k<5;k++)for(let i=0;i<43;i++){
     const x=450+i*78,[,h,c]=section(x),y=c-h*(.52+k*.095+.15*sin(i*.074));
     box(x,y,s*surface(x,y),90,46,58,k%2?0x587285:0xabcac4);
   }
   // Projecting ribs, etched ivory and exposed spectral tissue.
   for(let rib=0;rib<19;rib++){
     const base=2880+rib*375;
     let last;
     for(let j=0;j<=20;j++){
       const f=j/20,x=base+355*sin(f*PI)-80*f,[w,h,c]=section(x);
       const angle=1.05-f*(2.4-.28*sin(rib*2));
       const p=[x,c+h*sin(angle),s*(w*cos(angle)+38)];
       if(last){
         const d=(rib<12?109:82)*(1-.50*f);
         beam(last,p,d,d*1.34,pick(bone));
         beam(last.map((a,i)=>i?a:a-82),p.map((a,i)=>i?a:a-82),18,28,0x68d5df,.55);
       }
       last=p;
     }
   }
   // Long swept pectorals with rays and a scalloped external edge.
   for(let j=0;j<48;j++){
     const t=j/47,x=3500+2500*t**1.45,y=-250-1150*sin(1.95*t)+95*sin(t*6),z=s*(1190+t*2520);
     const chord=185+1440*(1-t)**.64;
     for(let k=0;k<9;k++){
       const u=(k-4)/9,h=48+(1-t)*245*(1-3.6*u*u);
       g.fin=s;
       box(x+u*chord,y+110*u,z,chord/9+48,h,104,k===0||j>45?pick(bone):k===8?0x55c1c9:pick(skin),k===8?.65:0);
       if(k===2&&j%4===0)box(x+u*chord,y+h*.56,z,88,53,90,pick(bone));
       if(j%7<2)box(x+u*chord,y-h*.46,z,chord/9+30,48,63,pick(bone));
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
   // Calcified vertebrae, crystals and colonies on the outer skin.
   for(let j=0;j<46;j++){
     const x=3100+j*211,[w,h,c]=section(x),q=Math.min(1,w/750);
     box(x,c-h,0,133*q,115*q,390*q,pick(bone));
     box(x,c-h-82*q,0,70*q,113*q,130*q,0x72e1de,.42);
     if(x>9700)box(x,c+.48*h,s*w*.88,106*q,121*q,98*q,pick(bone));
   }
   for(let j=0;j<96;j++){
     const x=675+r()*11200,[w,h,c]=section(x),y=c+h*(.52+.25*r()),z=surface(x,y);
     const d=(24+r()*72)*Math.min(1,w/500);
     for(let k=0;k<5;k++){
       const xx=x+r()*130,yy=y+r()*57,zz=s*(z+9);
       box(xx,yy,zz,d,d*1.25,d,pick(bone));
       box(xx,yy,s*(z+d*.52),d*.55,d*.55,d*.25,ink);
     }
   }
   // Baleen, jaw line and translucent-looking tendrils.
   for(let k=0;k<30;k++){
     const x=240+69*k,[,h,c]=section(x),y=c-h*(.18+.15*sin(Math.min(PI,x/1060)));
     box(x,y-35,s*(surface(x,y)+33),24,86,30,0xaadcd8,.2);
   }
   for(let k=0;k<5;k++){
     let last;
     for(let j=0;j<=48;j++){
       const t=j/48,x=810+290*k+t*(2130+150*k),y=-520-420*k*.29-1120*sin(t*2.57)+100*sin(t*7+k),z=s*(730+110*k+635*t);
       if(last)beam(last,[x,y,z],24-14*t,23-14*t,k%2?0x71eee7:0xb3ebf1,.7);
       last=[x,y,z];
     }
   }
 }

 // Pale pilot fish circling the bones. The shader phases each shoal independently.
 g.group('Ánimas');
 for(let j=0;j<36;j++){
   const x=1350+10900*r(),s=j%2?1:-1,y=-(460+1190*r()),z=s*(section(x)[0]+380+r()*1330);
   const a=15+29*r();
   g.fin=j+2;
   box(x,y,z,3.4*a,1.5*a,1.2*a,0x92f3ec,.73);
   box(x+a*2,y,z,1.2*a,a,a,0x528da1,.45);
   for(const e of [-1,1]){
     box(x+a*3,y+a*.5*e,z,a,a,a*.5,0xa3e2de,.77);
     box(x,y-.54*a,z+a*e,1.3*a,.4*a,a,0x55a9b0,.68);
   }
   g.fin=0;
 }
}
