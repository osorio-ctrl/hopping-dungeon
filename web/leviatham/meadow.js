// Local Earth vegetation in the whale's moving X/Y/Z frame. Only the
// bounded close-up buffers change when crossing a 16 m survey cell.
import {shoots} from '../grass/shoots.js';
import {plantBuffer} from '../grass/plants.js';
import {createGrassNoise} from '../grass/noise.js';
import {foliage} from '../flora/particles.js';
import {biomes} from '../flora/catalog.js';
import {corners,faces} from '../blocks.js';
import {townEnabled} from './townSwitch.js';
import {londonDeck} from './londonDeck.js';

const {min,max,floor,round,abs}=Math;
const noise=createGrassNoise(),hash=noise.hash;
function boxes(){
 const points=corners(0,-.5,0,.5,1,.5).flatMap(p=>[...p,1,1,1,35,0,0,0,2]);
 const indices=faces.flatMap(([a,b,c,d])=>[a,b,c,a,c,d]);
 return {points:new Float32Array(points),indices:new Uint32Array(indices)};
}
function blades(){
 const {vertices:v,order}=shoots(),points=[];
 for(let i=0;i<v.length;i+=4)points.push(v[i],v[i+1],v[i+2],.18,.38,.18,0,0,0,0,0);
 return {points:new Float32Array(points),indices:new Uint32Array(order)};
}
function patch(name,mesh,capacity){
 return {name,mesh,roots:new Float32Array(capacity*6),meadow:true,x:6400,reach:6400,instances:0,revision:0};
}
function root(p,x,y,z,size,angle){
 if(p.instances*6>=p.roots.length)return;
 p.roots.set([x,y,z,size,angle,-1],p.instances++*6);
}
function plant(id,capacity,far=false){
 const spec=biomes[floor(id/10)].species[id%10];
 const points=foliage(null,spec,id,far);
 for(let i=0;i<points.length;i+=11){
   const light=.61-.39*(points[i+10]+1);
   points[i+3]*=light;points[i+4]*=light;points[i+5]*=light;
   points[i+6]=0;
 }
 return patch(spec.name,{points},capacity);
}
function shade(c,v){
 return min(255,round(c[0]*v)) *65536+min(255,round(c[1]*v))*256+min(255,round(c[2]*v));
}
export function meadows(chart){
 if(!chart)return {layers:[],update(){},center:[-20000,0]};
 const town=chart.town??=londonDeck(chart);
 const ground=patch('Terrazas cercanas',boxes(),192*192);
 const grass=patch('Prado',blades(),32000);
 const herbs=[plant(47,165,true),plant(57,165,true),plant(56,130,true),plant(108,150,true)];
 const trees=[plant(52,90),plant(50,90),plant(43,90)],distant=[plant(52,9000,true),plant(50,9000,true)];
 const layers=[ground,grass,...herbs,...trees,...distant];
 const center=[-20000,0],chunks=new Map();
 let enabled,coarse=true;
 function lawn(cx,cz){
   const heights=new Float32Array(17*17);
   for(let i=0;i<289;i++)heights[i]=chart.elevation(cx*16+i%17,-cz*16-floor(i/17))||NaN;
   const points=plantBuffer({cx,cy:cz,tier:2,heights},noise,(x,y)=>town.occupied(x,-y)||chart.surface(x,-y)!==undefined);
   for(let k=0;k<points.length;k+=11)points[k+2]=chart.elevation(points[k],-points[k+1]);
   return points;
 }
 // Deterministic groves persist across view changes. Reserve extra room
 // for the crowns above the two pavements and along the river.
 const grove=[];
 for(let i=10;i<443;i++)for(let j=-69;j<69;j++){
   if(hash(i,j,88)>.085)continue;
   const x=(i+hash(i,j,91))*28,z=(j+hash(i,j,93))*28;
   const h=chart.sample(x,z);
   if(!h.terrain||h.level!==undefined||town.reserved(x,z,5))continue;
   grove.push({x,z,y:h.height,size:6+hash(i,j,95)*9,angle:6.28*hash(i,j,97),type:i%2});
 }
 function update(x,z,active){
   const cx=round(x/16)*16,cz=round(z/16)*16;
   if(coarse===!active&&(!active||center[0]===cx&&center[1]===cz&&enabled===townEnabled))return;
   if(enabled!==townEnabled)chunks.clear();
   coarse=!active;enabled=townEnabled;
   center[0]=active?cx:-20000;center[1]=cz;
   for(const p of layers){p.instances=0;p.revision++}
   for(const t of grove){
     if(active&&abs(t.x-cx)<48&&abs(t.z-cz)<48)continue;
     root(distant[t.type],t.x,t.y-.22,t.z,t.size,t.angle);
   }
   if(!active)return;
   for(let i=-48;i<48;i+=16)for(let j=-48;j<48;j+=16){
     const x0=cx+i,z0=cz+j,c=chart.pigment(x0+8,z0+8);
     for(let a=x0+.25;a<x0+16;a+=.5)for(let b=z0+.25;b<z0+16;b+=.5){
       const y=chart.elevation(a,b);
       if(!y)continue;
       const low=min(chart.elevation(a-.5,b),chart.elevation(a+.5,b),chart.elevation(a,b-.5),chart.elevation(a,b+.5));
       const edge=abs(a-cx)>47.5||abs(b-cz)>47.5;
       const depth=edge||!low?max(1,y-chart.sample(a,b).base):max(.26,y-low+.04);
       root(ground,a,y,b,depth,shade(c,155+hash(a*2,b*2,75)*42));
     }
   }
   const keep=new Set();
   for(let i=cx/16-2;i<cx/16+2;i++)for(let j=-cz/16-2;j<-cz/16+2;j++){
     const key=i*1000+j;
     const pts=chunks.get(key)??lawn(i,j);
     chunks.set(key,pts);keep.add(key);
     for(let k=0;k<pts.length;k+=11){
       const x=pts[k],z=-pts[k+1],y=pts[k+2],r=(x-cx)**2+(z-cz)**2;
       if(!y||r>1024||r>400&&pts[k+10]>1)continue;
       root(grass,x,y-.032,z,pts[k+3],pts[k+8]*6.28);
     }
   }
   for(const key of chunks.keys())if(!keep.has(key))chunks.delete(key);
   for(let i=cx-46;i<cx+46;i++)for(let j=cz-46;j<cz+46;j++){
     const x=i+hash(i,j,33),z=j+hash(i,j,34);
     const tree=i%6===0&&j%6===0&&hash(i,j,35)<.34;
     if(!tree&&(hash(i,j,36)>.19||(x-cx)**2+(z-cz)**2>730))continue;
     const h=chart.groundAt(x,z);
     if(!h.terrain||h.level!==undefined||town.occupied(x,z,tree?4:.4))continue;
     const p=tree?trees[floor(hash(i,j,37)*3)]:herbs[floor(hash(i,j,38)*4)];
     const size=(tree?5.4:.52)*(1+hash(i,j,39)*.92);
     root(p,x,h.height-(tree?.18:.024),z,size,hash(i,j,43)*6.28);
   }
 }
 update(0,0,false);
 return {layers,update,center};
}
