import {footpaths} from './streetPaths.js';
import {walkup} from './walkup.js';
import {connections} from './connections.js';
import {vaults} from './vaults.js';
import {atlasData} from './read.js';
import {relief} from './relief.js';
import {Network} from './net.js';
import {Trial} from './sim.js';
import {Fit6} from './fit.js';
import {specialise} from './special.js';
import {terraceHeight,terraceStep} from '../../terrain/terraces.js';
import {excavation} from '../excavation.js';
const {floor,round,abs,min,max,hypot}=Math,cell=(x,z)=>floor(x/16)*4096+floor(z/16);
const clamp=n=>min(1,max(0,n));
export function building(p){
 return specialise(Fit6.generate({seed:p.id,plot:p,spec:p.spec}));
}
export async function survey(raw,withFootpaths=true){
 const [city,caps,water,atlas,infra,spec,A,bytes,...masks]=await atlasData(raw);
 const vault=vaults(A,bytes,masks,atlas);
 const extra=JSON.parse(raw.split('const extra6=')[1].split('\n')[0]);
 const plots=[...city.plots,...extra.towns.flatMap(t=>t.plots)].filter(p=>p.spec||spec[p.id]);
 const map=new Map(),wet=new Set(),lots=new Map(),paths=new Map(),soil=excavation();
 const group=(index,k,o)=>{if(!index.has(k))index.set(k,[]);index.get(k).push(o)};
 for(let i=0;i<caps.length;i+=11)group(map,cell(caps[i],caps[i+1]),caps.subarray(i,i+11));
 for(let i=0;i<water.length;i+=2)wet.add(cell(water[i],water[i+1]));
 const routes=Network.index(infra,atlas,extra);
 const transit=connections({city,atlas,extra,infra,routes});
 const publicSpace=new Map(),all=new Set(plots);
 for(let p of [...city.plots,...extra.towns.flatMap(t=>t.plots)]){
   p.spec??=spec[p.id];const xs=p.parcel.map(a=>a[0]),zs=p.parcel.map(a=>a[1]);
   for(let x=floor(min(...xs)/16);x<=floor(max(...xs)/16);x++)
   for(let z=floor(min(...zs)/16);z<=floor(max(...zs)/16);z++){group(lots,x*4096+z,p);if(!all.has(p))group(publicSpace,x*4096+z,p)};
 }
 const roads=[];
 const guides=transit.roads;
 const seenWalks=new Set();
 const original=[...city.roads,...guides,...routes.map(t=>({path:t.axis,width:t.w,kind:t.kind,id:t.id})),...extra.towns.flatMap(t=>t.paths.map(p=>({path:p.path||p,width:4}))) ];
 function indexRoads(list){
 for(const r of list){
   if(!Array.isArray(r.path))continue;
   for(let i=1;i<r.path.length;i++){
     const [x,y,z]=r.path[i-1],[u,v,w]=r.path[i],dx=u-x,dz=w-z,len=hypot(dx,dz);
     if(!Number.isFinite(y+v)||len<=.02&&abs(y-v)<.02)continue;
     if(!r.kind){const k=[[x,y,z],[u,v,w]].map(a=>a.map(v=>v.toFixed(3)).join('/')).sort().join('|');if(seenWalks.has(k))continue;seenWalks.add(k)}
     const seg={vertical:len<=.02,walk:r.walk,guide:r.guide,x,y,z,dx,dz,dy:v-y,len,width:r.width||4,kind:r.kind,id:r.id};
     roads.push(seg);
     const keys=new Set(),n=max(1,Math.ceil(len/8));
     for(let j=0;j<=n;j++)for(const u of [-1,1])for(const v of [-1,1])keys.add(cell(x+dx*j/n+u*seg.width*.5,z+dz*j/n+v*seg.width*.5));
     for(const k of keys)group(paths,k,seg);
   }
 }
 }
 indexRoads(original);
 function near(index,x,z,r){
   const out=new Set();
   for(let a=floor((x-r)/16);a<=floor((x+r)/16);a++)
   for(let b=floor((z-r)/16);b<=floor((z+r)/16);b++){
     const l=index.get(a*4096+b);if(l)for(let i of l)out.add(i);
   }return out;
 }
 const at=(x,z,y)=>lots.get(cell(x,z))?.find(p=>abs(p.floor-y)<45&&Trial.inside(x,z,p.parcel));
 let datum=0,zone='',special=null;
 const arena=extra.arena;
 const detail=relief((x,z,layer)=>{
   let found=Infinity;
   for(const t of map.get(cell(x,z))||[])if(abs(t[2]-layer)<min(96,abs(found-layer)))found=t[2];
   return found
 },atlas.layers.water);
 function focus(x,y,z,id='',terrain=null){datum=y;zone=id;special=terrain}
 function surface(x,z){
   if(special&&special.contains(x,z))return special.water?.(x,z);
   if(wet.has(cell(x,z))&&datum<-480)return atlas.layers.water;
   if(datum>840&&abs(x-7336)<710&&abs(z+792)<540)return deckWater?.(x,z);
 }
 function sample(x,z){
   if(special&&special.contains(x,z))return special.sample(x,z);
   const p=at(x,z,datum);
   if(p)return {height:p.floor,base:p.floor-4,ceiling:p.ceiling??Infinity,terrain:true,level:surface(x,z)};
   let h,base,best=Infinity,edge,terrace;
   for(let t of map.get(cell(x,z))||[]){
     const u=clamp((x-t[0]+8)/16),v=clamp((z-t[1]+8)/16);
     const y=terraceHeight((t[4]*(1-u)+t[5]*u)*(1-v)+(t[6]*(1-u)+t[7]*u)*v,terraceStep(18));
     if(abs(y-datum)<best){h=y;best=abs(y-datum);base=min(h-1,t[3]);terrace=t}
   }
   const span=vault.at(x,z,datum);
   if(span&&(!terrace||best>Math.abs(span.height-datum)+1||zone.startsWith('org-')||zone.startsWith('barrio-')&&Number(zone.slice(7))>=17)){
     h=span.height;base=h-4;best=0;terrace=null;
   }
   for(const t of extra.towns)if(abs(t.at[1]-datum)<65&&hypot(t.at[0]-x,t.at[2]-z)<t.R){h=t.at[1];base=h-6;best=0}
   if(terrace&&best>0&&h>atlas.layers.water+20)h=terraceHeight(h+detail(x,z,round(datum/128)*128),terraceStep(18));
   const d=hypot(x-arena.at[0],z-arena.at[2]);
   if(abs(arena.at[1]-datum)<34&&d<arena.r){h=arena.at[1];base=h-8;best=0}
   for(let seg of paths.get(cell(x,z))||[]){
     if(seg.vertical||seg.guide&&abs(seg.dy)>seg.len*.65)continue;
     if(seg.kind&&seg.id!==zone&&seg.kind!=='Puente')continue;
     const t=clamp(((x-seg.x)*seg.dx+(z-seg.z)*seg.dz)/(seg.len**2));
     const y=seg.y+t*seg.dy;
     if(abs(y-datum)<min(best+(edge?0:5),16)&&hypot(x-seg.x-t*seg.dx,z-seg.z-t*seg.dz)<seg.width/2){h=y;best=abs(y-datum);edge=true;base=h-1}
   }
   if(best>135)return {height:Infinity,ceiling:Infinity,base:0};
   const level=surface(x,z);
   return {height:h-soil.depth(x,z),base,terrain:!edge,edge,level:level>h?level:undefined,ceiling:span&&span.ceiling>=h+4?span.ceiling:Infinity};
 }
 function elevation(x,z){const h=sample(x,z).height;return Number.isFinite(h)?h||.001:0}
 function pigment(x,z){
   let g=sample(x,z);
   if(g.edge)return [.56,.49,.43];
   return g.level!==undefined||abs(g.height-atlas.layers.water)<2.5?[.94,.81,.55]:[.36,.65,.32]
 }
 const reserved=(x,z)=>!!at(x,z,datum)||!!sample(x,z).edge;
 let deckWater;
 const chart={vault,sample,groundAt:sample,elevation,pigment,surface,soil,town:{reserved,occupied:reserved},get zone(){return zone},connect(surface){deckWater=surface}};
 // Retain the V3 streets and approach each urban bridge on sampled ground.
 // Route to a local platform entrance or the adjacent cardiac landing.
 const before=transit.roads.length;
 const around=(x,z)=>[...near(lots,x,z,0)].filter(p=>all.has(p));
 for(const [i,b] of city.bridges.entries()){
   const station=infra.stations[b.districts[0]];
   const target=i===2?atlas.sites[7].at:station.entry;
   const ends=city.roads.filter(t=>t.from===-1-i).map(t=>t.path.at(-1));
   const range=p=>hypot(p[0]-target[0],p[1]-target[1],p[2]-target[2]);
   for(const a of ends.sort((a,b)=>range(a)-range(b))){
    const path=walkup(a,target,(x,z,y)=>{focus(x,y,z);return sample(x,z).height},around);
    if(path){transit.walk('PASEO-'+i,path);break}
   }
 }
 indexRoads(transit.roads.slice(before));focus(0,0,0);
 if(withFootpaths&&footpaths){
  const bytes=Uint8Array.from(atob(footpaths),v=>v.charCodeAt(0));
  const data=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  for(const [i,[a,b,steps,lift]] of data.entries())transit.join('PIE-'+i,[a,...steps,b],lift);
 }
 return {plots,transit,plazas:(x,z,r)=>near(publicSpace,x,z,r),atlas,extra,city,infra,chart,focus,routes,wet,roads,
   nearby:(x,z,r)=>[...near(lots,x,z,r)].filter(p=>all.has(p)),links:(x,z,r)=>near(paths,x,z,r)};
}
