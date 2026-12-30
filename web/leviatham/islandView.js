// Bake the actual London district and the survey into the same 18-float
// format as the animated body. The no-GPU path never builds the dense
// street, collision and vegetation buffers at page load.
import {islandEnabled} from './island.js';
import {build,bodyOnly} from './geometry.js';
import {loadDorsal} from './dorsal.js';
import {asset} from '../assets.js';

export function islandView(model){
 const items=[];
 function box(x,y,z,w,h,d,r,g,b,emission=0){
   items.push(x,y-h/2,z,w,0,0,0,h,0,0,0,d,r,g,b,emission,-1,0);
 }
 const water=new Map(),survey=new Map();
 for(const {mesh,name,roots,from} of model.landscape){
   if(mesh.distant){
     const p=mesh.distant.points;
     const town=name==='TERRAIN';
     // Top quads precede the lower envelope. Town rims have no top quad.
     const end=town?p.length:p.length/2;
     for(let i=0;i+43<end;i+=44){
       const s=p[i+22]-p[i];
       if(s<=0||p[i+13]-p[i+2]!==s||p[i+23]!==p[i+1])break;
       const height=town?55:Math.min(240,p[i+1]-p[i+end+1]);
       box(p[i]+s/2,p[i+1],p[i+2]+s/2,s*1.05,height,s*1.05,p[i+3],p[i+4],p[i+5]);
     }
   }else if(/^(Valle|Islote|TERRAIN$|Barrios|GREEN_SPACE)/.test(name)){
     // Only the CPU rasterizer uses boxes. Sample the restored survey
     // instead of relying on the old terrace-specific quad layout.
     const p=mesh.points;
     for(let i=0;i<p.length;i+=11){
       const x=Math.round(p[i]/40),z=Math.round(p[i+2]/40),key=x*1024+z;
       if((survey.get(key)?.[1]??-Infinity)>=p[i+1])continue;
       survey.set(key,[40*x,p[i+1],40*z,43,240,43,p[i+3],p[i+4],p[i+5]]);
     }
   }else if(name==='trees'&&from){
     for(let i=0;i<roots.length;i+=6){
       const h=roots[i+3];
       box(roots[i],roots[i+1]+h,roots[i+2],.48*h,h,.48*h,.09,.32,.24);
     }
   }else if(mesh.points[6]===4){
     const p=mesh.points;
     for(let i=0;i<p.length;i+=11){
       const x=Math.round(p[i]/32),z=Math.round(p[i+2]/32);
       water.set(x*1024+z,[32*x,p[i+1]+2,32*z]);
     }
   }
 }
 for(const cell of survey.values())box(...cell);
 for(const [x,y,z] of water.values())box(x,y,z,34,7,34,.07,.56,.67,-100);
 for(const {layer,lod,values:v} of model.batches){
   if(layer!==6||lod!==1)continue;
   for(let i=0;i<v.length;i+=18){
     const size=Math.max(Math.abs(v[i+3]),Math.abs(v[i+7]),Math.abs(v[i+11]));
     if(size<9&&v[i+15]>-8)continue;
     items.push(...v.subarray(i,i+18));
     items[items.length-3]=v[i+15]<=-8?.75:0;
   }
 }
 return new Float32Array(items);
}

export async function lightModel(){
 if(!islandEnabled)return bodyOnly();
 let values;
 try{
   const res=await fetch(asset('leviatham/district.bin'));
   if(!res.ok)throw Error('No hay resumen de la isla');
   const raw=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   if(!raw.byteLength||raw.byteLength%72)throw Error('Isla incompleta');
   values=new Float32Array(raw);
 }catch(e){
   // The unbuilt development tree contains the source charts only.
   console.warn(e);
   values=islandView(build(await loadDorsal()));
 }
 const body=build(()=>({}));
 body.batches.push({layer:6,lod:0,values});
 return body;
}
