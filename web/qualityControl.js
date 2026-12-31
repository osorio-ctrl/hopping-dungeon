// Optional controller. Count sustained misses and allow time for buffers to
// settle. A teleport or one long task cannot trigger a resize on its own.
export function qualityControl(initial=2){
 let level=initial,start,frames=0,late=0,fast=0,pressure=0;
 return (t,ms)=>{
   if(start===undefined)start=t;
   if(ms>0&&ms<120){
     frames++;if(ms>9.5)late++;if(ms<7.4)fast++;
   }
   if(t-start>=1500){
     pressure=frames>=12&&late>frames*.72?Math.max(1,pressure+1):
       frames>=12&&fast>frames*.9?Math.min(-1,pressure-1):0;
     if(pressure>=2){level=Math.min(level+1,4);pressure=0}
     if(pressure<=-4){level=Math.max(level-1,initial);pressure=0}
     start=t;frames=late=fast=0;
   }
   return level;
 };
}
