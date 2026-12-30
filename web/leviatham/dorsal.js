// TQ3280 by AccuCities, adapted under CC BY-SA 4.0. See CREDITS.md.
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

export async function loadDorsal(read=download,walkable=false){
 const [land,london]=await Promise.all(charts.map((file,i)=>readChart(file,i===1,read)));
 const valley=relief(land.parts);
 return g=>{
   g.land.surface('Valle · terrazas y acantilados',6300,-1,valley.mesh,6060);
   for(const {name,x,reach,mesh} of land.parts)if(mesh.points[6]===4)g.land.surface(name,x,-1,mesh,reach);
   thames(g,london.parts.find(p=>p.name==='WATER').mesh);
   const base=boroughs(g,london.parts,walkable);
   const city=walkable?district(g,base,valley):base;
   const trees=valley.populate(g,land.roots);
   const {floor,meadow}=valley;
   // The fountain rises from the lake, behind the western island.
   g.group('Fuente del lago',6910);
   fountain(g,6910,918,-120);
   for(const sign of [-1,1]){
     g.land.surface('falls',12350,-1,grid(16,42,(s,t)=>[
       12350+85*t,450-310*t*t,sign*((1+30*s)*(1+.45*t)+275*t),.31,.66,.75,5,s,t,0,0
     ]),80);
   }
   g.layer=0;g.detail=0;
   return {trees,city,floor,meadow,waterAt:valley.waterAt,source:walkable?'Londres voxel · TQ3280':'AccuCities TQ3280'};
 };
}
