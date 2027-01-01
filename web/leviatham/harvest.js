import {drop,plantLoot} from '../items/yields.js';
import {carve,cutPlant,journal,notch,plantContact,splitWood} from '../combat/carve.js';
import {timber,advanceWood,attachCanopy,crushLeaves,kickWood} from '../flora/timber.js';
import {corners,faces} from '../blocks.js';

const {abs,cos,sin,floor,hypot}=Math;
const cell=(x,z)=>floor(x/8)*1024+floor(z/8);
const rgb=([r,g,b])=>[r,g,b].reduce((n,v)=>n*256+Math.min(255,Math.round(v*255)),0);
const vertical=[1,0,0,0,1,0,0,0,1];

// Box axes are along the chart's X, Z, Y. Retain that order until upload.
function frame(a){
 const log=a.log;
 if(!log)return vertical;
 const [u,v,w]=log.b.map((x,i)=>(x-log.a[i])/log.length);
 const c=cos(log.heading),s=sin(log.heading),d=u*c+v*s;
 const n=hypot(w,d)||1;
 const x=w*c/n,y=w*s/n,z=-d/n;
 return log.basis=[x,y,z,v*z-w*y,w*x-u*z,u*y-v*x,u,v,w];
}
function local(a,x,y,z){
 const m=a.basis,c=cos(a.angle),s=sin(a.angle);
 const d=x-a.x,e=z-a.z,h=y-a.y;
 const u=m[0]*d+m[1]*e+m[2]*h,v=m[3]*d+m[4]*e+m[5]*h;
 return [(u*c+v*s)/a.size,(v*c-u*s)/a.size,(m[6]*d+m[7]*e+m[8]*h)/a.size];
}
function parts(){
 const points=corners(0,0,0,1,1,1).flatMap(p=>[...p,1,1,1,36,0,0,0,0]);
 const indices=faces.flatMap(([a,b,c,d])=>[a,b,c,a,c,d]);
 return {name:'Cortes del lomo',x:7200,reach:7200,fragments:true,instances:0,revision:0,
   mesh:{points:new Float32Array(points),indices:new Uint32Array(indices)},roots:new Float32Array(14*16384)};
}
function submit(p,a){
 const m=a.basis,c=cos(a.angle),s=sin(a.angle),h=a.size;
 for(const b of a.boxes){
   if(p.instances*14>=p.roots.length)break;
   const u=(c*b[0]-s*b[1])*h,v=(s*b[0]+c*b[1])*h,t=b[2]*h;
   p.roots.set([a.x+u*m[0]+v*m[3]+t*m[6],a.y+u*m[2]+v*m[5]+t*m[8],
     a.z+u*m[1]+v*m[4]+t*m[7],rgb(b[8]),a.angle,-1,a.log?.heading||0,0,
     b[3]*h,b[4]*h,b[5]*h,m[6],m[8],m[7]],p.instances++*14);
 }
}

// Voxel colonies use eight indexed corners per block, basalt six quads.
// Convert once per species, including sideways growth under the ribs.
function reefBoxes(p,side){
 const boxes=[],v=p.mesh.points,n=p.rock?24:8;
 for(let k=0;k<v.length;k+=n*11){
   const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
   for(let i=k;i<k+n*11;i+=11){
     const pt=side?[v[i],v[i+1],-v[i+2]]:[v[i],v[i+2],v[i+1]];
     for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],pt[j]);hi[j]=Math.max(hi[j],pt[j])}
   }
   boxes.push([...lo.map((l,j)=>(l+hi[j])/2),...lo.map((l,j)=>hi[j]-l),0,1,v.slice(k+3,k+6)]);
 }
 return boxes;
}

