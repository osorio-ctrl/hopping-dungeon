import {recall,cancelRecall} from './recall.js';
import {distance,shift} from '../fauna/ecology.js';
import {create,territory,size,survey} from './range.js';

const key='hopping.companions.v1';
const {sin,cos}=Math;
// Keep the same animal record alive when its native territory unloads.
// One owner per id. Never jump an animal to the flute's position.
export function companions(storage){
 const known=new Map(),travel=territory({key:'travelling',lat:0,lon:0});
 try{
   for(const a of JSON.parse(storage?.getItem(key)||'[]')){
     if(!a.dead&&a.id&&Number.isFinite(a.lon+a.lat+a.z+a.clock))known.set(a.id,a);
   }
 }catch{}
 function save(){
   try{storage?.setItem(key,JSON.stringify([...known.values()]))}catch{}
 }
 function sync(cells){
   const seen=new Set();
   for(const c of cells)for(let i=0;i<c.animals.length;i++){
     const a=c.animals[i];
     if(known.has(a.id))c.animals[i]=known.get(a.id);
     else if(a.bonded)known.set(a.id,a);
     seen.add(a.id);
   }
   travel.animals=[...known.values()].filter(a=>!seen.has(a.id)&&!a.dead);
   return travel;
 }
 function nearest(rabbit,p,list,onlyBonded=false){
   let best,d=Infinity;
   for(const a of list){
     if(a.rabbit!==rabbit||a.dead||onlyBonded&&!a.bonded)continue;
     const r=distance(p,a);
     if(r<d){d=r;best=a}
   }
   return best;
 }
 function adopt(a){
   known.set(a.id,a);a.bonded=true;a.following=true;save();
 }
 function request(rabbit,p,all,free=false,resetRoute){
   function release(a){
     cancelRecall(a);
     delete a.yieldTo;
     a.following=false;a.waitNear=a.stroking=0;a.intent='roam';
     resetRoute?.(a);
   }
   if(free){
     for(const a of known.values())if(a.rabbit===rabbit)release(a);
     save();return true;
   }
   const a=nearest(rabbit,p,known.values(),true)??(!rabbit&&nearest(false,p,all));
   if(!a)return;
   // Replace the previous call only after finding the requested species.
   // Keep its bond, but discard any cached path towards the player.
   for(const b of known.values())if(b!==a&&b.following){
     release(b);
     b.yieldTo={id:a.id,until:b.clock+45};
   }
   delete a.yieldTo;
   resetRoute?.(a);
   a.waitNear=a.stroking=0;
   if(!rabbit)recall(a,p,size(a));
   adopt(a);return a;
 }
 // Only the explicit developer shortcuts may provision a test animal.
 function demo(cells,land,p,rabbit){
   let c=cells[0];if(!c)return;
   const nearestWild=nearest(rabbit,p,cells.flatMap(c=>c.animals));
   if(nearestWild&&distance(p,nearestWild)<520)return nearestWild;
   for(let i=0;i<12;i++){
     const angle=2.4*i+(p.heading||0),r=rabbit?242:115;
     const q=shift(p,r*sin(angle),r*cos(angle)),g=land(q);
     if(!g||g.wet)continue;
     const a=create(c,q,rabbit,0,.47,2400),s=survey(a,land);
     if(!s||!s.dry)continue;
     a.z=s.h+(rabbit?0:13*size(a));
     a.refuge=q;a.heading=a.course=angle+Math.PI;a.mode='sleep';a.air=0;a.waitNear=rabbit?10:65;
     c.animals.push(a);return a;
   }
 }
 return {adopt,sync,request,save,known,demo};
}
