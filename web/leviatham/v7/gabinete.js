import {district} from './district.js';
// The exact V7 cabinet catalogue and the original 4.3 cm voxel-run placement.
// The static cabinet viewer and the playable world both read the same data.
export const unit=.043;
const {cos,sin,round,max,min,hypot}=Math;
async function decode(s){
 const raw=Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
}
export function catalogText(raw){
 const index=JSON.parse(raw.slice(raw.indexOf('const INDEX=')+12,raw.indexOf(';window.LIB=')));
 const lib=raw.match(/(?:const|window\.)\s*LIB\s*=\s*"([A-Za-z0-9+/=]+)"/)?.[1];
 if(!lib||!Array.isArray(index))throw Error('Invalid V7 cabinet catalogue');
 return {index,lib};
}
export function zoneText(raw){
 return JSON.parse(raw.slice(raw.indexOf('=')+1,raw.lastIndexOf(';')));
}
export function cabinet(read,shared){
 let head,lib,entries;
 const zones=new Map(),requests=new Map(),recent=new Map(),maxRecords=12;
 const ready=()=>head??=(async()=>{
  const {index,lib:encoded}=catalogText(await read('catalogo.js'));
  entries=new Map(index.map((p,i)=>[p[0],{p,i}]));
  [lib]=await decode(encoded);Object.assign(lib,globalThis.V7Patterns);
  if(shared)lib=Object.assign(Object.create(await shared.library()),lib);
  return entries;
 })().catch(e=>{head=null;throw e});
 async function model(id){
  await ready();
  if(recent.has(id)){const result=recent.get(id);recent.delete(id);recent.set(id,result);return result}
  if(requests.has(id))return requests.get(id);
  const entry=entries.get(id);if(!entry)return;
  const zone=entry.i>>5;
  let file=zones.get(zone);
  if(!file){file=read('zona'+zone+'.js').then(zoneText);zones.set(zone,file);file.catch(()=>zones.delete(zone))}
  const work=(async()=>{const record=await decode((await file)[entry.i%32]);const p=entry.p.slice();p[5]=district.theme(id,p[5]);
    const out={p,record:district.dress(p,record,lib),lib};
    recent.set(id,out);while(recent.size>maxRecords)recent.delete(recent.keys().next().value);
    while(zones.size>6)zones.delete(zones.keys().next().value);
    return out})().finally(()=>requests.delete(id));
  requests.set(id,work);return work;
 }
 return {ready,model,library:async()=>{await ready();return lib}};
}
const read=async name=>{const r=await fetch(new URL('./gabinete/datos/'+name,import.meta.url));if(!r.ok)throw Error('V7 cabinet '+name);return r.text()};
export const liveCabinet=cabinet(read);
export const crownCabinet=cabinet(async name=>{
 const r=await fetch(new URL('./gabinete/crown/'+name,import.meta.url));
 if(!r.ok)throw Error('Crown '+name);
 return r.text()
},liveCabinet);
export function compatible(m,{p,record}){
 return m.plotId===p[0]&&m.floors.length===record[3].length&&
   m.footprint.length===record[0].length&&m.footprint.every(([x,z],i)=>hypot(x-record[0][i][0],z-record[0][i][1])<1e-5)&&
   Math.abs(m.pitch-p[11])<.05;
}
// Placement, palette, object spans and row-merged slabs taken
// from the original cabinet scene. Emit the original instance stride.
export function voxelRuns(model,{interior=false,level=0,storage=false,contents=false,pins=[],stair=null}={}){
 const {p,record,lib}=model;
 const [P,fronts,extra,layers,rooms]=record,colors={'@':p[5][0],'+':p[5][1],'#':p[5][2],'%':p[5][3]};
 let batch=[];
 function box(x,y,z,w,h,d,ca,sa,tint,mat,cut,bx=0,by=0,bz=0){
  const col=typeof tint==='string'?parseInt(tint,16):tint;
  batch.push(x,y,z,w,h,d,(col>>16&255)/255,(col>>8&255)/255,(col&255)/255,ca,sa,mat,cut,bx,by,bz);
 }
 function paste(k,x,y,z,w,h,d,a,tag,color){
  const from=batch.length;
  let [sx,sy,sz,parts]=lib[k],ca=cos(a),sa=sin(a);
 // Earlier catalogues have a full wooden slab behind both panes.
 if(k==='door'&&parts[0][4]===110){
  const rim=(x,y,w,h)=>[x,y,0,w,h,7,'@',2];
  parts=[rim(0,32.75,79,65.5),rim(0,105.25,79,9.5),rim(-34.5,83,10,35),rim(34.5,83,10,35),...parts.slice(1)];
 }
  const X=w/sx/unit,Y=h/sy/unit,Z=d/sz/unit;
  for(const [i,v,depth,wx,hy,dz,t,m] of parts){
   const l=round((i-wx*.5)*X),b=round((v-hy*.5)*Y),back=round((depth-dz*.5)*Z);
   const u=max(1,round((i+wx*.5)*X)-l),hh=max(1,round((v+hy*.5)*Y)-b),dd=max(1,round((depth+dz*.5)*Z)-back);
   // The original display model includes a single giant grass slab
   // and its foundation per garden. The playable terrain owns both.
   if(k==='surreyGarden'&&u*unit>16&&dd*unit>34&&hh*unit<.6)continue;
   const dx=(l+u*.5)*unit,dy=(b+hh*.5)*unit,off=(back+dd*.5)*unit;
   box(x+ca*dx-sa*off,y+dy,z+sa*dx+ca*off,u*unit,hh*unit,dd*unit,ca,sa,t==='*'?color||colors['@']:colors[t]||t,m,tag,dx,dy,off);
  }
  globalThis.V7Kit?.pin(pins,from,batch.length,k,x,y,z,w,h,d,a,tag);
  if(k==='door'&&tag===1){
   const c=Math.cos(a),s=Math.sin(a),u=w*.5+.52,r=-.24;
   const X=x+c*u-s*r,Z=z+s*u+c*r;
   box(X,y+2.16,Z,.31,.47,.12,c,s,'c69d5b',7,tag);
   box(X+s*.1,y+2.19,Z-c*.1,.12,.19,.1,c,s,'fff2cc',3,tag);
   globalThis.V7Kit?.pin(pins,batch.length-16,batch.length,'switch',X,y+2,Z,.3,.4,.2,a,tag);
  }
 }
 function assemble(groups){
  for(const [x,z,a,tag,base,source] of groups){
  let objects=source;
  // Enlarge the existing portal, preserving the survey centre and endpoints.
  const gate=tag===2?source.find(([k,i,j,r,w,h])=>k==='wood'&&j>80&&h<=6&&w>35):tag===1&&source.find(o=>o[0]==='door');
  if(gate){
   const mid=gate[1],old=gate[4]-(tag===2?5:0),top=tag===2?gate[2]:gate[5];
   const panels=source.filter(o=>['wall','stucco'].includes(o[0])&&o[2]===0);
   let half=48;
   for(const side of [-1,1]){
    const edge=Math.max(0,...panels.map(o=>side*(o[1]-mid)+o[4]/2));
    half=Math.min(half,Math.max(old/2,edge-1.5));
   }
   const grow=half-old/2;
   objects=source.map(o=>{
    let [k,i,j,r,w,h,d,c]=o;
    const u=i-mid,sign=Math.sign(u);
    if(o===gate){w+=2*grow;if(tag===2)j=122;else h=122}
    else if(j===top&&Math.abs(u)<2){j=122;w+=2*grow;h=Math.max(1,h+top-j)}
    else if(Math.abs(u)>=old/2-4&&Math.abs(u)-w/2<half+1&&j<122){
     if(w>18||k==='wall'||k==='stucco'){
      const trim=Math.max(0,half-Math.abs(u)+w/2);
      i+=sign*trim/2;w-=trim
     }else i+=sign*grow;
     if(k==='wood'&&h===top)h=122
    }
    return [k,i,j,r,w,h,d,c]
   }).filter(o=>o[4]>=1)
  }
   const ca=cos(a),sa=sin(a);
   if(tag===2){
    for(const [key,i,j,r,w,h] of objects)if(key==='wood'&&j>80&&h<=6&&w>35){
     paste('door',(x+i*ca)*unit,0,(z+i*sa)*unit,(w-5)*unit,j*unit,.24,a,2);
    }
   }
   for(const [k,i,j,r,w,h,d,c,turn=0] of objects){
    const y=interior?j:j+base;
    if(!interior&&k==='curtains')continue;
    if(interior&&tag===1&&k!=='door'&&(r*unit>.29||k.startsWith('flor')||k.startsWith('awning')))continue;
    if(stair&&k==='obj:Ascensor')continue;
    paste(k,(x+i*ca-r*sa)*unit,y*unit,(z+i*sa+r*ca)*unit,w*unit,h*unit,d*unit,a+turn,tag,c);
   }
  }
 }
 const xs=P.map(t=>t[0]),zs=P.map(t=>t[1]),cx=(min(...xs)+max(...xs))*.5,cz=(min(...zs)+max(...zs))*.5;
 function slab(y,h,col,mat,layer=0,shrink=1){
  const points=P.map(([x,z])=>[round((cx+(x-cx)*shrink)/unit),round((cz+(z-cz)*shrink)/unit)]),zz=points.map(t=>t[1]),end=max(...zz);
  let prev=new Map();
  for(let row=min(...zz);row<end;row++){
   const z=row+.5,xs=[];
   for(let j=0;j<points.length;j++){
    const [x,a]=points[j],[u,b]=points[(j+1)%points.length];
    if((a>z)!==(b>z))xs.push(round(x+(u-x)*(z-a)/(b-a)));
   }
   xs.sort((a,b)=>a-b);const next=new Map();
   if(stair&&level>0&&Math.abs(z*unit-stair.z)<stair.r){
    const dx=Math.sqrt(stair.r**2-(z*unit-stair.z)**2);
    const left=round((stair.x-dx)/unit),right=round((stair.x+dx)/unit);
    const i=xs.findIndex((v,i)=>!(i%2)&&v<=left&&xs[i+1]>=right);
    if(i>=0)xs.splice(i+1,0,left,right);
   }
   for(let j=0;j<xs.length;j+=2){
    const x=xs[j],w=xs[j+1]-x;if(w<=0)continue;
    const k=x+':'+w;let l=prev.get(k);
    if(l!==undefined){batch[l+5]+=unit;batch[l+2]+=unit*.5;batch[l+15]+=unit*.5}
    else{l=batch.length;box((x+w*.5)*unit,y+h/2,z*unit,w*unit,h,unit,1,0,col,mat,0,(x+w*.5)*unit,layer,z*unit)}
    next.set(k,l);
   }prev=next;
  }
 }
 if(interior){
  const [walls,muebles]=layers[level];slab(-.49,.49,'b38155',2);
  assemble(walls);assemble(contents?muebles:storage?muebles.slice(1):muebles.slice(0,1));
 }else{
  const y=p[8]*p[11],clock=p[1]==='Torre del reloj',cap=p[6]-y,h=clock?8.62:min(cap,3.33);
  slab(-.49,.5,'7c6d5f',9);
  for(const [walls] of layers)assemble(walls.filter(g=>g[3]===1));
  assemble(fronts);assemble(extra);
  if(clock)slab(y+8.28,.35,colors['%'],8);
  else{
   slab(y-.06,.47,colors['%'],8);
   const n=min(17,max(1,round((h-.4)/.16)));
   if(h>.42&&!p[1].startsWith('Templo de Londres'))for(let i=0;i<n;i++)slab(y+.4+i*(h-.4)/n,(h-.4)/n+.012,colors['%'],8,i,1-(i+1)/n*[.14,.23,.31,.08][p[13]]);
  }
 }
 return new Float32Array(batch);
}
