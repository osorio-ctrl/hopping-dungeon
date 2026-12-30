import {plantBuffer} from '../grass/plants.js';
import {createGrassNoise} from '../grass/noise.js';
import {bendGrass} from '../grass/contact.js';
import {contactPaths} from '../flora/motion.js';
import {branchMotion} from '../flora/branches.js';
import {candidates} from '../flora/habitat.js';
import {point} from '../magic/coordinates.js';
import {meadow} from './landscape.js';

const {floor,hypot}=Math,origin={lon:0,lat:0},noise=createGrassNoise(187);
const chart=(x,z)=>point(origin,x,-z);
const key=(x,z)=>x+'/'+z;

// The moving island never allocates a planet-sized grass grid. Keep the
// regular 16 m terrain patches around the rider, in X / -Z chart metres.
export function garden(model){
 const chunks=new Map(),paths=contactPaths(),branches=branchMotion();
 const support=(x,z)=>model.city.meadow?.(x,z)??model.meadow?.(x,z);
 const patches=[],plants=[],flowers=new Map(),stats={};
 function patch(name,mesh,capacity){
   const p={name,mesh,local:true,roots:new Float32Array(capacity*6),count:0};
   patches.push(p);return p;
 }
 const blades=patch('grass',meadow(),46000);
 for(const p of model.landscape)if(p.name==='understory'&&p.species&&!flowers.has(p.species)){
   const group=patch(p.name,p.mesh,512);
   flowers.set(p.species,group);
 }
 function root(p,x,y,z,h,a){
   const i=p.count*6;
   if(i>=p.roots.length)return -1;
   p.roots.set([x,y,z,h,a,x],i);p.count++;
   return i;
 }
 function make(i,j,tier){
   const n=4*(1<<tier),a=new Float32Array((n+1)**2);
   let valid=false;
   for(let k=0;k<a.length;k++){
     const h=support(16*(i+k%(n+1)/n),-16*(j+floor(k/(n+1))/n));
     if(h)valid=true;
     a[k]=h??NaN;
   }
   const roots=valid?plantBuffer({cx:i,cy:j,tier,heights:a},noise):new Float32Array();
   // The stencil tests slope. The actual voxel top supports each root.
   for(let k=0;k<roots.length;k+=11){
     const h=support(roots[k],-roots[k+1]);
     if(!h)roots[k+4]=.001;
     else roots[k+2]=h-.015;
   }
   return {i,j,tier,roots,mid:0,bounds:{radius:Infinity},draw:true};
 }
 let lastX=Infinity,lastZ=Infinity;
 function select(q){
   if(hypot(lastX-q.x,lastZ-q.z)<5)return false;
   lastX=q.x;lastZ=q.z;plants.length=0;
   for(const p of patches)p.count=0;
   const cx=floor(q.x/16),cy=floor(-q.z/16),keep=new Set();
   for(let j=cy-5;j<=cy+5;j++)for(let i=cx-5;i<=cx+5;i++){
     const d=hypot(i*16+8-q.x,j*16+8+q.z);
     if(d>61)continue;
     const id=key(i,j),tier=d<15?2:d<28?1:0;
     keep.add(id);
     let c=chunks.get(id);
     if(c?.tier!==tier){c=make(i,j,tier);chunks.set(id,c)}
     c.start=blades.count;
     const v=c.roots;
     for(let k=0;k<v.length;k+=11)root(blades,v[k],v[k+2],-v[k+1],v[k+4],v[k+8]*6.28);
   }
   for(const id of chunks.keys())if(!keep.has(id))chunks.delete(id);
   const lat=51.5-q.z/111195,lon=-.13+q.x/69000;
   const env={biome:q.x>7850?5:4,realm:'P',cover:4,green:.94};
   for(const b of candidates(lon,lat,false,32,()=>env)){
     const p=flowers.get(env.biome*10+b.id);
     if(!p||b.size>1.35&&b.threshold>.19)continue;
     const x=(b.lng+.13)*69000,z=(51.5-b.phi)*111195,y=support(x,z);
     if(!y)continue;
     root(p,x,y,z,b.size,b.angle);
   }
   stats.grass=blades.count;
   stats.herbs=patches.reduce((n,p)=>n+p.count,0)-blades.count;
   return true;
 }
 function register(b){
   if(b.p.from||b.p.name==='grass'||!b.p.mesh.blocks)return;
   const t=b.plants;
   for(let i=0;i<b.cmd.instanceCount*6;i+=6){
     const x=t[i],z=t[i+2],h=t[i+3];
     if(hypot(x-lastX,z-lastZ)>9+h)continue;
     plants.push({...chart(x,z),height:h,reach:h*1.15,z:t[i+1],tree:b.p.name==='trees',
       id:key(x,z),i:0,angle:-t[i+4],batch:b,slot:i});
   }
 }
 function animate(q,batches,dt,upload){
   const actor=chart(q.x,q.z),pose=q.plantPose;
   const tracks=paths(actor,actor,pose,[],[],[],dt);
   stats.bending=bendGrass(chunks,{x:q.x,y:-q.z},tracks,dt);
   const bends=branches(tracks,()=>plants,dt);
   stats.brushing=bends.size;
   // The two vehicle axes are free on plants. Reuse them for local contact
   // and bend without uploading any static vertex data.
   for(const b of batches)if(b.flex&&b.used){b.flex.fill(0,0,b.used);b.dirty=b.used;b.used=0}
   const bladeBatch=blades.batch;
   for(const c of chunks.values())if(c.stems?.size){
     for(const [k,s] of c.stems){
       const i=6*(c.start+k/11);
       if(i>=bladeBatch.flex.length)continue;
       bladeBatch.flex[i+4]=s.x;bladeBatch.flex[i+5]=-s.y;
       bladeBatch.used=Math.max(bladeBatch.used,i+6);
     }
   }
   for(const a of plants){
     const s=bends.get(a.id);
     if(!s)continue;
     const b=a.batch,i=a.slot,[x,y,z,r,u,v]=s.data;
     b.flex.set([x,-y,z,r,u,-v],i);b.used=Math.max(b.used,i+6);
   }
   for(const b of batches)if(b.flex&&(b.used||b.dirty)){
     upload(b.flex,b.flex.subarray(0,Math.max(b.dirty||0,b.used)));b.dirty=0;
   }
 }
 return {patches,select,register,animate,stats};
}
