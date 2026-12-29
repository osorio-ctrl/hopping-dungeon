import {canCast} from '../combat/injury.js';
import {hitEscort} from '../leviatham/escort.js';
import {wallMark,passage} from './walls.js';
import {playRange} from '../mage/motion.js';
import {writing} from './writing.js';
import {recipe,balls} from './book.js';
import {traits} from './materials.js';
import {elements} from './elements.js';
import {formation} from './patterns.js';
import {menu} from './menu.js';
import {effects,rgb} from './effects.js';
import {terrainEffects} from './surface.js';
import {point,offset,impactRadius} from './field.js';
import {clamp} from '../world.js';

// Stay between the mage and the target even at minimum range.
const launchRadius=distance=>Math.min(1.25,distance*.4);

export function magic(C,scene,mat,state,field,height,inLake,activate,fastHeight,support=height,solid=fastHeight,storage){
 const simulation=elements(field,support,fastHeight,inLake,Math.random,solid,storage);
 const {water}=simulation;
 window.addEventListener('pagehide',water.save);
 const sync=terrainEffects(C,scene,mat,field,fastHeight),draw=effects(C,scene,field,fastHeight,simulation);
 let time=0,cast,shield,shock=0,casts=[],slip=1;
 let orbit,charge=0,socket;
 const face=()=>state.travel??0;
 const ui=menu(start,reset,activate,prepare,cancel,n=>ink.adjustArea(n),cancelLaunch);
 const ink=writing({
   ready:()=>canCast(state)&&!!orbit&&!cast,face,view:()=>state.aimView,notify:ui.notify,
   hand:()=>socket||[innerWidth*.5,innerHeight*.46],
   create(id){
     const first=orbit?.rune;
     const p=first!=null&&first!==id?recipe(first,id):recipe(id);
     ui.drawn(p);prepare(p,ui.level,p.a===p.b?id:undefined);
     ui.notify(p.name+' · Desliza o mantén para apuntar');
   },
   launch:start
 });
 function prepare(spell,level,rune){
   if(!canCast(state))return;
   orbit={spell,level,rune,age:0,angle:face()+1.2};
   charge=1.12;
 }
 function cancel(keep=false){
   ink.cancel();
   if(!keep){orbit=null;charge=0}
 }
 function cancelLaunch(){
   ink.cancel();ui.measure(null);
   if(!cast||cast.struck||(cast.ball?cast.ball.launched:cast.age>=cast.release))return;
   simulation.cancel(cast);
   casts=casts.filter(e=>e!==cast);
   if(!orbit&&cast.pending){
     orbit=cast.pending;
     if(cast.drawn)ui.drawn(orbit.spell);
   }
   cast=null;
 }
 function orbitPoint(){
   if(!orbit||state.deck)return;
   const h=support(state.lon,state.lat);
   if(!Number.isFinite(h))return;
   const a=orbit.angle,r=(orbit.radius??2.12)*Math.min(1,orbit.age*2.5);
   const inside=passage(field.cuts,state,fastHeight(state.lon,state.lat),h);
   const d=inside?Math.min(.85,r):r;
   let q=point(state,d*Math.sin(a),d*Math.cos(a));
   let surface=fastHeight(q.lon,q.lat);
   const room=passage(field.cuts,q,surface,h);
   if(inside&&!room&&surface>h+1){
     q={lon:state.lon,lat:state.lat};surface=h;
   }
   q.h=Math.min(((room||inside)?.ceiling??Infinity)-.38,
     Math.max(h+2.65+(state.body?.lift||0)+.37*Math.sin(a*2),
       Number.isFinite(surface)?(room?.height??surface)+.66:h));
   if(state.body.swimming&&state.body.depth>1.15)q.h=state.walkZ+1;
   return q;
 }

 function reset(){
   if((field.edits.length||water.volume())&&!confirm('¿Restaurar el terreno y eliminar el agua acumulada por tus hechizos en este dispositivo?'))return false;
   cancel();field.clear();simulation.clear();casts=[];cast=shield=null;shock=0;return true;
 }
 function plan(dir,held,distance,area){
   const {level,rune}=orbit||ui;
   // In the APK the four basic signs fire projectiles on a swipe.
   const jet=rune===1&&(held||ui.holding);
   const spell=rune<4&&!jet?balls.find(b=>b.a===rune):(orbit||ui).spell;
   const self=spell.family==='ward'||['renew','rebirth','sanctuary','life'].includes(spell.op);
   distance=self?0:distance??10+level*3;
   const stream=!spell.ball&&['water','current'].includes(spell.op);
   const pitch=clamp(6-(state.tilt??16),-82,82)*Math.PI/180;
   const z=(state.walkZ??0)+(state.body.lift||0)+2.55;
   const sample=d=>({...point(state,Math.sin(dir)*d*Math.cos(pitch),Math.cos(dir)*d*Math.cos(pitch)),h:z+d*Math.sin(pitch)});
   let target=sample(distance);
   // Ballistics resolve contacts during flight. Formations end at their
   // first solid intersection or burst in the air at the requested range.
   if(!self&&!state.deck&&!spell.ball&&!stream){
     target.air=true;
     let last=state.walkZ;
     for(let i=1;i<=Math.ceil(distance/.35);i++){
       const d=Math.min(distance,i*.35),q=sample(d),top=fastHeight(q.lon,q.lat);
       if(!Number.isFinite(top))continue;
       const cut=passage(field.cuts,q,top,q.h);
       if(!cut&&q.h<=top+.02){
         distance=d;target=q;
         if(top-last>.48||top-q.h>1){
           const pin=sample(Math.max(0,d-.65));
           pin.h=fastHeight(pin.lon,pin.lat)-field.delta(pin);
           Object.assign(target,{wall:true,base:last,pin});
         }else target.h=top;
         break;
       }
       last=cut?.height??top;
     }
   }

   let radius;
   if(spell.family==='ward')radius=2.3*area;
   else if(spell.ball&&spell.op==='rock')radius=2.6*1.03*(.66+level*.19)*area;
   else if(spell.ball||stream)radius=impactRadius(spell,level,stream,area);
   else radius=Math.max(...formation(spell,level,dir,target,area).map(s=>
     Math.hypot(...offset(target,s.q))+impactRadius(s.spell,s.level,false,area)));
   if(target.wall)radius=wallMark(target,spell,level,dir,area).r;
   return {pitch,target,spell,level,self,distance,radius,area,stream};
 }
 function start(dir=face(),held=false,distance,area=1){
   if(!canCast(state)){ui.notify(state.dead?'Sin corazón':'Espera a que se regenere un brazo');return}
   if(cast||state.free||state.map||state.body?.roll)return;
   if(state.range>playRange){activate();ui.notify('Acercando la cámara. Vuelve a lanzar.');return}
   const planAtRelease=plan(dir,held,distance,area);
   const {target,spell,level,self,stream}=planAtRelease;
   const heavy=['void','lava','stone'].includes(spell.family);
   const action=self?'Shield':spell.b===15||['fire','wind','mud'].includes(spell.family)?'Attack':'Spell';
   const release=(heavy?.65:.37)+level*.072,hit=release+(self?.05:heavy?.55:.31);
   cast={...planAtRelease,deck:state.deck,age:0,wall:target.wall?target:null,pending:orbit,area,orb:orbitPoint(),channel:ui.holding&&['solar','water','current','healray'].includes(spell.op),held:0,action,dir,target,spell,level,release,hit,progress:0,duration:release*2.03};
   if(cast.orb&&!self){
     // Bring even a short swipe onto the line from the mage to the target.
     const r=launchRadius(planAtRelease.distance);
     const from=point(state,Math.sin(dir)*r,Math.cos(dir)*r);
     cast.launchPoint={...from,h:cast.orb.h};
     if(!spell.ball)cast.initialOffset=offset(from,cast.orb);
   }
   if(stream){
     cast.jet=true;cast.aim=target;
   }
   if(state.deck){
     const city=scene.boss.streets?.damage;
     if(!city){cast=null;return}
     if(spell.ball&&spell.op==='rock'){
       cast.mine=city.quarry(state.deck,dir,Math.min(1.65,1.12*area));
       if(!cast.mine){ui.notify('Acércate a un objeto o material para extraerlo');cast=null;return}
     }
   }else if(spell.ball&&!simulation.begin(cast,state)){
     ui.notify(spell.op==='rock'?'Busca suelo firme para extraer roca':'Espera a que cargue el terreno');
     cast=null;return;
   }
   cast.drawn=ui.consume();cancel();ui.measure(null);
   casts.push(cast);
 }
 function blast(e,q,p,l){
   if(e.ball||p.family==='ward'||p.family==='life'||['renew','rebirth','sanctuary','life','healray','spring'].includes(p.op))return;
   const z=e.submerged?state.walkZ+1:q.h??height(q.lon,q.lat);
   field.blast?.({...q,z},impactRadius(p,l,!!e.jet,e.area??1),(.28+l*.16)*(e.jet?.54:1),e.dir);
 }
 function impact(e){
   const {target:q,spell:p,level:l,dir}=e;
   if(p.family==='ward'){
     shield={area:e.area,time:4+l*3,color:rgb(p.color),op:p.op,level:l,spell:p};return;
   }
   if(q.air){blast(e,q,p,l);return}
   const hit=(q,p,l)=>{
     const h=height(q.lon,q.lat);
     blast(e,q,p,l);
     const volume=e.submerged||e.jet||e.ball||['geyser','waterspout','rain','storm','cyclone','snow','boil'].includes(p.op)?0:
       (p.op==='tide'||p.op==='moat'||p.op==='well'?19:3.5)*l*(e.area??1)**2;
     // Sample before the spell adds its own water. Mud and moat must
     // still excavate the ground underneath the resulting pool.
     const submerged=water.at(q)?.depth>.015;
     field.impact(q,p,l,dir,inLake(q.lon,q.lat)||h<.2||submerged&&!traits(p).earth,e.jet,e.area);
     if(!e.submerged)water.interact(q,p,l,dir,e.area,volume);
   };
   const shots=q.wall||e.jet?[{q,spell:p,level:l}]:e.ball?(e.ball.rock?[]:[{q,spell:p,level:l}]):formation(p,l,dir,q,e.area);
   if(!e.ball&&traits(p).wind)
     simulation.wind(q,p.family==='twister'?'vortex':p.op,dir,l,e.area);
   for(const s of shots)hit(s.q,s.spell,s.level);
   e.shots=shots;
   if(ui.shake&&!(state.free||state.map)&&Math.hypot(...offset(state,q))<90){
     shock=(.4+.2*l)*(['void','lava','stone','storm'].includes(p.family)?1:.4);
   }
 }
 let deck;
 function stepCity(dt){
   const city=scene.boss.streets?.damage,q=state.deck;
   if(!city)return;
   const e=cast,lift=state.body.lift||0;
   if(e){
     const sustain=e.channel&&ui.holding&&e.age>=e.release&&e.held<4;
     if(sustain)e.held+=dt;else e.age+=dt;
     e.progress=clamp(e.age/e.duration,0,1);
     if(e.age>=e.release&&(!e.struck||sustain&&e.held>=e.pulse)){
       e.struck=true;e.pulse=e.held+.22;
       if(e.spell.family==='ward')impact(e);
       else if(!e.self&&!['healray','spring'].includes(e.spell.op))city.launch(e,q,lift);
     }
     if(e.progress>=1){
       if(!state.body.speed)state.travel=q.travel=e.dir;
       cast=null;casts=[];
     }
   }
   city.step(dt,q,orbit,cast,shield,lift,time,(b,t)=>{
     if(!field.spirits?.length||!q.rotate)return false;
     const [x,y,z]=q.rotate(b.x-q.x,q.z-b.z,b.y-q.y);
     const [u,v,w]=q.rotate(b.u,-b.w,b.v);
     return hitEscort(field.spirits,point(state,x,y),{u,v,w,z:state.walkZ+z,radius:b.size,rock:b.rock,op:b.spell.op},t);
   });
 }
 function step(dt,observer){
   if(deck!==state.deck){
     if(cast&&!cast.struck&&!cast.deck)simulation.cancel(cast);
     deck=state.deck;cast=shield=null;casts=[];shock=0;
   }
   time+=dt;
   if(!canCast(state)){
     if(cast?.channel){cast.channel=false;cast.held=4}
     if(cast)cancelLaunch();
     if(orbit||ink.active)cancel();
     if(state.dead)shield=null;
   }
   if(state.free||state.map||state.range>playRange||ui.open)ink.cancel();
   ink.tick(dt);charge=Math.max(0,charge-dt);

   if(orbit){
     orbit.age+=dt;
     const dir=ink.direction;
     orbit.aim=dir==null?null:plan(dir,true,ink.distance,ink.area);
     const aiming=orbit.aim&&!orbit.aim.self;
     const blend=1-Math.exp(-dt*18);
     if(aiming){
       const delta=dir-orbit.angle;
       orbit.angle+=Math.atan2(Math.sin(delta),Math.cos(delta))*blend;
     }else orbit.angle+=dt*1.94;
     orbit.radius??=2.12;
     orbit.radius+=((aiming?launchRadius(orbit.aim.distance):2.12)-orbit.radius)*blend;
     orbit.q=orbitPoint();
   }
   ui.measure(orbit?.aim);
   const a=field.cell(state);
   slip=a.wet>.45&&a.heat>-.1?.58:a.heat<-.3?1.36:1;
   if(shield){shield.time-=dt;if(shield.time<=0)shield=null;else slip=shield.op==='glide'?1.65:1}
   if(state.deck){stepCity(dt);return}
   const city=scene.boss?.streets?.damage;
   if(city&&(city.bits.length||city.shots.length))city.step(dt);
   for(const e of casts){
     if(e.wave)e.wave.age+=dt;
     if(e.initialOffset&&e.age<e.release){
       const t=1-Math.min(1,(e.age+dt)/e.release),[x,y]=e.initialOffset;
       e.orb={...point(e.launchPoint,x*t*t,y*t*t),h:e.launchPoint.h};
     }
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
         blast(e,e.target,e.spell,1);
         if(e.target.air)continue;
         water.interact(e.target,e.spell,1,e.dir,e.area,0);
         field.impact(e.target,e.spell,1,e.dir,inLake(e.target.lon,e.target.lat)||height(e.target.lon,e.target.lat)<.2,false,e.area);
       }
     }else e.age+=dt;
     e.progress=clamp(e.age/e.duration,0,1);
     if(!e.struck&&e.age>=e.hit){e.struck=true;impact(e)}
   }
   if(shield){
     const m=traits(shield.spell);
     if(m.water){
       field.soak(state,2.3*shield.area,.76);
       if(state.body.swimming&&state.body.depth>1.15)
         field.disturb?.(state,dt*.32*shield.level,Math.sin(time*3)*3,Math.cos(time*3)*3,0,state.body.depth-1);
       else water.interact(state,shield.spell,shield.level,face(),shield.area,dt*.32*shield.level);
     }
     if(m.wind){
       shield.wake=field.wake(state,state,shield.spell,face(),shield.level,shield.wake,shield.area);
       Object.assign(shield.wake,{lon:state.lon,lat:state.lat,dir:face()});
     }
   }
   simulation.tick(dt,state,casts,impact,(state.free||state.map)?null:orbit);
   if(cast?.progress>=1){
     // An idle mage keeps facing the throw. Locomotion owns travel while moving.
     if(cast.launchPoint&&!state.body.speed)state.travel=cast.dir;
     cast=null;
   }
   casts=casts.filter(e=>e.age<e.hit+5);
   field.tick(dt,observer,observer.air,q=>height(q.lon,q.lat)>.2&&!inLake(q.lon,q.lat)&&!(shield&&Math.hypot(...offset(q,state))<4*shield.area));
   observer.enchanted=field.sources.some(s=>Math.hypot(...offset(s,observer))<100);
   shock*=Math.exp(-dt*7);
 }
 function render(observer,h,ruby,emitters=[]){
   const lights=scene.localLights;
   lights.clear();
   if(ruby&&(ink.active||charge>0)){
     const world=C.Cartesian3.fromDegrees(ruby.lon,ruby.lat,ruby.h);
     const pt=C.SceneTransforms.worldToWindowCoordinates(scene,world);
     if(pt)socket=[pt.x,pt.y];
   }
   if(state.deck){
     scene.spellEmission=!!(orbit||cast||shield);return;
   }
   if(cast&&cast.age>=cast.release&&(!cast.origin||cast.channel))cast.origin=cast.orb||ruby;
   const lamp=draw(observer,h,time,ruby,casts,shield,(state.free||state.map)?null:orbit);
   if(observer.range<300){
     const color=rgb((cast||orbit||shield||ui).spell.color);
     for(const {q,power,aura} of emitters){
       lights.emit(q,q.h+(aura?.52:0),7,color,1.85*power);
     }
     // A terrain edit's h is displacement, while a wall mark stores absolute z.
     // Rank active fires by proximity so an old remote burn cannot steal a slot.
     const fires=[];
     for(const e of field.edits)if(e.burn>0){
       const d=Math.hypot(...offset(observer,e));
       if(d<145)fires.push({e,score:e.burn/(4+d)});
     }
     for(const {e} of fires.sort((a,b)=>b.score-a.score)){
       if(lights.full)break;
       const q=e.wall?point(e,-.38*Math.sin(e.dir),-.38*Math.cos(e.dir)):e;
       const z=e.wall?e.z:height(e.lon,e.lat)+.92;
       const pulse=.95+.05*Math.sin(17*time+e.lon*15000);
       lights.emit(q,z,Math.min(18,7+e.r),[1,.31,.048],3.7*e.burn*pulse);
     }
   }
   const wave=casts.findLast(e=>e.wave?e.wave.age<2.5:e.splash&&e.age-e.hit<2.5);
   sync(observer,lamp,wave?.wave||wave,casts,shield,simulation,time);
   scene.spellEmission=observer.range<280&&(lights.uniforms.localCount||orbit||casts.some(e=>e.age<e.hit+2||e.spell.family==='twister')||field.fires.length||shield)?1:0;
 }
 function shake(camera){
   if(state.free||state.map)return;
   if(shock<.008)return;
   camera.lookRight(Math.sin(time*91)*.017*shock);
   camera.lookUp(Math.cos(time*73)*.025*shock);
 }
 return {ink,get orbit(){return orbit},
  get pose(){return !canCast(state)?null:cast||(!(state.free||state.map)&&!state.body.lift&&!state.body.roll&&
    (ink.drawing||charge>0||ink.direction!=null)?{action:'Charge',dir:ink.direction}:null)},
  get cast(){return cast},get speed(){return slip},get shield(){return shield},get casts(){return casts},
  start,cancelLaunch,step,render,shake,ui,field,simulation};
}
