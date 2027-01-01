// Render selection only. Physics, traffic and the exterior view keep the
// complete chart. No regrouping while the island moves through the world.


export function streetView(C,boss,frame){
 const V=C.Cartesian3,sphere=new C.BoundingSphere(),s=boss.spine;
 const {heading,pitch}=boss.pose;
 const a=Math.sin(heading),b=Math.cos(heading),c=Math.cos(pitch),d=Math.sin(pitch);
 // Same basis and interpolation as streetFrame/courseVector. Reuse all
 // temporaries for the thousands of bounds tested against this camera.
 const X=new V(),Y=new V(),Z=new V(),p=new V();
 function mix(i,f,out){
   out.x=s[i]*(1-f)+s[i+16]*f;out.y=s[i+1]*(1-f)+s[i+17]*f;out.z=s[i+2]*(1-f)+s[i+18]*f;
 }
 return (x,y,z,r)=>{
   const n=Math.max(0,Math.min(71,Math.floor(x/200))),f=x/200-n,i=n*16;
   mix(i,f,X);mix(i+4,f,Y);mix(i+12,f,p);
   if(!V.magnitudeSquared(X))return true;
   V.normalize(X,X);V.cross(X,Y,Z);
   if(!V.magnitudeSquared(Z))return true;
   V.normalize(Z,Z);V.cross(Z,X,Y);
   const u=p.x+Y.x*y+Z.x*z,v=p.y+Y.y*y+Z.y*z,w=p.z+Y.z*y+Z.z*z;
   const back=u*c+v*d;
   V.fromElements(-a*back-b*w,-b*back+a*w,v*c-u*d,sphere.center);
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
export function meadowView(p,caps=null){
 const {roots,mesh}=p;
 const rock=mesh.points[6]===35;
 let extent=0;
 for(let i=0;i<mesh.points.length;i+=11)
   extent=Math.max(extent,Math.hypot(mesh.points[i],mesh.points[i+1],mesh.points[i+2]));
 const spread=rock?extent:extent*1.5+.2;
 // The terrain generator writes full 16 m tiles in row order. Keep all
 // boundary walls, steps and holes. A column surrounded on all four
 // sides by coincident columns needs only its top and bottom.
 const width=caps?Math.round(16/(2*Math.abs(mesh.points[0]))):0;
 let capCount=0;
 // Worker tiles have already sealed every boundary. If all four
 // neighbouring treads meet this one, only the top can be visible.
 let topOnly=false;
 function enclosed(k){
   const n=k/6,i=n%width,j=Math.floor(n/width)%width;
   if(topOnly&&roots[k+3]<=.26001&&Number.isInteger(roots[k+1]*4)){
     // Quarter metre steps have at least .33 m of side wall, except
     // at foundations. Keep all non-quantized joins and tile edges.
     if(i&&j&&i!==width-1&&j!==width-1&&
       [k-5,k+7,k+1-6*width,k+1+6*width].every(t=>roots[t]>=roots[k+1]))return true;
   }
   if(!i||!j||i===width-1||j===width-1)return false;
   const y=roots[k+1],h=roots[k+3],row=width*6;
   return roots[k-5]===y&&roots[k+7]===y&&roots[k-row+1]===y&&roots[k+row+1]===y&&
     roots[k-3]>=h&&roots[k+9]>=h&&roots[k-row+3]>=h&&roots[k+row+3]>=h;
 }
 const data=new Float32Array(roots.length);let parts=[];
 // Reorder the render copy only. Keep the encounter, harvest and
 // collision arrays in generation order. Cap along X/Z to avoid a
 // single row spanning the entire field of view.
 let packed=new Float32Array(roots.length);
 const blades=!rock&&!mesh.solids;
 let lastX=Infinity,lastZ=Infinity;
 let revision=-1,count=0;
 function rebuild(){
   parts.length=0;
   const cells=new Map();
   const cell=rock?Math.max(8,extent*6):blades?8:24;
   for(let k=0;k<p.instances*6;k+=6){
     // A missing terrace is rejected in the vertex shader too. Remove
     // it here so empty columns cannot inflate bounds down to altitude 0.
     if(rock&&!(roots[k+3]>0))continue;
     const id=2*(Math.floor(roots[k]/cell)*65536+Math.floor(roots[k+2]/cell))+(caps&&enclosed(k)?1:0);
     let indices=cells.get(id);
     if(!indices){indices=[];cells.set(id,indices)}
     indices.push(k);
   }
   let end=0;
   for(const [id,indices] of cells){
     const begin=end;
     for(const index of indices)for(let j=0;j<6;j++)packed[end++]=roots[index+j];
     let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
     for(let k=begin;k<end;k+=6){
       const x=packed[k],y=packed[k+1],z=packed[k+2],size=Math.abs(packed[k+3]),r=rock?spread:spread*size;
       x0=Math.min(x0,x-r);x1=Math.max(x1,x+r);
       z0=Math.min(z0,z-r);z1=Math.max(z1,z+r);
       y0=Math.min(y0,y-(rock?size:r));y1=Math.max(y1,y+(rock?0:r));
     }
     parts.push({begin,end,cap:id&1,x:(x0+x1)*.5,y:(y0+y1)*.5,z:(z0+z1)*.5,
       r:2+.69*Math.hypot(x1-x0,y1-y0,z1-z0)+Math.max(0,Math.abs(x1-x0)-48)*.6,seen:undefined});
   }
 }
 return {
   snapshot(){
     topOnly=true;rebuild();const size=parts.at(-1)?.end||0;
     return {packed:packed.slice(0,size),parts};
   },
   restore(snapshot){
     packed=snapshot.packed;parts=snapshot.parts;revision=p.revision;lastX=Infinity;
   },
   data,get count(){return count},get capCount(){return capCount},
   update(visible,q){
     let changed=revision!==p.revision;
     const trim=!!q&&!rock&&q.x>0;
     if(changed){revision=p.revision;rebuild()}
     for(const a of parts){
       const seen=!visible||visible(a.x,a.y,a.z,a.r);
       if(seen!==a.seen){a.seen=seen;changed=true}
     }
     if(trim&&Math.abs(lastX-q.x)+Math.abs(lastZ-q.z)>2)changed=true;
     if(!trim&&lastX!==Infinity)changed=true;
     if(!changed)return false;
     lastX=trim?q.x:Infinity;lastZ=trim?q.z:Infinity;
     let n=0;
     capCount=0;
     for(const a of parts)if(a.seen){
       if(a.cap){caps.set(packed.subarray(a.begin,a.end),capCount*6);capCount+=(a.end-a.begin)/6;continue}
       if(!trim){data.set(packed.subarray(a.begin,a.end),n);n+=a.end-a.begin;continue}
       for(let i=a.begin;i<a.end;i+=6){
         const limit=-packed[i+5],d2=(packed[i]-q.x)**2+(packed[i+2]-q.z)**2;
         // Mirror the shader's fade with a two-metre guard band.
         if(limit>=19){
           const edge=limit>200?limit-200:limit;
           if(d2>(edge+2)**2||limit>200&&d2<16**2)continue;
         }
         for(let j=0;j<6;j++)data[n++]=packed[i+j];
       }
     }
     count=n/6;
     return true;
   }
 };
}
