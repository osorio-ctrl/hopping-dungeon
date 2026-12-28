import {traits} from './materials.js';
import {elements} from './elements.js';
import {formation} from './patterns.js';
import {menu} from './menu.js';
import {effects,rgb} from './effects.js';
import {terrainEffects} from './surface.js';
import {point,offset} from './field.js';
import {clamp} from '../world.js';

export function magic(C,scene,mat,state,field,height,inLake,activate,fastHeight,support=height,solid=fastHeight){
 const simulation=elements(field,support,fastHeight,inLake,Math.random,solid);
 const sync=terrainEffects(C,scene,mat,field),draw=effects(C,scene,field,fastHeight,simulation);
 let lift=0,time=0,cast,shield,shock=0,frame=0,casts=[],slip=1;
 const ui=menu(start,reset,activate);
 function reset(){
   if(field.edits.length&&!confirm('¿Restaurar todo el terreno modificado por tus hechizos en este dispositivo?'))return false;
   field.clear();simulation.clear();casts=[];cast=shield=null;shock=0;return true;
 }
 function start(q){
   if(cast||state.free||state.body?.lift||state.body?.roll)return;
   if(state.range>105){activate();ui.notify('Acercando la cámara. Vuelve a lanzar.');return}
   const {spell,level}=ui;
   const self=spell.family==='ward'||['renew','rebirth','sanctuary'].includes(spell.op)||(!q&&spell.op==='life');
   let dir=state.heading;
   if(q){const [x,y]=offset(state,q);dir=Math.atan2(x,y);if(Math.hypot(x,y)>72)q=null}
   const dist=Math.min(32,Math.max(9,state.range*.49));
   const target=self?{lon:state.lon,lat:state.lat}:q||point(state,Math.sin(dir)*dist,Math.cos(dir)*dist);
   const floor=height(target.lon,target.lat);
   if(!Number.isFinite(floor)){ui.notify('Apunta a una zona de terreno visible');return}
   const heavy=['void','lava','stone'].includes(spell.family);
   const action=self?'Shield':spell.b===15||['fire','wind','mud'].includes(spell.family)?'Attack':'Spell';
   const release=(heavy?.65:.37)+level*.072,hit=release+(self?.05:heavy?.55:.31);
   cast={age:0,channel:ui.holding&&['solar','water','current','healray'].includes(spell.op),held:0,action,dir,target,spell,level,release,hit,progress:0,duration:release*2.03};
   if(!spell.ball&&['water','current'].includes(spell.op)){
     cast.jet=true;cast.aim=target;
   }
   if(spell.ball&&!simulation.begin(cast,state)){
     ui.notify(spell.op==='rock'?'Busca suelo firme para extraer roca':'Espera a que cargue el terreno');
     cast=null;return;
   }
   state.travel=dir;casts.push(cast);
 }
 function impact(e){
   const {target:q,spell:p,level:l,dir}=e;
   if(p.family==='ward'){
     shield={time:4+l*3,color:rgb(p.color),op:p.op,level:l,spell:p};return;
   }
   const hit=(q,p,l)=>{
     const h=height(q.lon,q.lat);
     field.impact(q,p,l,dir,inLake(q.lon,q.lat)||h<.2,e.jet);
   };
   const shots=e.jet?[{q,spell:p,level:l}]:e.ball?(e.ball.rock?[]:[{q,spell:p,level:l}]):formation(p,l,dir,q);
   if(!e.ball&&traits(p).wind)
     simulation.wind(q,p.family==='twister'?'vortex':p.op,dir,l);
   for(const s of shots)hit(s.q,s.spell,s.level);
   e.shots=shots;
   if(ui.shake&&!state.free&&Math.hypot(...offset(state,q))<90){
     shock=(.4+.2*l)*(['void','lava','stone','storm'].includes(p.family)?1:.4);
     frame=shock>.5?2:0;
   }
 }
 function step(dt,observer){
   time+=dt;
   lift+=((ui.aim&&state.range<100?.16:0)-lift)*(1-Math.exp(-dt*7));
   const a=field.cell(state);
   slip=a.wet>.45&&a.heat>-.1?.58:a.heat<-.3?1.36:1;
   if(shield){shield.time-=dt;if(shield.time<=0)shield=null;else slip=shield.op==='glide'?1.65:1}
   for(const e of casts){
     if(e.wave)e.wave.age+=dt;
     if(e.jet){
       const hold=e.channel&&ui.holding&&e.held<4;
       if(hold&&e.age>=e.release+.25)e.held+=dt;
       else e.age+=dt;
       e.emitting=e.age>=e.release&&e.age<e.release+.34;
       e.progress=clamp(e.age/e.duration,0,1);
       continue;
     }
     if(e.channel&&ui.holding&&e.age>e.hit&&e.held<4){
       e.held+=dt;
       if(e.held>=1+(e.pulses||0)){
         e.pulses=(e.pulses||0)+1;
         field.impact(e.target,e.spell,1,e.dir,inLake(e.target.lon,e.target.lat)||height(e.target.lon,e.target.lat)<.2);
       }
     }else e.age+=dt;
     e.progress=clamp(e.age/e.duration,0,1);
     if(!e.struck&&e.age>=e.hit){e.struck=true;impact(e)}
   }
   if(shield){
     const m=traits(shield.spell);
     if(m.water)field.soak(state,2.35,.76);
     if(m.wind){
       shield.wake=field.wake(state,state,shield.spell,state.heading,shield.level,shield.wake);
       Object.assign(shield.wake,{lon:state.lon,lat:state.lat,dir:state.heading});
     }
   }
   simulation.tick(dt,state,casts,impact);
   if(cast?.progress>=1)cast=null;
   casts=casts.filter(e=>e.age<e.hit+5);
   field.tick(dt,observer,observer.air,q=>height(q.lon,q.lat)>.2&&!inLake(q.lon,q.lat)&&!(shield&&Math.hypot(...offset(q,state))<4));
   observer.enchanted=field.sources.some(s=>Math.hypot(...offset(s,observer))<100);
   shock*=Math.exp(-dt*7);
   scene.canvas.style.filter=frame===2?'grayscale(1) contrast(360%) brightness(1.35)':frame===1?'contrast(165%) saturate(170%)':'';
   if(frame)frame--;
 }
 function render(observer,h,ruby){
   if(cast&&cast.age>=cast.release&&(!cast.origin||cast.channel))cast.origin=ruby;
   const lamp=draw(observer,h,time,ruby,casts,shield);
   const wave=casts.findLast(e=>e.wave?e.wave.age<2.5:e.splash&&e.age-e.hit<2.5);
   sync(observer,lamp,wave?.wave||wave,casts,shield,simulation,time);
   scene.spellEmission=observer.range<280&&(casts.some(e=>e.age<e.hit+2||e.spell.family==='twister')||field.fires.length||shield)?1:0;
 }
 function shake(camera){
   if(state.free)return;
   if(lift>.001)camera.lookUp(lift*camera.frustum.fovy);
   if(shock<.008)return;
   camera.lookRight(Math.sin(time*91)*.017*shock);
   camera.lookUp(Math.cos(time*73)*.025*shock);
 }
 return {get cast(){return cast},get speed(){return slip},get shield(){return shield},get casts(){return casts},
  start,step,render,shake,ui,field,simulation};
}
