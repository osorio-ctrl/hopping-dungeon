// TQ3280 by AccuCities, adapted under CC BY-SA 4.0. See CREDITS.md.
import {random} from './body.js';
import {relief} from './relief.js';
import {grid} from './landscape.js';
import {district} from '../london/island.js';
import {boroughs} from './boroughs.js';
import {fountain,thames} from './water.js';

export const charts=['leviatham/valley.bin','leviatham/tq3280.bin'];
async function download(path){
 const res=await fetch(globalThis.HD_FILES?.[path]??'./'+path);
 if(!res.ok)throw Error('No se pudo abrir '+path);
 return res.body;
}

// A gzip stream holds the mesh table, 9-byte vertices, delta-coded
// triangle indices and (in the valley) the rest positions of the trees.
async function readChart(path,city,read){
 const stream=await read(path);
 const bytes=await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const view=new DataView(bytes),end=4+view.getUint32(0,true);
 const table=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,end-4)));
 let off=end;
 const parts=table.map(([name,kind,n,count])=>{
   const points=new Float32Array(11*n),indices=new Uint32Array(count);
   let lo=Infinity,hi=-Infinity;
   for(let k=0;k<points.length;k+=11,off+=9){
     const x=view.getUint16(off,true)/(city?16:4)+(city?2980:0);
     lo=Math.min(lo,x);hi=Math.max(hi,x);
     points[k]=x;points[k+1]=view.getUint16(off+2,true)/16;
     points[k+2]=view.getInt16(off+4,true)/16;
     for(let j=0;j<3;j++)points[k+3+j]=view.getUint8(off+6+j)/255;
     points[k+6]=kind;points[k+8]=1;
     points[k+10]=kind===4?.78:0;
   }
   let prev=0;
   for(let i=0;i<count;i++){
     let b,d=0,shift=0;
     do{
       b=view.getUint8(off++);d|=(b&127)<<shift;shift+=7;
       if(shift>35)throw Error('Índice dañado en '+name);
     }while(b&128);
     prev+=(d>>>1)^-(d&1);
     if(prev<0||prev>=n)throw Error('Triángulo fuera de '+name);
     indices[i]=prev;
   }
   return {name,x:(lo+hi)/2,reach:(hi-lo)/2,mesh:{points,indices}};
 });
 return {parts,roots:new Float32Array(bytes.slice(off))};
}

// Use the exported triangles for tree heights, even after
// simplification. Bucket triangles so a query stays local to the shore.
function ground({points:p,indices:idx}){
 const buckets=new Map(),cell=x=>Math.floor(x/64);
 for(let i=0;i<idx.length;i+=3){
   const a=idx[i]*11,b=idx[i+1]*11,c=idx[i+2]*11;
   for(let x=cell(Math.min(p[a],p[b],p[c]));x<=cell(Math.max(p[a],p[b],p[c]));x++)
    for(let z=cell(Math.min(p[a+2],p[b+2],p[c+2]));z<=cell(Math.max(p[a+2],p[b+2],p[c+2]));z++){
     const key=x*128+z;
     if(!buckets.has(key))buckets.set(key,[]);
     buckets.get(key).push(i);
    }
 }
 return (x,z)=>{
   for(const i of buckets.get(cell(x)*128+cell(z))??[]){
     const a=idx[i]*11,b=idx[i+1]*11,c=idx[i+2]*11;
     const dx=x-p[a],dz=z-p[a+2],u=p[b]-p[a],v=p[b+2]-p[a+2],s=p[c]-p[a],t=p[c+2]-p[a+2];
     const den=u*t-v*s;if(!den)continue;
     const m=(dx*t-dz*s)/den,n=(dz*u-dx*v)/den;
     if(m>=-1e-5&&n>=-1e-5&&m+n<=1.00001)return p[a+1]+m*(p[b+1]-p[a+1])+n*(p[c+1]-p[a+1]);
   }
 };
}

function survey(land,london){
 const valley=land.parts.find(p=>p.name.startsWith('Valle')).mesh;
 const floor=ground(valley);
 const lakes=land.parts.filter(p=>p.mesh.points[6]===4).map(p=>ground(p.mesh));
 const waterAt=(x,z)=>Math.max(0,...lakes.map(sample=>sample(x,z)||0));
 return g=>{
   const r=random(8841);
   for(const {name,x,reach,mesh} of land.parts)g.land.surface(name,x,-1,mesh,reach);
   thames(g,london.parts.find(p=>p.name==='WATER').mesh);
   const city=boroughs(g,london.parts);
   let trees=0;
   for(let i=0;i<land.roots.length;i+=4){
     const x=land.roots[i],z=land.roots[i+2],y=floor(x,z);
     if(y===undefined||r()>.18||x>=3000&&x<=5600&&Math.abs(z)<=1300)continue;
     g.land.plant((x>7850?50:40)+Math.floor(3*r()),x,y-.55,z,land.roots[i+3],r()*6.28,x);
     trees++;
   }
   const p=valley.points;
   for(let i=0;i<p.length;i+=11){
     const x=p[i],y=p[i+1],z=p[i+2];
     if(p[i+4]<p[i+3]*1.09||p[i+4]<.38||x>2990&&x<5610&&Math.abs(z)<1310)continue;
     g.land.plant(0,x,y,z,1.2+3*r(),6.28*r(),x);
     if(r()<.07)g.land.plant(45+Math.floor(5*r()),x,y-.3,z,2+5*r(),6.28*r(),x);
   }
   return {trees,city,floor,waterAt,source:'AccuCities TQ3280'};
 };
}

export async function loadDorsal(read=download,walkable=false,terraced=walkable){
 const [land,london]=await Promise.all(charts.map((file,i)=>readChart(file,i===1,read)));
 const original=terraced?null:survey(land,london);
 const valley=terraced?relief(land.parts):null;
 function stepped(g){
   g.land.surface('Valle · terrazas y acantilados',6300,-1,valley.mesh,6060);
   for(const {name,x,reach,mesh} of land.parts)if(mesh.points[6]===4)g.land.surface(name,x,-1,mesh,reach);
   thames(g,london.parts.find(p=>p.name==='WATER').mesh);
   const base=boroughs(g,london.parts,walkable,true);
   const city=walkable?district(g,base,valley):base;
   const trees=valley.populate(g,land.roots);
   const {floor,meadow}=valley;
   return {trees,city,floor,meadow,waterAt:valley.waterAt,source:walkable?'Londres voxel · TQ3280':'AccuCities TQ3280'};
 }
 return g=>{
   const chart=original?original(g):stepped(g);
   // The fountain rises from the lake, behind the western island.
   g.group('Fuente del lago',6910);
   fountain(g,6910,918,-120);
   for(const sign of [-1,1]){
     g.land.surface('falls',12350,-1,grid(16,42,(s,t)=>[
       12350+85*t,450-310*t*t,sign*((1+30*s)*(1+.45*t)+275*t),.31,.66,.75,5,s,t,0,0
     ]),80);
   }
   g.layer=0;g.detail=0;
   return chart;
 };
}
