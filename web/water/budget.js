// Frame intervals include rendering and presentation. Adapt once per window,
// with hysteresis so a single stall cannot switch the detail level.
export function frameBudget(){
 const stats={target:120,fps:0,p95:0,peak:0,level:0}
 const samples=new Float32Array(256)
 let last,count=0,total=0,good=0
 function update(t,near){
   const dt=t-last;last=t
   if(!near||dt>500||!(dt>0)){
     count=total=good=0
     if(!near)stats.level=0
     return stats.level
   }
   samples[count++]=dt;total+=dt
   if(total>=900||count===samples.length){
     samples.subarray(0,count).sort()
     stats.p95=samples[Math.ceil(count*.95)-1]
     stats.peak=samples[count-1]
     stats.fps=1000*count/total
     const median=samples[count>>1],target=1000/stats.target
     if(median>target*1.34){
       stats.level=Math.max(stats.level,median>target*2.6?2:1)
       good=0
     }else if(++good>=3){stats.level=Math.max(0,stats.level-1);good=0}
     if(stats.level===2&&median>target*1.34&&median<target*2.2)stats.level=1
     count=total=0
   }
   return stats.level
 }
 return {update,stats}
}
