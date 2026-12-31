// The worker owns the solver. A single outstanding step bounds queue depth.
// Both particle sets share one transferable buffer, reused on the next step.
export const channels=['x','y','z','u','v','w','life','foam'];
export function snapshot(sims,storage){
 const length=sims.reduce((n,s)=>n+8*(s.n+s.whiteN),0);
 const data=storage?.length>=length?storage:new Float32Array(Math.max(1024,2**Math.ceil(Math.log2(length||1))));
 let at=0;
 const sizes=sims.map(s=>{
   for(const k of channels){data.set(s[k].subarray(0,s.n),at);at+=s.n}
   data.set(s.white.subarray(0,8*s.whiteN),at);at+=8*s.whiteN;
   return [s.n,s.whiteN];
 });
 return {sizes,data};
}
export function restore(sims,{sizes,data}){
 let at=0;
 sims.forEach((s,i)=>{
   [s.n,s.whiteN]=sizes[i];
   for(const k of channels){s[k].set(data.subarray(at,at+s.n));at+=s.n}
   s.white.set(data.subarray(at,at+8*s.whiteN));at+=8*s.whiteN;
 });
}
export function backgroundWater(map,jets,water,free,stats){
 if(typeof Worker==='undefined'||typeof window==='undefined')return;
 let worker,failed=false,busy=true,reply,pool,elapsed=0,owed=0;
 const stop=()=>{failed=true;worker?.terminate();stats.worker=false};
 try{
   worker=new Worker(new URL('./waterSolver.js',import.meta.url),{type:'module'});
   worker.onerror=e=>{e.preventDefault();stop()};
   worker.onmessageerror=stop;
   worker.onmessage=({data})=>{
     if(data.ready)busy=false;
     else reply=data;
   };
   const {seed,wet,roof,floorY}=map;
   worker.postMessage({init:{seed,wet,roof,floorY,jets}});
 }catch{stop();return}
 stats.worker=true;stats.snapshots=0;
 return {
   stop,
   debit(n){if(!failed)owed+=n},
   tick(dt,bones,pose,wind,hit){
     if(failed)return false;
     elapsed=Math.min(.1,elapsed+dt);
     if(reply){
       const {hits,frame,metrics,carry}=reply;
       restore([water,free],frame);pool=frame.data;
       Object.assign(stats,metrics);stats.snapshots++;
       // Jets requested after dispatch are already credited to the spray.
       // Deduct them from this snapshot. If the lake emptied during the
       // step, cancel the corresponding sea returns instead.
       const due=Math.min(water.n,owed);
       water.n-=due;
       const skip=Math.min(hits.length/2,owed-due);
       owed=due;
       for(let i=skip*2;i<hits.length;i+=2)hit(hits[i],hits[i+1]);
       stats.particles=water.n+free.n;
       stats.residual=carry;
       busy=false;reply=null;
     }
     if(!busy&&elapsed>=1/60-1e-8){
       const {z,pitch,heading,lon,lat}=pose;
       try{
         worker.postMessage({dt:elapsed,bones,pose:{z,pitch,heading,lon,lat},wind,take:owed,pool},pool?[pool.buffer]:[]);
         busy=true;pool=null;owed=0;elapsed=0;
       }catch{stop();return false}
     }
     stats.prediction=Math.min(1/30,elapsed+(stats.residual||0));
     return true;
   }
 };
}
