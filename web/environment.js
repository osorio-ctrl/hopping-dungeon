// Keep terrain persistence, water, weather and city debris independent of casting.
import {elements} from './magic/elements.js';
import {terrainEffects} from './magic/surface.js';
import {effects} from './magic/effects.js';
export function environment(C,scene,mat,state,field,height,inLake,fastHeight,support,solid,storage){
 const simulation=elements(field,support,fastHeight,inLake,Math.random,solid,storage);
 window.addEventListener('pagehide',simulation.water.save);
 const sync=terrainEffects(C,scene,mat,field,fastHeight);
 const particles=effects(C,scene,field,fastHeight,simulation);
 const empty=[];
 let time=0,speed=1;
 function step(dt,observer){
   time+=dt;
   const cell=field.cell(state);
   speed=cell.wet>.45&&cell.heat>-.1?.58:cell.heat<-.3?1.36:1;
   const city=scene.boss?.streets?.damage;
   if(state.deck){
     city?.step(dt,state.deck,null,null,null,state.body.lift||0,time,()=>false);
     return;
   }
   if(city&&(city.bits.length||city.shots.length))city.step(dt);
   simulation.tick(dt,state,empty,()=>{},null);
   field.tick(dt,observer,observer.air,q=>height(q.lon,q.lat)>.2&&!inLake(q.lon,q.lat));
   observer.enchanted=false;
 }
 function render(observer,h){
   scene.localLights.clear();
   scene.spellEmission=0;
   if(state.deck)return;
   const light=particles(observer,h,time,null,empty,null,null);
   sync(observer,light,null,empty,null,simulation,time);
 }
 return {step,render,simulation,get speed(){return speed}};
}
