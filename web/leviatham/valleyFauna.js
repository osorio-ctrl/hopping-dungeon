import {mend} from '../combat/injury.js';
import {species} from '../fauna/species.js';
import {animal} from '../fauna/ecology.js';
import {moveBird} from '../fauna/landing.js';
import {seed} from '../world.js';
import {point} from '../magic/coordinates.js';

const origin={lon:0,lat:0};
const marine=['clownfish','green-turtle','yellowfin-tuna','cuttlefish','sea-nettle','longfin-squid','bottlenose-dolphin'];
const shore=['mallard','pekin','lapwing','coconut-crab','runner'];
const upland=['kakapo','rock-pigeon','scarlet','lapwing','sparrow','red-cardinal','mandarin'];

// Coordinates are local metres on the moving back. The virtual lat/lon is
// shared only with deckSea and the fauna renderer, never Earth's save cells.
export function residents(){
 const cells=new Map(),injured=new Map(),lost=new Set();
 let previous,ci,cj,band,zone;
 function habitat(chart,x,z){
   if(chart.town?.occupied(x,z,.65))return;
   const h=chart.groundAt(x,z);
   if(h.skin||!Number.isFinite(h.height))return;
   const depth=h.level-h.height;
   if(depth>.02)return {water:true,h:h.level,depth};
   if(h.terrain)return {water:false,h:h.height,depth:0,ceiling:h.ceiling};
 }
 function populate(chart,i,j,k,utc){
   const group=[],r=n=>seed(i,j,4096+k*71+n);
   const x=12*i+3+6*r(0),z=12*j+3+6*r(1),g=habitat(chart,x,z);
   if(!g||k&&!g.water)return group;
   const pool=g.water?marine:chart.zone?upland:g.h<959?shore:upland;
   const kind=k?['longfin-squid','sea-nettle','cuttlefish'][Math.floor(r(2)*3)]:g.water&&g.depth<4?'clownfish':pool[Math.floor(r(2)*pool.length)];
   const s=species[kind],radius=Math.max(.12,s.size*.32);
   const count=kind==='clownfish'?6:g.water&&s.size<2?3:2;
   for(let n=0;n<count;n++){
     const u=x+n*.63,v=z+n*.84;
     const pad=n?habitat(chart,u,v):g;
     if(!pad||pad.water!==g.water||g.water&&pad.h!==g.h)continue;
     const depth=k*36+(k?32*r(3):r(3)<.3?.12:Math.min(31*r(4),pad.depth*.7))+n*.22;
     if(g.water&&pad.depth<depth+radius*2)continue;
     const id='deck/'+(chart.zone?chart.zone+'/':'')+[i,j,k,n].join('/');
     if(lost.has(id))continue;
     if(injured.has(id)){
       const a=injured.get(id);
       injured.delete(id);mend(a,Math.max(0,(utc-a.away)/1000));group.push(a);
       continue;
     }
     const a=animal(s,id,point(origin,u,-v),utc,r(6+n),n%2?'F':'M');
     Object.assign(a,{dorsal:true,x:u,z:v,cx:x,cz:z,g:pad,radius,dry:!g.water,alt:g.water?-depth:0,
       heading:r(5)*6.28,action:'explorar',cruise:(g.water?.63:.49)+r(15+n)*(g.water?1.1:.5)});
     group.push(a);
   }
   return group;
 }
 function move(a,chart,dt,t){
   const dx=a.cx-a.x,dz=a.cz-a.z;
   const target=dx*dx+dz*dz>49?Math.atan2(dx,-dz):a.heading+.42*Math.sin(t*.72+a.phase);
   const s=species[a.kind];
   if(chart.zone&&s.body==='bird'&&!s.grounded&&dt){
     a.drift=(a.drift||0)+dt;
     const [east,north]=moveBird(a,s,dt,null,target,'explorar',a.g,Math.atan2(dx,-dz));
     const x=a.x+east,z=a.z-north,g=habitat(chart,x,z);
     if(!g||g.water||g.ceiling-g.h<a.alt+a.radius){a.heading+=Math.PI;return}
     Object.assign(a,point(origin,x,-z),{x,z,g});return;
   }
   const turn=Math.atan2(Math.sin(target-a.heading),Math.cos(target-a.heading));
   a.turn=a.avoid>0?3.3:Math.max(-2,Math.min(2,turn*2));
   a.heading+=a.turn*dt;
   a.avoid=Math.max(0,(a.avoid||0)-dt);
   a.speed=a.avoid||!a.g.water&&Math.sin(t*.57+a.phase)<-.45?0:a.cruise;
   if(!a.speed||!dt)return;
   const x=a.x+Math.sin(a.heading)*a.speed*dt,z=a.z-Math.cos(a.heading)*a.speed*dt;
   const g=habitat(chart,x,z);
   if(!g||g.water!==a.g.water||(g.water?g.h!==a.g.h||g.depth+a.alt<a.radius*2:Math.abs(g.h-a.g.h)>.32)){
     a.avoid=.65;a.speed=0;return;
   }
   Object.assign(a,point(origin,x,-z),{x,z,g});
 }
 return function nearby(chart,q,dt,t,utc,mobile=false){
   if(q.dive>110&&!q.v7)return [];
   const x=Math.floor(q.x/12),z=Math.floor(q.z/12),b=Math.floor(Math.max(0,q.dive||0)/36);
   if(previous!==chart||ci!==x||cj!==z||band!==b||zone!==chart.zone){
     if(zone!==chart.zone){cells.clear();zone=chart.zone}
     if(previous!==chart){cells.clear();injured.clear();lost.clear()}
     previous=chart;ci=x;cj=z;band=b;
     const keep=new Set();
     for(let i=x-3;i<=x+3;i++)for(let j=z-3;j<=z+3;j++){
       for(let k=Math.max(0,b-1);k<=(q.v7?b+1:Math.min(1,b+1));k++){
         const key=[i,j,k].join('/');
         keep.add(key);
         if(!cells.has(key))cells.set(key,populate(chart,i,j,k,utc));
       }
     }
     for(const [key,actors] of cells)if(!keep.has(key)){
       for(const a of actors){
         if(a.dead)lost.add(a.id);
         else if(a.wound){a.away=utc;injured.set(a.id,a)}
       }
       cells.delete(key);
     }
   }
   const list=[];
   for(const group of cells.values())for(const a of group){
     const d=(a.x-q.x)**2+(a.z-q.z)**2+(a.g.h+a.alt-q.y)**2;
     if(d>40**2)continue;
     if(a.dead){
       a.corpseAge+=dt;
       a.decay=Math.min(1,Math.max(0,(a.corpseAge-7)/13));
       if(a.decay>=1)continue;
     }else{
       if(a.wound)mend(a,dt);
       if(a.burning>0)a.burning=Math.max(0,a.burning-dt);
       if(!(a.stiffUntil>performance.now())&&!a.towed){
         if(a.released){
           const g=habitat(chart,a.x,a.z);
           if(g){
             a.alt+=a.g.h-g.h;a.g=g;
             const target=g.water?Math.min(0,Math.max(-g.depth+a.radius,-a.radius)):0;
             a.alt+=(target-a.alt)*(1-Math.exp(-dt*8));
             if(Math.abs(a.alt-target)<.03){a.alt=target;delete a.released}
           }
         }else if(species[a.kind].body!=='fish'||a.g.water)move(a,chart,Math.min(.08,dt),t*.001);
       }
     }
     a.fade=Math.min(1,(40-Math.sqrt(d))*.15);
     a.range2=d;
     list.push(a);
   }
   list.sort((a,b)=>a.range2-b.range2);
   return list.slice(0,mobile?30:56);
 };
}
export const localObserver=q=>({...point(origin,q.x,-q.z),x:q.x,z:q.z});
