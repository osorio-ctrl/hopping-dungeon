import {offset} from '../magic/coordinates.js';
const key='hd.excavation.1';
export const basins=16;
// Large impacts extend beyond the local height texture. Only these need
// vertex uniforms. Preserve old weapon marks for the terrain height field.
export function excavations(storage){
 let holes=[],pits=[],version=0,focus;
 const archive=[];
 try{
   const items=JSON.parse(storage?.getItem(key)||'[]').filter(d=>Number.isFinite(d.lon+d.lat+d.z+d.size)&&d.size>0);
   const basements=items.filter(d=>!d.depth);
   holes=items.filter(d=>d.depth>0&&Number.isFinite(d.depth));
   pits=basements.slice(-basins);
   archive.push(...basements.slice(0,-basins));
 }catch{}
 // GPU slots are a view of the journal, not its lifetime. Swap distant
 // excavations back in when the player returns to the area.
 function select(q){
   if(!q||!archive.length||focus&&Math.hypot(...offset(focus,q))<3)return;
   focus={lon:q.lon,lat:q.lat};
   const ranked=[...pits,...archive].map(d=>[d,Math.hypot(...offset(q,d))-d.size]);
   ranked.sort((a,b)=>a[1]-b[1]);
   const active=new Set(pits);
   pits.length=archive.length=0;
   let changed=false;
   for(const [d] of ranked){
     if(pits.length<basins){
       pits.push(d);if(!active.has(d))changed=true;
     }else archive.push(d);
   }
   if(changed)version++;
 }
 function save(){
   if(archive.length>1024)archive.shift();
   focus=undefined;
   version++;
   try{storage?.setItem(key,JSON.stringify([...archive,...holes,...pits]))}catch{}
 }
 function crush(q,z,size){
   if(!Number.isFinite(q.lon+q.lat+size+z)||size<=0)return;
   const d=pits.find(a=>Math.hypot(...offset(a,q))<.42*Math.max(a.size,size));
   if(d){
     if(d.size>=size*1.65)return;
     pits.splice(pits.indexOf(d),1);
     size=Math.min(size*1.65,Math.hypot(d.size,size));
   }
   pits.push({lon:q.lon,lat:q.lat,z,size});
   if(pits.length>basins)archive.push(pits.shift());
   save();
 }
 function delta(q){
   let depth=0;
   for(const d of pits){
     if(Math.abs(q.lat-d.lat)*111195>d.size)continue;
     const [x,y]=offset(d,q);
     const t=Math.max(0,1-(x*x+y*y)/(d.size*d.size));
     depth=Math.max(depth,.6*d.size*t*t*(3-2*t));
   }
   return 0-depth;
 }
 return {holes,pits,crush,delta,select,
   sandbox(){
     const previous={holes:holes.slice(),pits:pits.slice(),archive:archive.slice(),storage};
     storage=undefined;this.clear();
     return ()=>{this.clear();holes.push(...previous.holes);pits.push(...previous.pits);archive.push(...previous.archive);storage=previous.storage};
   },get version(){return version},clear(){archive.length=holes.length=pits.length=0;save()}};
}
