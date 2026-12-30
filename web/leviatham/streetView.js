// Render selection only. Physics, traffic and the exterior view keep the
// complete chart. No regrouping while the island moves through the world.
import {streetFrame,courseVector} from './footing.js';

export function streetView(C,boss,frame){
 const V=C.Cartesian3,sphere=new C.BoundingSphere();
 return (x,y,z,r)=>{
   const point=streetFrame(boss.spine,x,y,z).pos;
   V.fromArray(courseVector(boss.pose,point),0,sphere.center);
   C.Matrix4.multiplyByPoint(boss.chart,sphere.center,sphere.center);
   sphere.radius=r;
   return frame.cullingVolume.computeVisibility(sphere)!==C.Intersect.OUTSIDE;
 };
}

// Reorder once by neighbourhood. The full index buffer is also used for
// the exterior and shadow. A visible run needs just one indexed draw.
export function districts(mesh){
 const {points,indices}=mesh,tiles=new Map();
 for(let i=0;i<indices.length;i+=3){
   const a=indices[i]*11,key=Math.floor(points[a]/280)*128+Math.floor(points[a+2]/280);
   let tile=tiles.get(key);
   if(!tile){
     tile={indices:[],low:[Infinity,Infinity,Infinity],high:[-Infinity,-Infinity,-Infinity]};
     tiles.set(key,tile);
   }
   for(let k=i;k<i+3;k++){
     const index=indices[k];
     tile.indices.push(index);
     for(let j=0;j<3;j++){
       const v=points[index*11+j];
       tile.low[j]=Math.min(tile.low[j],v);tile.high[j]=Math.max(tile.high[j],v);
     }
   }
 }
 let offset=0;
 return [...tiles.values()].map(tile=>{
   const {indices:chunk,low,high}=tile,count=chunk.length;
   indices.set(chunk,offset);
   const center=low.map((x,i)=>(x+high[i])/2);
   const radius=24+.66*Math.hypot(...low.map((x,i)=>high[i]-x));
   const part={offset,count,center,radius};
   offset+=count;
   return part;
 });
}
export function visibleDistricts(tiles,visible,submit){
 let offset=0,count=0;
 for(const tile of tiles){
   if(visible(...tile.center,tile.radius)){
     if(!count)offset=tile.offset;
     count+=tile.count;
   }else if(count){submit(offset,count);count=0}
 }
 if(count)submit(offset,count);
}

// A static grid avoids scanning all the lamp posts and shop details per frame.
export function streetBlocks(data,reach){
 const bins=new Map();
 for(let i=0;i<data.length;i+=19){
   const x=Math.floor(data[i]/96),z=Math.floor(data[i+2]/96),key=x*1024+z;
   if(!bins.has(key))bins.set(key,{x:(x+.5)*96,z:(z+.5)*96,items:[]});
   bins.get(key).items.push(i);
 }
 const packed=new Float32Array(data.length);
 let lastX=Infinity,lastZ=Infinity;
 return (q,upload)=>{
   if((q.x-lastX)**2+(q.z-lastZ)**2<24**2)return;
   lastX=q.x;lastZ=q.z;
   let n=0;
   for(const bin of bins.values()){
     if((bin.x-q.x)**2+(bin.z-q.z)**2>(reach+70)**2)continue;
     for(const i of bin.items)for(let j=i;j<i+19;j++)packed[n++]=data[j];
   }
   upload(packed.subarray(0,n));
 };
}

export function localPlants(p,q,output){
 const tree=p.name==='trees',near=tree&&p.from?185:0;
 const far=near?1380:tree?185:p.name==='grass'?92:125;
 const a=p.roots;
 let n=0;
 for(let i=0;i<a.length;i+=6){
   const r=(a[i]-q.x)**2+(a[i+2]-q.z)**2;
   if(r<near*near||r>=far*far)continue;
   for(let k=i;k<i+6;k++)output[n++]=a[k];
 }
 return n/6;
}

// Cull contiguous blocks of the instance stream in the moving chart. No
// per-root test in the frame loop and no edits to world/collision data.
// Conservative margins cover the bent spine, plant sway and blade cards.
export function meadowView(p){
 const {roots,mesh}=p;
 const rock=mesh.points[6]===35;
 let extent=0;
 for(let i=0;i<mesh.points.length;i+=11)
   extent=Math.max(extent,Math.hypot(mesh.points[i],mesh.points[i+1],mesh.points[i+2]));
 const spread=rock?extent:extent*1.5+.2;
 const data=new Float32Array(roots.length),parts=[];
 let revision=-1,count=0;
 function rebuild(){
   parts.length=0;
   for(let begin=0;begin<p.instances*6;begin+=256*6){
     const end=Math.min(begin+256*6,p.instances*6);
     let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
     for(let k=begin;k<end;k+=6){
       const x=roots[k],y=roots[k+1],z=roots[k+2],size=Math.abs(roots[k+3]),r=rock?spread:spread*size;
       x0=Math.min(x0,x-r);x1=Math.max(x1,x+r);
       z0=Math.min(z0,z-r);z1=Math.max(z1,z+r);
       y0=Math.min(y0,y-(rock?size:r));y1=Math.max(y1,y+(rock?0:r));
     }
     parts.push({begin,end,x:(x0+x1)*.5,y:(y0+y1)*.5,z:(z0+z1)*.5,
       r:12+.85*Math.hypot(x1-x0,y1-y0,z1-z0),seen:undefined});
   }
 }
 return {
   data,get count(){return count},
   update(visible){
     let changed=revision!==p.revision;
     if(changed){revision=p.revision;rebuild()}
     for(const a of parts){
       const seen=!visible||visible(a.x,a.y,a.z,a.r);
       if(seen!==a.seen){a.seen=seen;changed=true}
     }
     if(!changed)return false;
     let n=0;
     for(const a of parts)if(a.seen){data.set(roots.subarray(a.begin,a.end),n);n+=a.end-a.begin}
     count=n/6;
     return true;
   }
 };
}
