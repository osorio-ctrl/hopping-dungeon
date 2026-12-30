import {whale} from '../leviatham/body.js';
import {survey,relief} from './survey.js';
import {materials} from './materials.js';
import {streets} from './streets.js';
import {buildings} from './buildings.js';
import {monuments} from './monuments.js';

const {max,min,floor,ceil,hypot,abs,PI}=Math;
export const places=[
 ['Westminster',76,.15,-.028,.325],
 ['King Street',26,1.7,-.095,.09],
 ['Librería',44,-8.1,-1.57,0],
 ['South Bank',148,5.1,.21,.11],
 ['London Eye',191,5,.98,.58],
 ['Parlamento',183,-13.72,.02,.075,null,4.17],
 ['West End',262,1.1,-.19,.17],
 ['St Paul’s',296,2.34,-1.57,.51],
 ['Covent Garden',93,23.61,3.08,.145,null,road(93,23)+.12],
 ['Piso de King Street',47.14,-9.92,2.78,-.026,null,road(45)+.125+3.42],
 ['Ático',47.14,-9.74,2.81,.54,null,road(45)+.125+3*3.42],
 ['Cúpula de St Paul’s',296,-28,-1.57,1.16,null,6.17],
 ['Paso de West End',333.73,4.36,-1.716,-.242],
 ['Banco de South Bank',153.19,6.046,1.24,-.21],
 ['Leviathan',1450,6900,0,-.65,4400],
 ['Vista aérea',17,117,-.73,-.455,88]
];
export const iron=0x26313a,stone=0xe2d3b5,bone=0xf8efda,oak=0x885039,brass=0xc59950,red=0xb92128,ink=0x17262c,moss=0x244842;

