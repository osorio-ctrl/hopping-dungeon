import {wizardVolume} from './wizard/volume.js';
import {velocity} from './flow.js';
import {offset,point} from './coordinates.js';
import {limbContacts} from '../audio/contacts.js';
import {species,displaySize} from '../fauna/species.js';

const earth={a:3},calm=[0,0,0],empty=[];
const {min,max,abs,hypot}=Math;

// Independent windows keep submerged TERRA out of the atmosphere and both
// away from spell reactions. Same Fluido, q[3], pressure and 30 Hz as combat.
export function sandClouds(){
 const sources=[[],[]];
 const volumes=[wizardVolume(),wizardVolume()];
 let carry=0,anchor;
 const stats={dry:0,wet:0,steps:0,tracks:0,digs:0};
 function clear(){
   for(const v of volumes)if(v.active)v.clear();
   sources[0].length=sources[1].length=0;carry=0;anchor=null;
 }
 function disturb(q,z,wet,power=.5,size=1){
   if(!Number.isFinite(q.lon+q.lat+z+power+size)||power<=0)return;
   anchor??={lon:q.lon,lat:q.lat};
   const [x,y]=offset(anchor,q);
   const scale=min(1.25,max(.64,size));
   const patches=sources[+wet];
   if(patches.length>=12)patches.shift();
   patches.push({x,y,z});
   volumes[+wet].emit({x,y,z:z+.19*scale,u:0,v:0},earth,0,true,
     min(1.1,.28+power*.7),.22*scale);
   stats[wet?'wet':'dry']++;
 }
 function tick(dt,focus){
   if(!anchor)return;
   if(hypot(...offset(anchor,focus))>120){clear();return}
   carry=min(.12,carry+dt);
   const [east,north]=offset(focus,anchor);
   const wind=(x,y)=>velocity(x,y,0,focus.windAt?.(east+x,north+y)??focus.air,empty);
   while(carry>=1/30){
     for(let i=0;i<2;i++)if(volumes[i].active)
       volumes[i].step(i?()=>calm:wind,(x,y)=>{
         let best=Infinity,h=0;
         for(const p of sources[i]){
           const d=(x-p.x)**2+(y-p.y)**2;
           if(d<best){best=d;h=p.z}
         }
         return h;
       });
     carry-=1/30;
   }
   if(!volumes.some(v=>v.active))clear();
 }
 return {clear,tick,disturb,stats,volumes,get anchor(){return anchor}};
}

export function sandContacts(scene,field,shore,flora,ground,scree,lakes,runoff){
 const clouds=scene.sand=sandClouds(),{stats}=clouds;
 const tracks=new WeakMap(),changes=new WeakMap();
 let current,latest=field.edits.at(-1);
 function surface(q){
   const h=ground(q.lon,q.lat);
   if(!Number.isFinite(h)||lakes.contains(q.lon,q.lat)||current.air?.snow>.5)return;
   const pool=runoff()?.at(q),site=flora.info.site;
   if(pool?.ice>=.04||site?.cover===15)return;
   const rock=scree?.top(q.lon,q.lat,h)??h;
   if(rock>h+.018||flora.top(q.lon,q.lat,rock)>rock+.018)return;
   const sea=h<.2;
   if(!sea&&!(h<9&&shore.shoreDistance(q)<23||site?.cover===16&&site.biome===13))return;
   const depth=sea?scene.waterDepth(q,false):0;
   return {bed:h-depth,wet:sea||pool?.depth>.02};
 }
 const contacts=limbContacts((kind,local,power)=>{
   if(!['step','land','roll'].includes(kind))return;
   const q=point(current,local[0],local[1]),s=surface(q);
   if(!s||abs(current.walkZ-s.bed)>.85)return;
   clouds.disturb(q,s.bed,s.wet,power,kind==='land'?1.24:.9);stats.steps++;
 });
 return function tick(state,observer,pose,animals,dt,paused){
   current=state;
   const skip=!!state.deck||state.map||observer.range>110;
   contacts({state,observer,pose,paused:paused||skip||state.body.swimming},dt);
   if(skip){clouds.clear();latest=field.edits.at(-1);return}
   if(paused||!dt)return;
   let budget=10;
   for(const a of animals){
     if(!budget||a.dead||a.den||!a.g||a.anchorObject||a.afloat||abs(a.lat-observer.lat)*111195>24||
       hypot(...offset(observer,a))>24)continue;
     const s=species[a.kind];
     if(!s||a.perched)continue;
     const size=displaySize(s)*(a.bodyScale??1),gap=(a.alt||0)+(a.g.water?a.g.depth:0);
     if(abs(gap)>min(.38,.09+size*.09)||a.g.water&&!s.bottom&&s.body!=='crab'&&!a.dry&&!s.shore){
       tracks.delete(a);continue;
     }
     const prev=tracks.get(a);
     if(!prev){tracks.set(a,{lon:a.lon,lat:a.lat,travel:0});continue}
     const dist=hypot(...offset(prev,a));
     prev.lon=a.lon;prev.lat=a.lat;
     if(dist>max(1,dt*22)){prev.travel=0;continue}
     prev.travel+=dist;
     const stride=max(.12,min(1.6,size*.32));
     if(prev.travel<stride)continue;
     prev.travel%=stride;
     const mat=surface(a);
     if(!mat)continue;
     clouds.disturb(a,mat.bed,mat.wet,min(1,dist/max(dt,.001)*.18+.14),Math.sqrt(size));
     stats.tracks++;budget--;
   }
   // A den changes by strata and individual fill blocks, even with zero
   // animal speed. Never emit repeatedly during the hidden phase.
   for(const d of field.dens.active.values()){
     const previous=changes.get(d);
     if(previous===d.version)continue;
     changes.set(d,d.version);
     if(!d.layers&&!d.fill&&previous==null)continue;
     const q=point(d,Math.cos(d.version*2.4)*d.cell*2,Math.sin(d.version*2.4)*d.cell*2);
     clouds.disturb(q,d.base,d.wet,d.fill ? .35 : .83,d.cell*3);stats.digs++;
   }
   if(field.edits.at(-1)!==latest){
     for(let i=field.edits.length-1;i>=0&&i>=field.edits.length-6;i--){
       const e=field.edits[i];
       if(e===latest)break;
       if(hypot(...offset(observer,e))>24)continue;
       const s=surface(e);
       if(s)clouds.disturb(e,s.bed,s.wet,abs(e.h),e.r);
     }
     latest=field.edits.at(-1);
   }
   clouds.tick(dt,observer);
 };
}
