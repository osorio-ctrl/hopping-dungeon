import {guidedGrid,noise} from '../terrain/procedural-terrain.js';
import {plantBuffer} from '../grass/plants.js';
import {createGrassNoise} from '../grass/noise.js';
import {candidates} from '../flora/habitat.js';
import {habitat,suitable} from '../fauna/ecology.js';
import {species} from '../fauna/species.js';
import {seed} from '../world.js';
import {specimens} from './specimens.js';

const {abs,round,max,min,cos,sin,hypot}=Math;
const grass=createGrassNoise(),cells={};
function place(g,key,x,y,z,size,heading){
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
 const lod=g.detail;
 g.detail=1;
 place(g,id,x,y,z,d,seed(round(x),round(z))*6.28);
 g.detail=0;
 g.box(x,y+.55*d,z,d*.3,d*.54,d*.3,id<50?0x365c41:0x245143);
 g.detail=lod;
}

// Synthetic local DEM in metres, sampled in a tangent chart for a temperate
// climate. The halo, erosion, grass and woodland samplers are shared with Earth.
export function park(g,x,y,z,radius,type,tree){
 const lake=type===5,mountain=type===6,big=lake||mountain;
 const side=big?41:9,n=(side-1)/2,step=radius/n;
 const lon=-.13+x/69000,lat=51.5+z/111195;
 const env={biome:mountain?5:4,realm:'P',cover:mountain?1:4,green:.91};
 const band=(u,v)=>hypot(u,v*1.08);
 function dem(i,j){
   const u=i/n,v=j/n;
   const f=noise(x+i*step,13,z+j*step,radius*.56,511);
   const peak=mountain?max(0,1-hypot(u+.33,v+.18)*1.69,.71-hypot(u-.27,v+.29)*1.89):0;
   return 240+max(0,1-band(u,v)**3)*(radius*(.26*f+1.29*peak));
 }
 const grid=m=>Float32Array.from({length:(m*2+1)**2},(_,k)=>dem(k%(m*2+1)-m,Math.floor(k/(m*2+1))-m));
 const dx=radius/69000,dy=radius/111195;
 const heights=guidedGrid({side,values:grid(n),halo:grid(n+1),bounds:[lon-dx,lat-dy,lon+dx,lat+dy]},{strength:big?.3:.1});
 const floor=(u,v)=>{
   const i=round(u/step),j=round(v/step),dist=band(i/n,j/n);
   if(dist>1)return null;
   const value=heights[(j+n)*side+i+n]-240;
   if(lake&&dist<.61+.07*sin(i*.48)+.055*cos(j*.77))return null;
   return y+(big?13:4)+round(max(0,value)*min(1,(1-dist)*5)/2)*2;
 };
 for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
   const u=i*step,v=j*step,h=floor(u,v);
   if(band(i/n,j/n)>1)continue;
   if(h===null){
     g.layer=6;g.box(x+u,y+10,z+v,step+.1,4,step+.1,0x378293,.25);g.layer=0;
   }else{
     const d=h-y,cap=d>142?0xb5d0cf:d>80?0x727377:d>30?0x336248:0x427441;
     g.box(x+u,y+d/2-4,z+v,step+.1,d+8,step+.1,d>80?0x535466:0x433f39);
     g.box(x+u,h-1,z+v,step+.13,2.12,step+.13,cap);
   }
 }
 const groves=[...candidates(lon,lat,true,radius*.94,()=>env)];
 // Thin the candidates to leave clearings around the basin and trails.
 groves.sort((a,b)=>a.threshold-b.threshold);
 let planted=0;
 for(const p of groves){
   const u=69000*(p.lng-lon),v=111195*(p.phi-lat),h=floor(u,v);
   if(!h||h-y>76||big&&v>46&&abs(u)<76)continue;
   tree(x+u,h-2,z+v,min(51,p.size*(big?1.56:1)),env.biome*10+p.id);
   if(++planted>=(lake?64:mountain?116:7))break;
 }
 const tile=big?4:1,unit=2*radius/(tile*16);
 g.detail=2;g.layer=8;
 for(let a=0;a<tile;a++)for(let b=0;b<tile;b++){
   const cx=round(x/16)+a,cy=round(z/16)+b;
   const offX=16*(a-cx)*unit-radius,offZ=16*(b-cy)*unit-radius;
   const h=Float32Array.from({length:81},(_,i)=>{
     const u=(16*a+2*(i%9))*unit-radius,v=(16*b+2*Math.floor(i/9))*unit-radius;
     return 5+((floor(u,v)??y)-y)/unit;
   });
   const blade=plantBuffer({cx,cy,tier:1,heights:h,sparse:big?2:4},grass);
   for(let i=0;i<blade.length;i+=11){
     const u=blade[i]*unit+offX,v=blade[i+1]*unit+offZ,top=floor(u,v);
     if(!top||top-y>78)continue;
     const height=blade[i+4]*unit*.75;
     g.box(x+u,top+height*.47,z+v,1.28,height,1.21,blade[i+9]?0xffca7b:blade[i+8]>.5?0x70a849:0x519453);
   }
 }
 g.layer=0;
 if(big){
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
