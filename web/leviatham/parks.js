import {grid} from './landscape.js';
import {deck} from './body.js';
import {guidedGrid,noise} from '../terrain/procedural-terrain.js';
import {plantBuffer} from '../grass/plants.js';
import {createGrassNoise} from '../grass/noise.js';
import {candidates} from '../flora/habitat.js';
import {habitat,suitable} from '../fauna/ecology.js';
import {species} from '../fauna/species.js';
import {seed} from '../world.js';
import {specimens} from './specimens.js';

const {abs,round,max,min,cos,sin,hypot,sqrt}=Math;
const grass=createGrassNoise(),cells={};
export function place(g,key,x,y,z,size,heading){
 const [n,base]=specimens[key],scale=size/n;
 const data=cells[key]??=Uint8Array.from(atob(base),c=>c.charCodeAt(0));
 const a=cos(heading),b=sin(heading);
 for(let j=0;j<data.length;j+=6){
   const u=(data[j]-128)*scale,v=(data[j+2]-128)*scale;
   const color=(data[j+3]<<16)+(data[j+4]<<8)+data[j+5];
   g.box(x+u*a+v*b,y+(data[j+1]-127.54)*scale,z+v*a-u*b,scale*1.04,scale*1.04,scale*1.04,color,0,heading);
 }
}
export function treeModel(g,x,y,z,d,id){
 g.land.plant(id,x,y-.4,z,d,seed(round(x),round(z))*6.28,g.pin<0?x:g.pin);
}

