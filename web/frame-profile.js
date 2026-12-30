// Optional wall-clock phase timings. Browser/GPU presentation and asynchronous
// shader compilation are not GPU timer queries. Off unless ?fps=1.
export function frameProfile(now=()=>performance.now()){
 let start=0,last=0,frames=0,sums={},maxima={},begun=false;
 function begin(){start=last=now();begun=true}
 function mark(name){
   if(!begun)return;
   const t=now(),ms=t-last;last=t;
   sums[name]=(sums[name]||0)+ms;maxima[name]=Math.max(maxima[name]||0,ms);
 }
 function end(){
   if(!begun)return;
   const end=now();mark('submission and rendering');
   const ms=end-start;sums.total=(sums.total||0)+ms;maxima.total=Math.max(maxima.total||0,ms);
   frames++;begun=false;
 }
 function sample(){
   const phases=Object.fromEntries(Object.entries(sums).map(([key,ms])=>[key,{
      meanMs:Math.round(ms/Math.max(1,frames)*100)/100,maxMs:Math.round(maxima[key]*100)/100
   }]));
   const snapshot={frames,phases};frames=0;sums={};maxima={};return snapshot;
 }
 return {begin,mark,end,sample};
}
