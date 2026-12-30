// Surface nets as in the coast viewer, with sparse keys instead of a fixed
// valley. ENU parcels may travel kilometres during a breach. Never scan the
// empty space between jets. Only the worker owns these temporary volumes.
export function reconstruct(){
 const X=1,Y=65536,Z=Y*Y,unit=32,threshold=.46
 const corners=[0,X,Y,X+Y,Z,X+Z,Y+Z,X+Y+Z],axes=[X,Y,Z]
 const edges=[]
 for(let d=0;d<3;d++)for(let i=0;i<8;i++)if(!(i&(1<<d)))edges.push(i,i+(1<<d),d)
 const density=new Map(),ids=new Map(),values=new Float32Array(8)
 const points=new Float32Array(110000*3),indices=new Uint32Array(660000)
 let count,n
 function vertex(k){
   const id=ids.get(k)
   if(id!==undefined)return id
   let x=0,y=0,z=0,hits=0
   for(let i=0;i<8;i++)values[i]=density.get(k+corners[i])||0
   for(let i=0;i<36;i+=3){
     const a=edges[i],b=edges[i+1],p=values[a],q=values[b]
     if((p>=threshold)===(q>=threshold))continue
     const s=(p-threshold)/(p-q),d=edges[i+2]
     x+=(a&1)+(d===0?s:0);y+=((a>>1)&1)+(d===1?s:0);z+=(a>>2)+(d===2?s:0);hits++
   }
   points[count*3]=unit*((k%Y)-32768+x/hits)
   points[count*3+1]=unit*((Math.floor(k/Y)%Y)-32768+y/hits)
   points[count*3+2]=unit*(Math.floor(k/Z)-32768+z/hits)
   ids.set(k,count)
   return count++
 }
 function face(k,u,v){
   const a=vertex(k),b=vertex(k-u),c=vertex(k-u-v),d=vertex(k-v)
   indices[n++]=a;indices[n++]=b;indices[n++]=c;indices[n++]=a;indices[n++]=c;indices[n++]=d
 }
 return (a,freeIndex,end)=>{
   count=n=0;density.clear();ids.clear()
   for(let j=0;j<end;j+=5){
     if(a[j+4]<0)continue
     const x=a[j]/unit+32768,y=a[j+1]/unit+32768,z=a[j+2]/unit+32768
     const r=j>=freeIndex?2.47:1.76,h=j>=freeIndex?4.2:r
     for(let k=Math.ceil(z-h);k<=z+h;k++)for(let l=Math.ceil(y-r);l<=y+r;l++){
       const f=1-((k-z)/h)**2-((l-y)/r)**2
       if(f<=0)continue
       for(let i=Math.ceil(x-r);i<=x+r;i++){
         const d=f-((i-x)/r)**2
         if(d<=0)continue
         const key=i+l*Y+k*Z
         density.set(key,(density.get(key)||0)+d*d*d)
       }
     }
   }
   for(const [k,v] of density){
     if(v<threshold)continue
     if(count>109970||n>659950)return null
     for(let i=0;i<3;i++){
       const axis=axes[i],u=axes[(i+1)%3],w=axes[(i+2)%3]
       if(!(density.get(k+axis)>=threshold))face(k,u,w)
       if(!(density.get(k-axis)>=threshold))face(k-axis,w,u)
     }
   }
   return {points:points.slice(0,count*3),indices:indices.slice(0,n)}
 }
}
export function meshStream(){
 let worker,ready,busy=false,stamp=-Infinity
 function stop(){worker?.terminate();worker=null;ready=null}
 if(typeof Worker!=='undefined')try{
   const url=URL.createObjectURL(new Blob(['const mesh=('+reconstruct.toString()+')();onmessage=({data:d})=>{const m=mesh(d.p,d.start,d.end);postMessage({m,t:d.t},m?[m.points.buffer,m.indices.buffer]:[])}'],{type:'text/javascript'}))
   worker=new Worker(url);URL.revokeObjectURL(url)
   worker.onmessage=e=>{busy=false;ready=e.data}
   worker.onerror=stop
 }catch{stop()}
 return {stop,get pending(){return !!worker&&busy},update(data,deck,t){
   if(!worker)return null
   if(!busy&&stamp!==t&&deck.end>0){
     const p=data.slice(0,deck.end)
     worker.postMessage({p,t,start:deck.freeIndex,end:deck.end},[p.buffer])
     stamp=t;busy=true
   }
   const res=ready;ready=null
   return res
 }}
}
