export async function download(path){
 const res=await fetch(globalThis.HD_FILES?.[path]??'./'+path);
 if(!res.ok)throw Error('No se pudo abrir '+path);
 return res.body;
}

// A gzip stream holds the mesh table, 9-byte vertices, delta-coded
// triangle indices and (in the valley) the rest positions of the trees.
export async function readChart(path,city,read){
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
export function ground({points:p,indices:idx}){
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