export function harvest(chart,meadow){
 const edits=journal('dorsal'),batch=parts(),logs=[],changed=new Set();
 const slots=new Map(),cells=new Map();
 const {trees,distant,herbs,grass,thickets}=meadow;
 const groups=[...trees,...distant,...herbs,...thickets,grass,...chart.reef];
 let generation,dirty=false,pending=false,depthBand;
 function restore(){
   // The plant buffers can move every 16 m. Bucket packed indices only,
   // materialising colliders solely on a query or a saved edit.
   changed.clear();slots.clear();cells.clear();
   const touched=new Set();
   for(const id of edits.keys()){
     const [,x,z]=id.split('/');
     touched.add(cell(+x,+z));
   }
   for(const p of groups){
     const tree=trees.includes(p)||distant.includes(p),reef=p.name==='lakeReef';
     const type=tree?'t':reef?'r'+chart.reef.indexOf(p):p===grass?'g':'h';
     const v=p.roots,bins=new Map();
     slots.set(p,{tree,reef,type,bins,cache:new Map()});
     for(let i=0;i<(p.instances??v.length/6)*6;i+=6){
       const key=cell(v[i],v[i+2]);
       let bin=bins.get(key);
       if(!bin){
         bins.set(key,bin=[]);
         let groups=cells.get(key);
         if(!groups)cells.set(key,groups=[]);
         groups.push({p,bin,reef});
       }
       bin.push(i);
       if(!touched.has(key))continue;
       const a=read(p,i),mark=edits.get(address(a));
       if(!mark)continue;
       a.mark=mark;v[i+3]=-a.size;
       if(mark.gone)continue;
       let boxes=solids(a);
       for(const cut of mark.cuts)boxes=carve(boxes,cut);
       a.boxes=mark.stump==null?boxes:splitWood(boxes,mark.stump).stump;
       changed.add(a);
     }
     if(reef)p.change=(p.change||0)+1;
   }
   dirty=true;
 }
 function read(p,i){
   const {cache,tree,reef,type}=slots.get(p);
   let a=cache.get(i);
   if(!a){
     const v=p.roots;
     a={p,i,x:v[i],y:v[i+1],z:v[i+2],size:abs(v[i+3]),angle:v[i+4],basis:vertical,tree,reef,type};
     cache.set(i,a);
   }
   return a;
 }
 function address(a){
   return a.id??=a.type+'/'+a.x+'/'+a.z+(a.reef?'/'+a.y:'');
 }
 function solids(a){
   if(!a.reef)return a.p.mesh.solids;
   const side=a.p.roots[a.i+5]<-1.5;
   return a.p[side?'wallBoxes':'floorBoxes']??=reefBoxes(a.p,side);
 }
 function fall(a,trunk,z,velocity){
   if(!trunk.some(b=>b[9]))return;
   const h=a.size,angle=a.angle,y=a.y+z*h;
   const log=timber({z:y,radius:h*.04,height:h*(1-z)},angle,[velocity[0],-velocity[1],velocity[2]]);
   log.height=h;log.boxes=trunk;
   attachCanopy(log,trunk,h);
   if(logs.length>=8)logs.shift();
   logs.push({log,x:a.x,y,z:a.z,startX:a.x,startZ:a.z,size:h,angle,basis:vertical,boxes:trunk,
     tree:true,time:0,ground:(u,v)=>chart.elevation(a.x+u,a.z+v)||a.y});
 }
 function update(dt,q){
   if(generation!==meadow.generation){
     generation=meadow.generation;
     if(edits.size)restore();
     else{slots.clear();cells.clear()}
   }
   if(pending){edits.flush();pending=false}
   const band=floor((q?.y||0)/32);
   if(depthBand!==band){depthBand=band;dirty=true}
   for(let i=logs.length-1;i>=0;i--){
     const a=logs[i],l=a.log;
     a.time+=dt;
     if(a.time>35){logs.splice(i,1);dirty=true;continue}
     if(l.still>.65&&a.time<30)continue;
     advanceWood(l,dt,a.ground);
     a.basis=frame(a);a.angle=l.angle+l.roll-l.heading;
     a.x=a.startX+l.a[0];a.y=l.a[2]-Math.max(0,a.time-30)*.8;a.z=a.startZ+l.a[1];
     if(l.crown&&l.basis[8]<.88){
       const rest=l.angle;l.angle=a.angle;crushLeaves(l,a.ground);l.angle=rest;
     }
     a.boxes=l.boxes;dirty=true;
   }
   if(!dirty)return;
   dirty=false;batch.instances=0;batch.revision++;
   for(const a of logs)submit(batch,a);
   for(const a of changed)if(q&&hypot(a.x-q.x,a.z-q.z,a.y-q.y)<150)submit(batch,a);
 }
 function candidates(x,y,z,r){
   if(!slots.size)restore();
   const out=logs.slice();
   for(let i=floor((x-r-15)/8);i<=floor((x+r+15)/8);i++)
   for(let j=floor((z-r-15)/8);j<=floor((z+r+15)/8);j++){
     for(const {p,bin,reef} of cells.get(i*1024+j)||[]){
       const v=p.roots;
       for(const k of bin){
         const d=abs(v[k+3])*(reef?7:1.65)+r;
         if(abs(v[k]-x)>d||abs(v[k+2]-z)>d||abs(v[k+1]-y)>d)continue;
         const a=read(p,k);
         if(!a.mark?.gone)out.push(a);
       }
     }
   }
   return out;
 }
 function strike(list,x,y,z,r,weapon,origin,v){
   let soft;
   for(const a of list){
     const reach=a.size*(a.reef?7:1.6)+r;
     if(a.mark?.gone||abs(a.y-y)>reach||abs(a.x-x)>reach||abs(a.z-z)>reach)continue;
     let solid;
     const at=local(a,x,y,z),rr=r/a.size;
     if(a.p===grass){
       if(at[2]<-rr||at[2]>.72+rr||hypot(at[0]-.09,at[1]-.05)>.26+rr)continue;
       drop({x,y:-z,z:y},'coin',1,'deck-grass');drop({x,y:-z,z:y},'grass',1,'deck-grass');
       a.mark={gone:true};soft='leaf';
     }else{
       const original=a.log?a.boxes:solids(a),boxes=a.boxes??original;
       const hit=plantContact(boxes,at,rr);
       if(!hit)continue;
       const leaf=!!hit.box[6],q={x,y:-z,z:y};
       if(a.reef){drop(q,'coin',1,address(a));drop(q,'stone',1,'deck-reef')}
       else if(herbs.includes(a.p)){drop(q,'coin',1,address(a));drop(q,'flower',1,address(a))}
       else plantLoot(q,undefined,a.tree,leaf,address(a));
       if(a.log){
         kickWood(a.log,Math.max(0,Math.min(1,at[2])),[v[0],-v[1],v[2]]);
         a.boxes=a.log.boxes=carve(boxes,notch(hit.at,a.size,weapon,leaf));dirty=true;
         if(!leaf)return 'wood';
         soft='leaf';continue;
       }
       const mark=a.mark??={cuts:[]};
       const cut=cutPlant(boxes,original,hit,a.size,weapon,local(a,origin.x,origin.z,-origin.y),a.tree,mark);
       if(cut.trunk)fall(a,cut.trunk,cut.z,v);
       a.boxes=cut.rest;mark.gone=!a.boxes.length;
       if(!mark.gone)changed.add(a);
       if(leaf)soft='leaf';
       else solid=a.reef?'stone':a.tree?'wood':'plant';
     }
     a.p.roots[a.i+3]=-a.size;
     if(a.reef)a.p.change=(a.p.change||0)+1;
     else a.p.revision++;
     edits.save(address(a),a.mark,true);pending=dirty=true;
     if(solid)return solid;
   }
   return soft;
 }
 function dig(x,z,amount){
   drop({x,y:-z,z:chart.elevation(x,z)},'stone',1,'deck-soil');
   chart.soil.dig(x,z,amount);meadow.terrain.excavate(x,z);
   for(const a of candidates(x,chart.elevation(x,z),z,1)){
     if(a.log||a.reef||hypot(a.x-x,a.z-z)>1)continue;
     a.y=a.p.roots[a.i+1]=chart.elevation(a.x,a.z)-(a.tree?.18:a.p===grass?.032:.024);
     a.p.revision++;
   }
   dirty=true;
 }
 return {batch,logs,update,candidates,strike,dig};
}
