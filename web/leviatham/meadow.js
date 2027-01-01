// Local Earth vegetation in the whale's moving X/Y/Z frame. Only the
// bounded close-up buffers change when crossing a 16 m survey cell.
import {dockFloor} from './station.js';
import {indexTriangles} from '../instances.js';
import {rings,hills,reach} from './hills.js?v=177';
import {shoots} from '../grass/shoots.js';
import {plantBuffer} from '../grass/plants.js';
import {createGrassNoise} from '../grass/noise.js';
import {foliage,plantSolids} from '../flora/particles.js';
import {biomes} from '../flora/catalog.js';
import {corners,faces} from '../blocks.js';
import {townEnabled} from './townSwitch.js';
import {londonDeck} from './londonDeck.js';

const {min,max,floor,round,abs}=Math;
const noise=createGrassNoise(),hash=noise.hash;
function boxes(step){
 const points=corners(0,-.5,0,step,1,step).flatMap(p=>[...p,1,1,1,35,0,0,0,2]);
 const indices=faces.flatMap(([a,b,c,d])=>[a,b,c,a,c,d]);
 return {points:new Float32Array(points),indices:new Uint32Array(indices)};
}
function blades(single=false){
 const {vertices:v,order}=shoots(),points=[];
 for(let i=0;i<v.length;i+=4)points.push(v[i],v[i+1],v[i+2],.18,.38,.18,0,0,0,0,0);
 return {points:new Float32Array(points),indices:new Uint32Array(single?order.slice(0,30):order)};
}
function patch(name,mesh,capacity){
 return {name,mesh,roots:new Float32Array(capacity*6),meadow:true,x:6400,reach:6400,instances:0,revision:0};
}
// Negative placement follows the moving spine. For meadow plants its
// magnitude also carries the outer fade distance in metres.
function root(p,x,y,z,size,angle,edge=-1){
 if(p.instances*6>=p.roots.length)return;
 const r=p.roots,k=p.instances++*6;
 r[k]=x;r[k+1]=y;r[k+2]=z;r[k+3]=size;r[k+4]=angle;r[k+5]=edge;
}
function plant(id,capacity,far=false){
 const spec=biomes[floor(id/10)].species[id%10];
 const points=foliage(null,spec,id,far);
 const solids=plantSolids(points,id%10<5);
 for(let i=0;i<points.length;i+=11){
   const light=.61-.39*(points[i+10]+1);
   points[i+3]*=light;points[i+4]*=light;points[i+5]*=light;
   // Preserve the part index, including particles 3+, in the otherwise
   // unused material channel of these solid voxel plants.
   points[i+7]=points[i+6];points[i+8]=-6;points[i+6]=0;
 }
 if(!far){
   const mesh=indexTriangles(points,11);
   return patch(spec.name,{points:mesh.vertices,indices:new Uint32Array(mesh.indices),solids},capacity);
 }
 // Share eight corners per block in the outer foliage mesh. The local
 // plants keep the original separate faces and full occlusion shading.
 const vertices=[],indices=[];
 for(let i=0;i<points.blocks.length;i++){
   const [x,y,z,w,d,h]=points.blocks[i],start=vertices.length/11;
   const v=corners(x,y,z,w,d,h);
   for(let j=0;j<8;j++){
     const k=i*396+(j<4?0:66);
     vertices.push(...v[j],...points.subarray(k+3,k+11));
   }
   for(const [a,b,c,d] of faces)indices.push(start+a,start+b,start+c,start+a,start+c,start+d);
 }
 return patch(spec.name,{solids,points:new Float32Array(vertices),indices:new Uint32Array(indices)},capacity);
}
function shade(c,v){
 return min(255,round(c[0]*v)) *65536+min(255,round(c[1]*v))*256+min(255,round(c[2]*v));
}
export function meadows(chart){
 if(!chart)return {layers:[],update(){},center:[-20000,0]};
 const town=chart.town??=londonDeck(chart);
 const land=rings.map(([inner,step,r])=>patch('Terrazas '+step,boxes(step),4*(r*r-(step===2?0:inner*inner))/(step*step)));
 const terrain=hills(chart,land,hash,shade);
 const ground=land[0];
 const grass=patch('Prado',blades(),74000);
 const herbs=[plant(47,280,true),plant(57,280,true),plant(56,280,true),plant(108,280,true)];
 const trees=[plant(52,90),plant(50,90),plant(43,90)],distant=[plant(52,9500,true),plant(50,9500,true),plant(43,9500,true)];
 const thickets=[47,57,56,108].map(id=>plant(id,2600,true));
 const tussocks=patch('Hierba de ladera',blades(true),26000);
 const layers=[ground,grass,...herbs,...trees,...distant,...land.slice(1),...thickets,tussocks];
 let generation=0;
 const center=[-20000,0],chunks=new Map();
 let enabled,lastMode,idle=false;
 function dryGrass(x,z){
   if(chart.land&&!chart.land(x,z))return false;
   if(chart.landing&&dockFloor(x,z))return false;
   if(chart.surface(x,z)!==undefined)return false;
   return town.lawn?.(x,z)??!town.occupied(x,z,.12);
 }
 function lawn(cx,cz,sparse=1){
   const heights=new Float32Array(17*17);
   for(let i=0;i<289;i++){
     const y=chart.elevation(cx*16+i%17,-cz*16-floor(i/17));
     heights[i]=y?y-(chart.vault?chart.datum:0)+(chart.vault?100:0):NaN;
   }
   const points=plantBuffer({cx,cy:cz,tier:2,heights,sparse},noise,(x,y)=>!dryGrass(x,-y));
   for(let k=0;k<points.length;k+=11)points[k+2]=chart.elevation(points[k],-points[k+1]);
   points.sparse=sparse;
   return points;
 }
 // Prepare one surrounding exact grass tile when the browser has idle
 // time. Generation stays deterministic; if the player arrives first
 // the synchronous fall-through is still used.
 function prefetch(){
   if(idle||typeof requestIdleCallback!=='function'||lastMode!==1)return;
   const cx=center[0]/16,cz=-center[1]/16;
   let next;
   for(let i=cx-3;i<cx+3&&!next;i++)for(let j=cz-3;j<cz+3;j++)
     if(chunks.get(i*1000+j)?.sparse!==1){next=[i,j];break}
   if(!next)return;
   idle=true;
   requestIdleCallback(deadline=>{
     idle=false;
     if(deadline.timeRemaining()<4||lastMode!==1||enabled!==townEnabled||center[0]/16!==cx||-center[1]/16!==cz)return;
     const [i,j]=next,key=i*1000+j;
     if(chunks.get(key)?.sparse!==1)chunks.set(key,lawn(i,j));
     prefetch();
   });
 }
 // Keep the same addresses and species when changing tree meshes. One
 // deterministic subset remains visible across the entire back.
 const grove=[];
 function permanent(i,j){return i%24===0&&j%24===0&&hash(i,j,35)<.23}
 function hypotDock(x,z){return Math.hypot(x-chart.landing.x,z-chart.landing.z)}
 function tree(i,j){
   const x=i+hash(i,j,33),z=j+hash(i,j,34);
   if(chart.land&&!chart.land(x,z))return;
   const h=chart.sample(x,z);
   if(!h.terrain||h.level!==undefined||town.reserved(x,z,4)||chart.landing&&hypotDock(x,z)<36)return;
   return {x,z,y:h.height,size:5.4*(1+hash(i,j,39)*.92),angle:hash(i,j,43)*6.28,type:floor(hash(i,j,37)*3)};
 }
 if(!chart.vault)for(let i=240;i<12400;i+=24)for(let j=-1944;j<1952;j+=24){
   if(!permanent(i,j))continue;
   const t=tree(i,j);
   if(t)grove.push(t);
 }
 function forest(cx,cz,active,wide){
   function add(t){
     const d=active?max(abs(t.x-cx),abs(t.z-cz)):Infinity;
     const y=d<reach?terrain.height(t.x,t.z):t.y;
     if(y)root((!wide&&d<46?trees:distant)[t.type],t.x,y-.18,t.z,t.size,t.angle);
   }
   // Underground the datum can change by hundreds of metres at the
   // same X/Z. Never reuse trees baked for another storey.
   if(!chart.vault)for(const t of grove)add(t);
   if(!active)return;
   for(let i=Math.ceil((cx-480)/6)*6;i<cx+480;i+=6)for(let j=Math.ceil((cz-480)/6)*6;j<cz+480;j+=6){
     if(!chart.vault&&permanent(i,j))continue;
     const d=max(abs(i-cx),abs(j-cz));
     const density=.34/(1+((max(0,d-64))/132)**2);
     if(hash(i,j,35)>density)continue;
     const t=tree(i,j);
     if(t)add(t);
   }
 }
 function update(x,z,active,range=0){
   const wide=active&&range>340,mode=active?(wide?2:1):0;
   const cx=round(x/16)*16,cz=round(z/16)*16;
   if(lastMode===mode&&(!active||center[0]===cx&&center[1]===cz&&enabled===townEnabled)){prefetch();return}
   if(enabled!==townEnabled)chunks.clear();
   generation++;
   lastMode=mode;enabled=townEnabled;
   center[0]=active?cx:-20000;center[1]=cz;
   for(const p of layers){p.instances=0;p.revision++}
   if(active)terrain.update(cx,cz,wide);
   else{terrain.clear();chunks.clear()}
   forest(cx,cz,active,wide);
   if(!active||wide)return;
   const keep=new Set();
   // The centre may move 8 m along either axis before the next rebuild.
   // Keep another half-diagonal of roots beyond the visible band.
   for(let i=cx/16-3;i<cx/16+3;i++)for(let j=-cz/16-3;j<-cz/16+3;j++){
     const key=i*1000+j;
     const sparse=max(abs(i*16+8-cx),abs(j*16+8+cz))>32?2:1;
     const cached=chunks.get(key);
     const pts=cached&&cached.sparse<=sparse?cached:lawn(i,j,sparse);
     chunks.set(key,pts);keep.add(key);
     for(let k=0;k<pts.length;k+=11){
       const x=pts[k],z=-pts[k+1],y=chart.soil?.depth(x,z)?chart.elevation(x,z):pts[k+2],r=(x-cx)**2+(z-cz)**2;
       const dense=pts[k+10]>1;
       if(!y||r>(dense?31*31:46*46))continue;
       root(grass,x,y-.032,z,pts[k+3],pts[k+8]*6.28,dense?-19:-34);
     }
   }
   for(const key of chunks.keys()){
     const i=round(key/1000),j=key-i*1000;
     if(!keep.has(key)&&(i<cx/16-3||i>=cx/16+3||j<-cz/16-3||j>=-cz/16+3))chunks.delete(key);
   }
   prefetch();
   // Extend the sward with sparse broad tufts and the same alpine
   // flowers. Anchor each root on the tread actually drawn underneath.
   for(let i=cx-192;i<cx+192;i++)for(let j=cz-192;j<cz+192;j++){
     const x=i+hash(i,j,33),z=j+hash(i,j,34);
     const r=(x-cx)**2+(z-cz)**2;
     if(r>192*192)continue;
     // Invert the density curves once per seed. A root disappears at its
     // own fixed radius, with 12 m of overlap for the moving survey centre.
     const u=hash(i,j,36),v=hash(i,j,99);
     if(u>=.19&&v>=.72)continue;
     const herb=u<.19?min(179,Math.sqrt(1156+3200*(.19/u-1))):0;
     const tuft=v<.72?min(180,Math.sqrt(3600*(.72/v-1))):0;
     const d=Math.sqrt(r)-12;
     if(herb<=d&&tuft<=d)continue;
     const h=terrain.height(x,z);
     if(!h||!dryGrass(x,z))continue;
     const scale=(town.lawn?.(x,z)?.54:1)*(1+hash(i,j,39)*.92),angle=hash(i,j,43)*6.28;
     // The extra 200 marks tufts that grow in beyond the close grass.
     if(tuft>20&&tuft>d)root(tussocks,x,h-.035,z,scale*.68,angle,-200-tuft);
     if(herb>d&&herb){
       const group=r<=1156?herbs:thickets;
       const p=group[floor(hash(i,j,37)*group.length)];
       root(p,x,h-.024,z,scale*.57,angle,-herb);
     }
   }
 }
 return {layers,update,center,terrain,trees,distant,herbs,grass,thickets,get generation(){return generation}};
}
