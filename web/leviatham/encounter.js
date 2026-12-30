import {chartDepth} from '../anywater/depth.js';
import {contact} from '../combat/injury.js';
import {hunt} from './escort.js';
import {offset} from '../magic/coordinates.js';
import {illuminate} from './phenomena.js';
import {soundscape} from './soundscape.js';

export function battleWorld(scene,field,state,ground,data,lakes,water,flora,scree){
 const sound=soundscape();
 scene.foley=sound.cue;
 const cinema=document.getElementById('impacts');
 cinema.checked=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const cache=new Map();
 const world={field,squall:field.squall,get cinema(){return cinema.checked},
   surface(q){
     const key=Math.round(q.lon*4500)+','+Math.round(q.lat*4500);
     if(cache.has(key))return cache.get(key);
     const h=ground(q.lon,q.lat),lake=lakes.contains(q.lon,q.lat);
     const depth=chartDepth(data,q),wet=lake||(Number.isFinite(h)?h<.2:depth>=0);
     const bed={wet,z:wet?lake&&Number.isFinite(h)?h:0:Number.isFinite(h)?h:-depth+field.earth.delta(q),
       depth:wet?scene.waterDepth(q,lake):0};
     cache.set(key,bed);return bed;
   },
   splash(q,strength){water.disturb(q,strength,4,-4,12)},
   divide:(from,to,f)=>water.waves.divide(from,to,f),
   impact(q,kind,wet,power){
     const dir=scene.boss.pose.heading,heavy=kind==='meteors'||kind==='ram';
     if(wet)water.disturb(q,(6+power*14)*Math.exp(Math.min(0,q.z-world.surface(q).z)/850),Math.sin(dir)*16,Math.cos(dir)*16,22);
     else{
       if(heavy||kind==='beam')field.impact(q,{family:'void',op:'pit'},3,dir,false,false,heavy?3:1.4);
       field.impact(q,kind==='wyrm'?{family:'water',op:'wave'}:{family:'fire',op:heavy?'meteor':'thunder'},2,dir);
       flora.strike(q,heavy?17:9,true);scree.strike(q,heavy?12:5,true);
     }
     field.blast?.(q,heavy?18:9,power*.65,dir,scene.boss);
   },
   hunt(v,player,h){
     hunt(v,{lon:player.lon,lat:player.lat,z:player.walkZ+(player.body?.lift||0)+1.4,
       actor:player,player:true,hurt:field.hurtPlayer,radius:.55},h,scene.boss.utc);
   },
   hurt(power,push){
     const h=contact(state,{...state,z:state.walkZ+(state.body?.lift||0)+1.25});
     if(h)field.hurtPlayer?.(h,power,push);
   },
   camera(boss,camera){
     const e=boss.arena;
     if(!cinema.checked||e.shake<.012)return;
     const g=e.shake*.009,t=e.time;
     camera.lookUp(g*(Math.sin(t*83)+.36*Math.sin(t*143)));
     camera.lookRight(g*.76*Math.cos(t*69));
   },
   render(boss,observer,dt,sun,fauna,audio){
     cache.clear();
     const a=boss.battle,e=boss.arena;
     illuminate(scene,boss);
     if(a&&!a.preview&&a.charge>.4){
       for(const v of fauna.actors){
         if(v.dead||!Number.isFinite(v.lon+v.lat))continue;
         const [x,y]=offset(boss.pose,v);
         if(x*x+y*y<1.96e8){v.escape=Math.atan2(x,y);v.panic=1.4}
       }
     }
     const air=observer.air||state.air||{};
     const lat=observer.lat*Math.PI/180,lon=observer.lon*Math.PI/180;
     const day=Math.cos(lat)*(Math.cos(lon)*sun.x+Math.sin(lon)*sun.y)+Math.sin(lat)*sun.z;
     const wet=state.body?.swimming||scene.diveDepth>0||boss.tracking&&boss.pose.z<5200||
       Number.isFinite(observer.lon+observer.lat)&&chartDepth(data,observer)>0;
     sound.tick(dt,boss,state,air,day,wet,scene.diveDepth||0,
       {boss,observer,fauna,state,field,flora,scree,...audio});
   }
 };
 return world;
}
