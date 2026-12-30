import {offset} from '../magic/coordinates.js';
const key='hd.excavation.1',unit=.28;
export const chips=24,basins=16;
// Weapon cuts are individual columns. Hull impacts remove progressively
// deeper terraces across many terrain cells, limited by penetration energy.
export function excavations(storage){
 let holes=[],pits=[],version=0,focus;
 const archive=[];
 try{
   const items=JSON.parse(storage?.getItem(key)||'[]').filter(d=>Number.isFinite(d.lon+d.lat+d.z+d.size)&&d.size>0);
   const columns=items.filter(d=>d.depth>0),basements=items.filter(d=>!d.depth);
   holes=columns.slice(-chips);pits=basements.slice(-basins);
   archive.push(...columns.slice(0,-chips),...basements.slice(0,-basins));
 }catch{}
 // GPU slots are a view of the journal, not its lifetime. Swap distant
 // excavations back in when the player returns to the area.
 function select(q){
   if(!q||!archive.length||focus&&Math.hypot(...offset(focus,q))<3)return;
   focus={lon:q.lon,lat:q.lat};
   const ranked=[...holes,...pits,...archive].map(d=>[d,Math.hypot(...offset(q,d))-d.size]);
   ranked.sort((a,b)=>a[1]-b[1]);
   const active=new Set([...holes,...pits]);
   holes.length=pits.length=archive.length=0;
   let changed=false;
   for(const [d] of ranked){
     const dst=d.depth?holes:pits;
     if(dst.length<(d.depth?chips:basins)){
       dst.push(d);if(!active.has(d))changed=true;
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
 function find(q){
   for(const d of holes){
     if(Math.abs(q.lat-d.lat)*111195>unit/2)continue;
     if(Math.abs(offset(d,q)[0])<unit/2)return d;
   }
 }
 function dig(q,z,sword){
   let d=find(q);
   if(!d){
     const lat=Math.round(q.lat*111195/unit)*unit/111195;
     const width=unit/(111195*Math.max(.00001,Math.cos(lat*Math.PI/180)));
     d={lon:Math.round(q.lon/width)*width,lat,z,size:unit/2,depth:0};
   }else holes.splice(holes.indexOf(d),1);
   d.depth=Math.min(6,d.depth+(sword?unit:unit/2));
   holes.push(d);if(holes.length>chips)archive.push(holes.shift());
   save();return d;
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
     depth=Math.max(depth,Math.floor(12*(1-(x*x+y*y)/(d.size*d.size)))*d.size/20);
   }
   return 0-depth-(holes.length?find(q)?.depth||0:0);
 }
 return {holes,pits,dig,crush,delta,select,
   sandbox(){
     const previous={holes:holes.slice(),pits:pits.slice(),archive:archive.slice(),storage};
     storage=undefined;this.clear();
     return ()=>{this.clear();holes.push(...previous.holes);pits.push(...previous.pits);archive.push(...previous.archive);storage=previous.storage};
   },get version(){return version},clear(){archive.length=holes.length=pits.length=0;save()}};
}
