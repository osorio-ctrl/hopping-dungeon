import {gameStore} from '../saves.js';
// Sparse depths on the half-metre survey. Height, walking and the near
// renderer read the same profile. Never write into Earth or the SPH bed.
const key='hd.dorsal.soil.1',id=(i,j)=>i*16384+j;
export function excavation(){
 let depths=new Map();
 try{depths=new Map(JSON.parse(gameStore().getItem(key)||'[]'))}catch{}
 function depth(x,z){
   return depths.size?depths.get(id(Math.floor(2*x),Math.floor(2*z)))||0:0;
 }
 function dig(x,z,amount){
   for(let i=Math.floor(2*x)-2;i<=Math.floor(2*x)+2;i++)
   for(let j=Math.floor(2*z)-2;j<=Math.floor(2*z)+2;j++){
     const t=1-((i*.5+.25-x)**2+(j*.5+.25-z)**2)/.81;
     if(t<=0)continue;
     const k=id(i,j);
     depths.set(k,Math.min(8,(depths.get(k)||0)+amount*t*t));
   }
   try{gameStore().setItem(key,JSON.stringify([...depths]))}catch{}
 }
 return {depth,dig};
}