export function ground(x,z=0){
 return survey[max(0,min(20,floor((z+10)/20)+10))][max(0,min(34,floor(x/20)+8))];
}
// Carry the high edge of each dorsal terrace across a continuous
// grade. No cut through the original terrain, even at a 4 m riser.
export function road(x,z=0){
 const a=20*floor(x/20),b=a+20;
 const edge=k=>k<=0?ground(.1,z):k>=360?ground(359.9,z):max(ground(k-.1,z),ground(k+.1,z));
 const f=(x-a)/20;
 return edge(a)*(1-f)+edge(b)*f;
}
export function plot(x,s){
 const i=floor(x/10);
 return !(i===9||i===25||i===33||s>0&&i>=11&&i<=24||s<0&&(i>=13&&i<=24||i>=28&&i<=33));
}
export function city(palette=materials(),site=null){
 const {tiles,sign,rnd,clock,poster}=palette;
 const batches=new Map(),cells=new Map(),stats={voxels:0,solids:0,buildings:0};
 function index(a,b){return a*10000+b}
 function block(x,y,z,w,h,d,col,mat=0,solid=true,yaw=0,pitch=0,slope=null){
   if(!(w>0&&h>0&&d>0&&Number.isFinite(x+y+z+col+mat+yaw+pitch)))throw Error('Dimensiones inválidas en '+[x,y,z,w,h,d]);
   stats.voxels++;
   const size=max(w,h,d),range=mat>=8||size>4?410:size>.85?215:size>.29?99:50;
   const ix=floor(x/16),iz=floor(z/16),iy=floor(y/16),id=[ix,iz,iy,range,mat===7].join('/');
   if(!batches.has(id))batches.set(id,{glass:mat===7,data:[],x:ix*16+8,y:iy*16+8,z:iz*16+8,r:14,size:range});
   const b=batches.get(id);b.r=max(b.r,14+hypot(w,h,d)*.5);b.data.push(x,y,z,w,h,d,col,mat,yaw,pitch);
   if(!solid)return;
   stats.solids++;
   const c=Math.cos(yaw),s=Math.sin(yaw),wx=(abs(c)*w+abs(s)*d)/2,wz=(abs(s)*w+abs(c)*d)/2;
   const part={x,z,c,s,w:w/2,d:d/2,lo:y-h*.5,hi:y+h*.5,slope};
   for(let i=floor((x-wx-.3)/3);i<=floor((x+wx+.3)/3);i++)for(let j=floor((z-wz-.3)/3);j<=floor((z+wz+.3)/3);j++){
     const k=index(i,j);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(part);
   }
 }
 function beam(a,b,t,color){
   const [x,y,z]=b.map((v,i)=>v-a[i]);
   block(a[0]+x/2,a[1]+y/2,a[2]+z/2,hypot(x,y,z)+.01,t,t,color,0,false,Math.atan2(z,x),Math.atan2(y,hypot(x,z)));
 }
 function sample(x,z,feet,step=.29,cut=null,radius=.208){
   let height=-Infinity,ceiling=Infinity;
   for(const p of cells.get(index(floor(x/3),floor(z/3)))||[]){
     const u=x-p.x,v=z-p.z;
     const dx=max(0,abs(u*p.c+v*p.s)-p.w),dz=max(0,abs(v*p.c-u*p.s)-p.d);
     if(dx*dx+dz*dz>=radius*radius)continue;
     const surface=p.slope?p.slope.top+max(-p.slope.span,min(p.slope.span,p.slope.across?z-p.slope.z:x-p.slope.x))*p.slope.grade:p.hi;
     if(cut&&cut(x,z,p.lo,surface,feet))continue;
     if(surface<=feet+step)height=max(height,surface);
     else ceiling=min(ceiling,p.lo);
   }
   return {height,ceiling};
 }
 function local(x,y,z,side=1){
   return (a,b,c,w,h,d,col,mat=0,solid=true,yaw=0,pitch=0)=>block(x+a,y+b,z+c*side,w,h,d,col,mat,solid,yaw*side,pitch);
 }
 const addresses=[];
 const api={block,local,sign,beam,clock,poster,rnd,stats,addresses,...site};
 // The preview alone owns the sampled scenery and whale silhouette.
 if(site){
   streets(api);buildings(api);monuments(api);site.expand(api);
   return {tiles,batches,stats,sample,addresses};
 }
 for(let i=-8;i<27;i++)for(let j=-10;j<=10;j++){
   const x=i*20+10,z=j*20,top=ground(x,z)-.05;
   // Individual foundation pits only under the plots. Keep streets,
   // gardens and the original rear slope at their surveyed height.
   const grass=[0x849361,0x9b9e66,0x819664,0x91a56f][floor(rnd()*4)];
   if(x>=0&&x<360&&j===0){
     // A sloping pavement may stand above one end of a level house.
     // Reserve the entire footprint instead of letting turf fill the sill.
     block(x,top-45,0,20,90,12.12,grass,4);
     for(const s of [-1,1])for(const a of [x-5,x+5]){
       const h=plot(a,s)?min(top,road(a)-.1):top;
       block(a,h-45,s*8.03,10,90,3.94,grass,4);
     }
   }else if(x>=0&&x<360&&abs(j)===1){
     const s=Math.sign(j);
     for(const u of [-5,5]){
       const a=x+u,hasHouse=plot(a,s);
       const h=hasHouse?min(top,road(a)-.1):top;
       block(a,h-45,s*12.56,10,90,5.12,grass,4);
       block(a,top-45,s*22.56,10,90,14.88,grass,4);
     }
   }else if(x>0&&x<=110&&abs(j)===2){
     const s=Math.sign(j);
     for(const a of [x-5,x+5]){
       const h=a>110?top:min(top,road(a,s*23)-.05);
       block(a,h-45,s*34.12,10,90,8.24,grass,4);
       block(a,top-45,s*44.12,10,90,11.76,grass,4);
     }
   }else block(x,top-45,z,20,90,20,grass,4);
   if(abs(z)>52&&rnd()<.7)for(let a=0;a<3;a++){
     const t=local(x+rnd()*14-7,top,z+rnd()*14-7);
     t(0,2,0,.55,4,.55,oak,3);
     t(0,5,0,4,3.5,4,0x496840,4,false);t(0,7,0,2.6,1.4,2.6,0x608449,4,false);
   }
 }
 streets(api);buildings(api);monuments(api);
 // The silhouette uses the actual whale model and a lower-resolution
 // sample of the same dorsal terrain, in the same metric coordinate frame.
 const hull=[];
 const g={group(){},beam(){},box(x,y,z,w,h,d,c){
   if([1,10,12].includes(g.layer))hull.push(x-5600,y-1080,z-110,w,h,d,c,0,0,0);
 }};
 whale(g);
 for(let i=0;i<relief.length;i++)for(let j=0;j<relief[i].length;j++){
   const h=relief[i][j];if(!h)continue;
   const x=300+120*j-5600,z=120*i-1990;
   const edge=Math.abs(z)>800||x>3650;
   hull.push(x,h-1240,z,120,320,120,edge?0x647c68:0x83925d,0,0,0);
 }
 batches.set('whale',{data:hull,x:1450,y:-1080,z:-110,size:32000,r:10000,glass:false,hull:true});
 return {tiles,batches,stats,sample};
}