// Synthetic local DEM in metres, sampled in a tangent chart for a temperate
// climate. The halo, erosion, grass and woodland samplers are shared with Earth.
export function park(g,x,y,z,radius,type,tree){
 const lake=type===5,mountain=type===6,big=lake||mountain;
 const side=big?97:17,n=(side-1)/2,step=radius/n;
 const lon=-.13+x/69000,lat=51.5+z/111195;
 const env={biome:mountain?5:4,realm:'P',cover:mountain?1:4,green:.91};
 const band=(u,v)=>hypot(u,v*1.08);
 function dem(i,j){
   const u=i/n,v=j/n;
   const f=noise(x+i*step,13,z+j*step,radius*.56,511);
   let peak=0;
   if(mountain){
     // Warp the watershed, then run smaller spurs down both sides.
     const field=(scale,id)=>noise(x+i*step,8,z+j*step,scale,id)-.5;
     const a=u+.19*field(43,12)+.068*field(17,26);
     const b=v+.18+.103*sin(6*a)+.051*cos(12*a)+.156*field(42,64)+.052*field(12,39);
     const crest=.44+.4*Math.exp(-(((a+.27)/.24)**2))+.31*Math.exp(-(((a-.32)/.16)**2))
       +.23*field(34,32)+.11*field(14,48);
     const spurs=.16*abs(sin(13*a+b*3))+.10*abs(sin(22*a-b*5));
     const relief=crest-abs(b)*(1.1+spurs*2.8)-.29*a*a;
     peak=max(0,relief+.22*field(29,87)+.11*field(14,23)+.065*field(7,91));
   }
   return 240+max(0,1-band(u,v)**3)*radius*(.18*f+peak);
 }
 const samples=m=>Float32Array.from({length:(m*2+1)**2},(_,k)=>dem(k%(m*2+1)-m,Math.floor(k/(m*2+1))-m));
 const dx=radius/69000,dy=radius/111195;
 const heights=guidedGrid({side,values:samples(n),halo:samples(n+1),bounds:[lon-dx,lat-dy,lon+dx,lat+dy]},{strength:big?.3:.1});
 const water=y+16;
 const clamp=t=>max(0,min(1,t));
 const shade=new Float32Array(side*side);
 const shore=(u,v)=>band(u,v)-.54-.07*sin(u*8+v*2)-.047*cos(v*11-u*5);
 // A continuous bed dips below one water surface. Blend the edge of each
 // plot back into the pavement, including where the back slopes down.
 for(let j=0;j<side;j++)for(let i=0;i<side;i++){
   const u=i/n-1,v=j/n-1,k=j*side+i,r=band(u,v);
   const rim=.062*(noise(x+u*radius,5,z+v*radius,28,105)-.5);
   const t=clamp((1.01-r+rim)*3.95),mask=t*t*(3-2*t);
   const street=deck(x+u*radius)-y,edge=street-14;
   let h=street+(big?7:5)+max(0,heights[k]-240);
   if(lake){
     const bank=shore(u,v);
     h=16+min(1,max(-1,bank*7))*(bank<0?9:4+max(0,heights[k]-240)*.33);
   }
   heights[k]=y+edge+(h-edge)*mask;
 }
 function floor(u,v){
   if(band(u/radius,v/radius)>.956)return null;
   const a=u/step+n,b=v/step+n,i=Math.floor(a),j=Math.floor(b),k=j*side+i;
   const f=a-i,t=b-j;
   // Exact triangle interpolation keeps roots on steep slopes.
   const h=f+t<=1?heights[k]*(1-f-t)+heights[k+1]*f+heights[k+side]*t:
    heights[k+side+1]*(f+t-1)+heights[k+1]*(1-t)+heights[k+side]*(1-f);
   return h<deck(x+u)-1||lake&&h<water+1?null:h;
 }
 const root=g.pin;
 if(lake)g.land.surface('lake',x,root,grid(52,52,(a,b)=>{
   const s=2*a-1,t=2*b-1;
   const u=s*radius*.74*sqrt(1-t*t*.5),v=t*radius*.69*sqrt(1-s*s*.5);
   return [x+u,water,z+v,.04,.35,.39,4,0,1,0,clamp(-shore(u/radius,v/radius)*8)];
 }),radius);
 const groves=[...candidates(lon,lat,true,radius*.94,()=>env)];
 // Thin the candidates to leave clearings around the basin and trails.
 groves.sort((a,b)=>a.threshold-b.threshold);
 let planted=0;
 for(const p of groves){
   const u=69000*(p.lng-lon),v=111195*(p.phi-lat),h=floor(u,v);
   if(!h||h-y>76||big&&v>46&&abs(u)<76)continue;
   // Leave rock faces bare instead of suspending roots over a cliff.
   if(big&&[floor(u+4,v),floor(u-4,v),floor(u,v+4),floor(u,v-4)].some(q=>!q||abs(q-h)>4.8))continue;
   const size=min(52,p.size*(big?1.68:1.13));
   tree(x+u,h,z+v,size,env.biome*10+p.id);
   const cx=u/step+n,cy=v/step+n,spread=max(1,size*.4/step);
   for(let j=max(0,Math.floor(cy-spread));j<=min(side-1,cy+spread);j++)
     for(let i=max(0,Math.floor(cx-spread));i<=min(side-1,cx+spread);i++){
       const k=j*side+i;
       shade[k]=max(shade[k],clamp(1-hypot(i-cx,j-cy)/spread));
     }
   if(++planted>=(lake?64:mountain?116:7))break;
 }
 g.land.surface(mountain?'mountain':lake?'shore':'garden',x,root,grid(side-1,side-1,(a,b,i,j)=>{
   const k=j*side+i,h=heights[k],u=(a*2-1)*radius,v=(b*2-1)*radius;
   const dx=(heights[k+(i<side-1?1:0)]-heights[k-(i?1:0)])/(2*step);
   const dz=(heights[k+(j<side-1?side:0)]-heights[k-(j?side:0)])/(2*step);
   const stone=clamp(max((hypot(dx,dz)-.63)*1.1,(h-y-55)/58))*(.32+.68*clamp((h-y-15)/40));
   const snow=clamp((h-y-116+noise(x+u,h,z+v,20,38)*28)/43);
   const beach=lake&&band(u/radius,v/radius)<.73?clamp((water+6-h)/6):0;
   const c=(.65+.56*noise(x+u,0,z+v,18,23))*(1-shade[k]*.55);
   return [x+u,h,z+v,c*(.14+.23*stone+.43*snow+.33*beach),
     c*(.31+.06*stone+.51*snow+.13*beach),c*(.19+.21*stone+.5*snow+.08*beach),3,-dx,1,-dz,0];
 }),radius);
 const tile=big?5:1,unit=2*radius/(tile*16);

 for(let a=0;a<tile;a++)for(let b=0;b<tile;b++){
   const cx=round(x/16)+a,cy=round(z/16)+b;
   const offX=16*(a-cx)*unit-radius,offZ=16*(b-cy)*unit-radius;
   const h=Float32Array.from({length:81},(_,i)=>{
     const u=(16*a+2*(i%9))*unit-radius,v=(16*b+2*Math.floor(i/9))*unit-radius;
     return 5+((floor(u,v)??y)-y)/unit;
   });
   const blade=plantBuffer({cx,cy,tier:1,heights:h,sparse:big?1:2},grass);
   for(let i=0;i<blade.length;i+=11){
     const u=blade[i]*unit+offX,v=blade[i+1]*unit+offZ,top=floor(u,v);
     if(!top||top-y>78)continue;
     const height=blade[i+4]*unit*.94;
     g.land.plant(0,x+u,top,z+v,height,blade[i+8]*6.28,root);
     if(blade[i+9]||blade[i+8]<.024){
       const id=env.biome*10+5+Math.floor(seed(i,cx,cy)*5);
       g.land.plant(id,x+u,top,z+v,height*(1.55+seed(cx,i,cy)),blade[i+8]*15,root);
     }
   }
 }
 g.layer=0;
 if(big){
   g.detail=2;
   const group=Object.keys(specimens).filter(id=>species[id]&&suitable(species[id],habitat(env,240,{lat,lon}),env.realm,{lat,lon}));
   for(const [i,id] of group.entries()){
     const u=-41+42*i,v=lake?119:90,h=floor(u,v);
     if(!h)continue;
     g.group(species[id].name+' · '+x,x);g.layer=9;
     place(g,id,x+u,h,z+v,species[id].size*13,i%2?.52:2.7);
   }
 }
 g.detail=0;g.layer=0;
}
