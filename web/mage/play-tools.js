import {mountedBow} from './mounted-bow.js';
import {orbitFocus} from './bow-tracking.js';
import {swimLift} from './wading.js';
import {drops} from '../items/world.js';
import {drop} from '../items/yields.js';
import {whistle} from './whistle.js';
import {carrots} from './carrots.js';
import {quiver} from './quiver.js';
import {arrowFX} from './arrow-fx.js';
import {tether,relative,absolute} from './tether.js';
import {guidance,grappleTarget,specialHit} from './special.js';
import {weaponAssist} from './assist.js';
import {giyerno,applyScoutTracking} from './giyerno.js';
import {airObstacles} from './giyerno-air.js';
import {toolbelt} from './toolbelt.js';
import {add,heldSword,heldBow,sweep,shot,fly,weaponRenderer,arrowRest} from './weapons.js';
import {bowAxis,bowTarget,cursorPixel,cursorDepth,edgePan} from './bow-aim.js';
import {offset,point} from '../magic/coordinates.js';
import {hasArm} from '../combat/injury.js';

const {min,max,hypot}=Math;
// The tip is in the player's local frame, in metres. Keep hit detection
// independent of this audio threshold so a quiet cut still works.
export function swingStrength(previous,next,dt,pointerSpeed){
 if(!previous||!(dt>0)||dt>.15||pointerSpeed<1.5)return 0;
 const v=hypot(next.tip[0]-previous.tip[0],next.tip[1]-previous.tip[1],next.tip[2]-previous.tip[2])/dt;
 return v<6.5?0:min(1,.23+(v-6.5)*.047);
}
export function drawStage(tool){
 if(tool.id!=='bow'||!tool.down||tool.block||tool.held<.075)return 0;
 return tool.pull<.54?1:tool.pull<.74?2:tool.pull<.91?3:4;
}
// Query the volume containing the tip. In a tunnel the exterior terrain
// and the ocean sand above the vault are both outside that volume.
export function weaponTerrain(q,r,weapon,scene,field,ground,lakeAt){
 const room=field.caves?.locate(q,q.z-r,r);
 if(room){
   if(q.z-r>room.height&&q.z+r<room.ceiling)return;
   field.caves.disturb(q,q.z-r,weapon==='sword'?11:8);
   return {material:'stone'};
 }
 const top=ground.collision?ground.collision(q,r):ground(q.lon,q.lat);
 if(!Number.isFinite(top)||q.z-r>top)return;
 const lake=lakeAt(q.lon,q.lat);
 if(top<.2||lake){
   if(field.cell(q).heat<-.1&&Math.abs(q.z-top)<=r+.15)return {material:'stone'};
   const marine=scene.reefStrike?.(q,r,weapon);
   if(marine!==undefined)return marine?{material:marine}:undefined;
   const floor=(lake?top:0)-scene.waterDepth(q,lake);
   if(q.z-r>floor)return;
   return {material:'stone'};
 }
 // A side wall below a cave entrance must not excavate the hillside
 // several metres above the point of impact.
 return {material:'stone',soil:top-q.z<=r+.15?top:undefined};
}
export function playTools(C,scene,state,character,flora,scree,boss,wounds,ground,field,fauna,lakeAt,rotate){
 const belt=toolbelt(),{tool}=belt,arrows=[],canvas=scene.canvas;
 const fx=arrowFX(C,scene),roots=scene.carrots=carrots(ground,lakeAt,field,fx,flora);
 const line=tether(C,scene,state,boss,ground,roots,fx,fauna);
 const selector=quiver(tool,line.command,line.input),garden=weaponRenderer(C,scene,420000,300,true,true);
 const cargo=weaponRenderer(C,scene,160000,300,true,true);
 const context={state,field,fauna,boss,scene,ground,lakeAt,flora,scree,fx};
 const assist=weaponAssist(C,scene,state,tool);
 const saddle=mountedBow(tool,canvas,toggleFocus,release);
 const pet=giyerno(C,scene,state,tool,ground,airObstacles(flora,scree,boss,fauna),lakeAt);
 const pipe=whistle(C,scene,state,tool,pet);
 const loot=scene.loot=drops(C,scene,state,ground,field,boss,lakeAt,s=>pipe.toast(s));
 let hitBox,gardenAt,gardenRevision,cargoRevision;
 const {mesh,setFrame}=weaponRenderer(C,scene,24000,2000),M=C.Matrix4,V=C.Cartesian3;
 const sight=document.createElement('div');
 sight.className='hd-sight';sight.hidden=true;document.body.append(sight);
 const flash=document.createElement('div');
 flash.className='hd-danger';flash.hidden=true;flash.setAttribute('aria-hidden','true');
 flash.innerHTML='<i></i><strong></strong>';document.body.append(flash);
 function warning(dt){
   const p=state.danger;
   state.parry=Math.max(0,(state.parry||0)-dt);
   flash.hidden=!active||(!p&&!state.parry);
   if(flash.hidden)return;
   const center=M.multiplyByPoint(frame,new V(0,0,1.68),new V());
   const anchor=C.SceneTransforms.worldToWindowCoordinates(scene,center);
   const urgent=p&&p.left<=.245;
   const size=Math.min(innerHeight*.73,Math.max(120,innerHeight*4.5/(state.follow?.range||state.range)));
   flash.style.left=(anchor?.x??innerWidth/2)+'px';flash.style.top=(anchor?.y??innerHeight/2)+'px';
   flash.style.height=size+'px';flash.style.width=size*.74+'px';
   flash.style.color=state.parry?'#65fff2':urgent?'#fffcac':'#ff754b';
   flash.style.opacity=urgent||state.parry?1:.63+.29*(1-p.left/p.wind);
   flash.firstChild.style.transform='rotate('+((p?.bearing||0)-(state.follow?.heading??state.heading))+'rad)';
   flash.lastChild.textContent=state.parry?'BLOQUEO':urgent?'¡ESQUIVA!':p.move;
   flash.classList.toggle('now',!!urgent);
 }
 let active=false,blade,prior,draw=0,delay=0,serial=0,origin,frame,lastDeck;
 belt.bar.hidden=true;
 const allowed=()=>tool.id!=='none'&&active;
 function placeSight(pixel){
   sight.style.left=pixel.left+'px';sight.style.top=pixel.top+'px';
 }
 function track(e){
   tool.orbiting=!!(e.buttons&2)&&!(tool.id==='bow'&&tool.down);
   tool.panTime=.09;
   tool.cursor=tool.riderAim?null:{x:e.clientX,y:e.clientY};tool.touchCursor=e.pointerType==='touch'||tool.riderAim;
   if(!sight.hidden){
     const pixel=cursorPixel(canvas,tool.cursor);
     if(pixel)placeSight(pixel);
   }
 }
 // Avoid synchronous GPU readback on every pointer movement. Depth
 // affects only convergence, never the pixel under the reticle.
 let nextDepth=0,panTouch;
 scene.postRender.addEventListener(()=>{
   if(active)assist.update(frame);
   if(state.scout?.giant&&tool.focused){
     const a=state.scout;
     if(!active)assist.update(C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(a.lon,a.lat,a.altitude)));
     const r=tool.tracking;
     if(r)applyScoutTracking(a,r,performance.now());
   }
   if(!active||tool.id!=='bow'||!tool.down||tool.block||tool.tracking)return;
   const now=performance.now();
   if(now<nextDepth)return;
   nextDepth=now+83;
   tool.cursorDepth=cursorDepth(C,scene,cursorPixel(canvas,tool.cursor));
 });
 canvas.addEventListener('pointercancel',line.input.lost);
 canvas.addEventListener('lostpointercapture',line.input.lost);
 let ropeClick;
 function tapAction(e){
   if(active&&pipe.clicked(e))return true;
   if(!tool.mounted&&(e.pointerType!=='touch'||['none','flute'].includes(tool.id)||pet.tapTarget(e))&&pet.clicked(e))return true;
   if(state.scout&&!tool.mounted)return false;
   if(e.button===0&&active&&(!allowed()||e.pointerType==='touch')&&hitBox&&Math.abs(e.clientX-hitBox.x)<hitBox.r&&e.clientY>hitBox.top&&e.clientY<hitBox.bottom){
     belt.reveal();return true;
   }
   if(active&&tool.id==='flute'&&e.button===0&&!tool.block){pipe.call();return true}
   return false;
 }
 function deferredTap(e){
   if(e.button!==0||!['touch','mouse'].includes(e.pointerType))return false;
   if(['none','flute'].includes(tool.id))return true;
   if(!tool.mounted&&pet.tapTarget(e))return true;
   return e.pointerType==='touch'&&active&&hitBox&&Math.abs(e.clientX-hitBox.x)<hitBox.r&&e.clientY>hitBox.top&&e.clientY<hitBox.bottom;
 }
 function completeTouchTap(e){
   if(e.pointerType==='touch'&&active&&line.mode==='taser')return line.command('pin');
   return deferredTap(e)&&tapAction(e);
 }
 // Screen-centre shooting is exclusive to the seated giant rider. The
 // input recognizer calls these only after resolving tap versus orbit.
 const canMountedFire=()=>active&&state.scout?.seated&&state.scout.giant&&
   hasArm(state,'R')&&hasArm(state,'L')&&!tool.block;
 function startMountedDraw(id){
   if(!canMountedFire()||tool.fire||tool.down)return;
   if(tool.id!=='bow')belt.select(2);
   tool.riderAim=true;tool.cursor=null;tool.touchCursor=true;tool.orbiting=false;
   tool.pointer=id;tool.down=true;tool.held=tool.pull=0;tool.cursorDepth=undefined;
   if(line.held&&line.mode!=='taser')line.reset();
 }
 function fireMounted(id){
   if(!canMountedFire()||tool.fire||tool.down&&tool.pointer!==id){cancelMounted(id);return}
   if(tool.id!=='bow')belt.select(2);
   tool.riderAim=true;tool.cursor=null;tool.touchCursor=true;
   // Resolve the target and hand after the rider has turned this frame,
   // not from the previous frame's (possibly banking) mount position.
   tool.cursorDepth=cursorDepth(C,scene,cursorPixel(canvas));
   tool.fire={direct:true,type:tool.ammo,lock:scene.bowFocus,draw:max(.24,tool.pointer===id?tool.pull:0)};
   tool.down=false;tool.held=0;tool.pointer=null;draw=0;
 }
 function cancelMounted(id){
   if(tool.pointer!==id)return;
   tool.down=false;tool.pointer=null;tool.held=tool.pull=draw=0;tool.cursorDepth=undefined;
 }
 function down(e){
   if(tool.air&&e.pointerType==='touch')return false;
   if(active&&tool.air&&line.held&&line.mode!=='taser'&&e.button===0)line.reset();
   if(active&&line.held&&line.mode!=='taser'){
     if(e.button===2){
       ropeClick={id:e.pointerId,link:line.link,x:e.clientX,y:e.clientY};
       tool.orbiting=true;return false;
     }
     if(line.input.down(e))return true;
   }
   if(active&&e.button===0&&line.mode==='taser'){
     if(e.pointerType==='touch')return false;
     e.preventDefault();return line.command('pin');
   }
   if(line.crossing&&e.button===0)return true;
   if(active&&(tool.id==='bow'||tool.tracking)&&tool.down&&e.pointerType==='touch'&&e.pointerId!==tool.pointer){
     panTouch={id:e.pointerId,x:e.clientX,y:e.clientY};
     canvas.setPointerCapture(e.pointerId);e.preventDefault();return true;
   }
   if(e.button===2){tool.orbiting=true;assist.manual();if(tool.focused||tool.id==='bow')return false}
   // A tap-only interaction must not consume the first finger down on
   // Android: it may be the beginning of a camera drag or pinch.
   if(deferredTap(e))return false;
   if(e.pointerType!=='touch'&&tapAction(e))return true;
   if(state.scout&&!tool.mounted)return false;
   if(active&&belt.guard(e)){canvas.setPointerCapture(e.pointerId);e.preventDefault();return true}
   if(tool.block)return true;
   if(!allowed()||e.button!==0)return false;
   if(tool.down)return true;
   if(tool.id==='bow'){
     track(e);nextDepth=0;tool.cursorDepth=undefined;
     if(!tool.focused)tool.aimBearing=state.bearing??state.travel??state.heading;
   }
   canvas.setPointerCapture(e.pointerId);tool.down=true;tool.pointer=e.pointerId;tool.held=0;
   belt.point(e,canvas.getBoundingClientRect());e.preventDefault();return true;
 }
 function move(e){
   if(tool.air&&e.pointerType==='touch')return false;
   if(ropeClick?.id===e.pointerId&&Math.hypot(e.clientX-ropeClick.x,e.clientY-ropeClick.y)>5)ropeClick=null;
   if(line.input.move(e))return true;
   if(panTouch&&e.pointerId===panTouch.id){
     assist.manual();
     rotate(e.clientX-panTouch.x,e.clientY-panTouch.y);tool.cursorDepth=undefined;
     panTouch.x=e.clientX;panTouch.y=e.clientY;return true;
   }
   if(e.pointerType==='mouse'&&tool.id==='bow'&&tool.down&&e.pointerId===tool.pointer){
     // Chorded mouse buttons produce a pointermove instead of pointerup
     // when the left button is released while the right is still held.
     if(e.button===0&&!(e.buttons&1))return release(e);
     const last=tool.cursor;
     if(last&&(e.buttons&2||e.shiftKey&&!tool.air)){
       assist.manual();
       const dx=e.clientX-last.x,dy=e.clientY-last.y;
       if(tool.mounted&&tool.tracking)orbitFocus(tool.tracking,-dx*.006,dy*.14*Math.PI/180);
       else if(tool.mounted)pet.steer(dx,dy);
       else rotate(dx,dy);
       tool.cursorDepth=undefined;
       track(e);return true;
     }
   }
   if(e.pointerType==='mouse'||tool.down&&e.pointerId===tool.pointer)track(e);
   if(!allowed()||state.scout&&!tool.mounted||tool.id==='flute'||e.buttons&2||tool.down&&e.pointerId!==tool.pointer)return false;
   if(e.pointerType==='mouse'||tool.down)belt.point(e,canvas.getBoundingClientRect());
   return true;
 }
 function release(e){
   if(line.input.up(e))return true;
   if(panTouch&&e.pointerId===panTouch.id){panTouch=null;return true}
   if(e.button===2){
     tool.orbiting=false;
     if(ropeClick?.id===e.pointerId&&ropeClick.link===line.link&&Math.hypot(e.clientX-ropeClick.x,e.clientY-ropeClick.y)<=5)line.command('cancel');
     ropeClick=null;
   }
   if(belt.unguard(e))return true;
   if(tool.pointer!==e.pointerId)return false;
   if(tool.id==='bow'&&active){
     draw=0;
     // Sample the last displayed hand and target before resetting the draw.
     track(e);
     const pixel=cursorPixel(canvas,tool.cursor);
     const target=bowTarget(C,scene,frame,pixel,tool.tracking?undefined:cursorDepth(C,scene,pixel),state.bearing??state.heading,tool.longShot);
     const grip=character.debug?.joints?.[26]?.slice();
     tool.fire={type:tool.ammo,lock:scene.bowFocus,draw:max(.24,tool.pull),target,grip,origin,assist:assist.release(pixel)};
     tool.cursorDepth=undefined;
   }
   panTouch=null;tool.down=false;tool.held=0;tool.pointer=null;
   return true;
 }
 function cameraGesture(ids){
   for(const pointerId of ids)line.input.lost({pointerId});
   if(ids.includes(tool.pointer)){
     tool.down=false;tool.pointer=null;tool.held=tool.pull=draw=0;
     blade=prior=null;
   }
   if(ids.includes(tool.guardPointer)){tool.guardPointer=null;tool.block=false}
   assist.manual();
   if(panTouch&&ids.includes(panTouch.id))panTouch=null;
   tool.cursorDepth=undefined;
 }
 function cancel(){ropeClick=null;line.input.clear();panTouch=null;assist.reset();tool.orbiting=false;draw=0;belt.cancel();blade=prior=null}
 function begin(dt,playing){
   pipe.tick(dt);
   tool.air=!!(state.scout?.seated||state.deck?.escort);
   tool.riderAim=!!(state.scout?.seated&&state.scout.giant);
   tool.longShot=tool.air&&!['taser','rope'].includes(tool.ammo);
   active=!!playing&&!state.dead&&!state.body.ragdoll&&!state.body.ledge&&(tool.air||state.body.action!=='Sit');
   if(state.deck!==lastDeck){arrows.length=0;cancel();line.reset();fx.clear();origin=null;lastDeck=state.deck}
   if(!!tool.mounted!==!!state.scout?.giant){
     cancel();tool.mounted=!!state.scout?.giant;
     line.reset();arrows.length=0;
     if(tool.mounted){belt.select(2);selector.select(0);tool.cursor=null;selector.show(false);pipe.show()}
   }
   if(tool.mounted&&!tool.air){
     active=false;
     state.tool=null;belt.show(false);sight.hidden=true;
     assist.begin(dt);
     const pan=edgePan(canvas,tool,dt);
     if(pan&&tool.tracking)orbitFocus(tool.tracking,0,pan[1]*.14*Math.PI/180);
     else if(pan)pet.steer(-pan[0],pan[1]);
     return;
   }
   if(!active){selector.show(false);pipe.show();if(state.dead||state.free||state.scout||state.map)line.reset();cancel();tool.aim=tool.aimTime=tool.guardMix=tool.guardMixTime=0;sight.hidden=true;belt.show(false);state.tool=null;return}
   if(tool.id!=='none'&&(!hasArm(state,'R')||!hasArm(state,'L')))belt.select(0);
   else if(tool.riderAim&&tool.id!=='bow')belt.select(2);
   if(tool.riderAim){tool.cursor=null;tool.touchCursor=true}
   if(!hasArm(state,'L'))tool.block=false;
   if(serial!==tool.serial){panTouch=null;serial=tool.serial;blade=prior=null;delay=0}
   // The same lateral motion projects in opposite directions from the front and back.
   const facing=Math.cos((state.bearing??state.heading)-(state.follow?.heading??state.heading));
   const sign=-Math.sign(facing);
   if(Math.abs(facing)>.14&&sign!==tool.pointerSign){
     tool.pointerSign=sign;blade=prior=null;
     tool.flip=.23;
   }
   tool.flip=max(0,(tool.flip||0)-dt);
   // Hold at an edge to orbit, including while a target is locked.
   const pan=edgePan(canvas,tool,dt);
   tool.panTime=Math.max(0,(tool.panTime||0)-dt);
   if(pan&&tool.mounted){
     if(tool.tracking)orbitFocus(tool.tracking,0,pan[1]*.14*Math.PI/180);
     else pet.steer(-pan[0],pan[1]);
   }else if(pan)rotate(...pan);
   belt.tick(dt);delay=max(0,delay-dt);
   const stage=drawStage(tool);
   if(stage&&stage!==draw)scene.foley?.('draw',stage/4);
   draw=stage;
   assist.begin(dt);
   state.tool=tool;
 }
 function geographic(p){
   return {...point(origin,p[0],p[1]),z:origin.z+p[2]};
 }
 // Body transforms remain constant from pose evaluation to the end of this frame.
 const posed=new Map();
 function deckPoint(p){
   const q=C.Cartographic.fromCartesian(M.multiplyByPoint(frame,new V(...p),new V()));
   return {lon:q.longitude*180/Math.PI,lat:q.latitude*180/Math.PI,z:q.height};
 }
 function volume(p,r){
   if(state.deck){
     const deck=state.deck,x=deck.x+p[0],y=origin.z+p[2],z=deck.z-p[1];
     const plants=boss.streets?.chart?.cuts?.candidates(x,y,z,r);
     const actors=field.weaponSpirits?.length?wounds.candidates(deckPoint(p),r,posed):null;
     if(actors)actors.animals=[];
     const local={animals:(deck.wildlife||[]).filter(a=>!a.dead&&a.contact&&a.rigSize&&
       hypot(a.x-x,a.z-z)<r+2+a.contact.height*3),spirits:[],index:posed};
     return {actors,local,plants};
   }
   const q=geographic(p);
   return {plants:flora.candidates(q,r),rocks:scree?.candidates(q,r),actors:wounds.candidates(q,r,posed)};
 }
 function contact(p,r,sword,velocity,near){
   const [x,y,z]=p;
   const impact=(key,incidence=1)=>{
     const power=Math.min(1.45,.14+hypot(...velocity)/(sword?17:42));
     scene.foley?.(key,power*incidence,0,{local:[x,y,z+origin.z-(state.deck?.y??state.walkZ)]});
     return true;
   };
   const deck=state.deck;
   const damage=sword?.4:near?.bolt?.mounted ? .22+.32*near.bolt.draw : .22;
   function whaleHit(){
     if(near?.bolt?.mounted)pipe.toast('Impacto · '+Math.round(near.bolt.distance)+' m');
     return impact('skin');
   }
   if(deck){
     const chart=boss.streets?.chart;
     const X=deck.x+x,Y=origin.z+z,Z=deck.z-y;
     if(deck.v7){
       if(deck.v7.hit(X,Y,Z,r+(sword?.58:.16)))return impact(sword?'stone':'arrowRock');
       if(near.local.animals.length&&wounds.weaponHit({...point({lon:0,lat:0},X,-Z),z:Y},r,velocity,sword,near.local))return impact('skin');
       return false;
     }
     if(chart){
       const plant=chart.cuts?.strike(near.plants,X,Y,Z,r,sword?'sword':'arrow',origin,velocity);
       if(plant==='leaf'){
         if(!near.rustled){impact('leaf',.65);near.rustled=true}
         if(!sword)for(let i=0;i<3;i++)velocity[i]*=.993;
       }else if(plant==='wood')return impact(sword?'chop':'arrowWood');
       else if(plant==='plant')return impact('leaf');
       else if(plant==='stone')return impact(sword?'stone':'arrowRock');
       // Deck residents use a virtual metre chart. Spirits keep their
       // Earth coordinates and cannot enter the local collision query.
       if(near.local.animals.length&&wounds.weaponHit({...point({lon:0,lat:0},X,-Z),z:Y},r,velocity,sword,near.local))return impact('skin');
       if(chart.town.hit?.(X,Y,Z,r,sword))return impact(sword?'stone':'arrowRock');
       const floor=chart.solidAt?chart.solidAt(X,Y,Z,r):chart.groundAt(X,Z);
       if(floor?.terrain&&Y<=floor.height+r&&Y>=floor.base-r){
         if(!near.blast&&hypot(x,y)>.76&&Y>floor.height-1)chart.cuts?.dig(X,Z,sword?.4455:.2);
         return impact(sword?'stone':'arrowRock');
       }
       if(boss.hitDeck(X,Y,Z,r,damage))return whaleHit();
     }else{
       const city=boss.streets?.damage,material=city?.contact(X,Y,Z,r,false);
       if(material){
         city.breakAt(X,Y,Z,sword?.43:.17,material);
         return impact(material.car?'shield':sword?'stone':'arrowRock');
       }
     }
     return !!near.actors?.spirits.length&&wounds.weaponHit(deckPoint(p),r,velocity,sword,near.actors)&&impact('skin');
   }
   const q=geographic(p);
   const weapon=sword?'sword':'arrow';
   const mineral=field.caves?.mine(q,r);
   if(mineral){drop(q,mineral);return impact(sword?'stone':'arrowRock')}
   if(roots.damage(q,near?.blast?3.4:sword?.84:.46,origin))return impact(sword?'chop':'arrowWood');
   const plant=(flora.logs.length||near?.plants?.length!==0)&&flora.strike(q,r,weapon,near?.plants,velocity,origin);
   if(plant?.leaf){
     if(!near?.rustled){
       impact('leaf',.65);
       if(near)near.rustled=true;
     }
     if(!sword)for(let i=0;i<3;i++)velocity[i]*=.993;
   }else if(plant)return impact(plant.tree||plant.va?(sword?'chop':'arrowWood'):'leaf');
   if(near?.rocks?.length!==0&&scree?.strike(q,r,weapon,near?.rocks))return impact(sword?'stone':'arrowRock');
   if(field.grassStrike?.(q,r,weapon)&&!sword&&!near?.rustled){impact('leaf',.5);if(near)near.rustled=true}
   const terrain=weaponTerrain(q,r,weapon,scene,field,ground,lakeAt);
   if(terrain){
     if(terrain.material==='leaf')return impact('leaf');
     if(!near.blast&&hypot(x,y)>.76&&terrain.soil!==undefined){
       // Sample the existing continuous terrain profile at the actual hit.
       drop(q,'stone',1,'soil');
       field.quarry({lon:q.lon,lat:q.lat},{angle:state.heading,radius:.55,mesh:1,depth:sword?.4455:.2});
     }
     return impact(sword?'stone':'arrowRock',.45+.55*Math.abs(velocity[2])/max(.01,hypot(...velocity)));
   }
   if(near?.bolt?.mounted){
     if(boss.hitFlight(q,r,damage))return whaleHit();
   }else if(boss.hit?.(q,r,damage,undefined,near?.actors?.index))return whaleHit();
   if(near?.actors&&!near.actors.animals.length&&!near.actors.spirits.length)return false;
   return wounds.weaponHit(q,r,velocity,sword,near?.actors)&&impact('skin');
 }
 function finish(dt,visible){
   saddle(!!(active&&tool.air&&visible&&tool.id==='bow'&&character.debug?.joints),tool.riderAim,!!(active||state.scout?.giant));
   posed.clear();mesh.clear();hitBox=null;sight.hidden=flash.hidden=true;
   if(state.scout||pet.phase==='released'||(!active&&pet.phase!=='away'&&(state.free||state.dead)))pet.draw(dt);
   if(!active||state.body.ragdoll||state.body.ledge||!visible||!character.debug?.joints){loot.draw(0,frame,visible?origin:null);
     garden.mesh.clear();cargo.mesh.clear();gardenAt=null;
     if(roots.feeding&&!state.deck&&Number.isFinite(state.walkZ)){
       const p={lon:state.lon,lat:state.lat,z:state.walkZ};
       cargo.setFrame(C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(p.lon,p.lat,p.z)));
       roots.draw(cargo.mesh,p,true);
     }
     if(!state.scout?.giant)assist.reset();
     selector.show(false);pipe.show();belt.show(false);blade=prior=null;return}
   const {deck,body}=state;
   const lift=deck?.mount?.riding?deck.mount.seat:deck?.escort?-.79:swimLift(deck,body.immersionBlend||0);
   const z=deck?deck.y+body.lift+.025+lift:character.debug.height;
   const previous=origin;
   origin=deck?{x:deck.x,y:-deck.z,z}:{lon:state.lon,lat:state.lat,z};
   frame=deck?.frame||C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(state.lon,state.lat,z));
   if(lift&&deck.frame)frame=C.Matrix4.multiplyByTranslation(deck.frame,new V(0,0,lift),new C.Matrix4());
   setFrame(frame);warning(dt);loot.draw(dt,frame,origin);
   const shift=previous?relative(origin,previous):[0,0,0];
   const wind=deck?[0,0,0]:[state.air?.u||0,state.air?.v||0,state.air?.w||0];
   if(!deck&&state.foodShot?.pos){
    const p=relative(origin,state.foodShot.pos);
    mesh.segment(p,add(p,[0,0,.26]),.34,.34,0xed8d46);
   }
   if(!deck&&state.mealFlash){
    const p=relative(origin,state.mealFlash.q);
    if(state.mealFlash.hot)fx.fire(p,2);
    else for(let i=0;i<16;i++)fx.zap(add(p,[.38*Math.sin(i*7),.3*Math.cos(i*2),i*1.2]));
    state.mealFlash=null;
   }
   fx.draw(dt,frame,shift,wind);
   if(deck){
     garden.mesh.clear();cargo.mesh.clear();gardenAt=null;
   }else{
     roots.survey(origin,dt);
     // Keep stationary roots in their own ENU frame across camera motion.
     const rebase=!gardenAt||hypot(...relative(gardenAt,origin))>23;
     if(rebase||cargoRevision!==roots.moving){
       cargo.mesh.clear();cargo.setFrame(frame);roots.draw(cargo.mesh,origin,true);
       cargoRevision=roots.moving;
     }
     if(rebase||roots.revision!==gardenRevision){
       garden.mesh.clear();garden.setFrame(frame);roots.draw(garden.mesh,origin,false);
       gardenAt=origin;gardenRevision=roots.revision;
     }
   }
   const head=M.multiplyByPoint(frame,new V(0,0,3.62),new V());
   const pt=C.SceneTransforms.worldToWindowCoordinates(scene,head);
   belt.show(!tool.mounted,pt?.x,pt?pt.y-40:58);
   const feet=C.SceneTransforms.worldToWindowCoordinates(scene,M.multiplyByPoint(frame,new V(0,0,0),new V()));
   if(pt&&feet)hitBox={x:(pt.x+feet.x)*.5,r:max(19,Math.abs(feet.y-pt.y)*.225),top:min(pt.y,feet.y),bottom:max(pt.y,feet.y)};
   pipe.show(pt?.x??innerWidth/2,pt&&feet?(pt.y+feet.y)*.5:innerHeight/2);
   selector.show(true,pt?.x??innerWidth/2,pt&&feet?(pt.y+feet.y)*.5:innerHeight/2,line.mode,line.posture);
   const hands=character.debug.joints;
   if(!state.scout&&pet.phase!=='released')pet.draw(dt,frame,hands);
   const heading=state.bearing??state.heading;
   if(tool.shield&&hasArm(state,'L'))mesh.shield(hands,heading,tool.guardMix,tool.guardAngle,-1,tool.id==='bow'||tool.id==='flute'&&!tool.perch);
   if(tool.id==='flute'&&!body.caress)mesh.flute(hands,tool.perch||tool.block,heading);
   if(line.held||line.crossing){blade=prior=null}
   else if(tool.id==='sword'){
     const next=heldSword(hands,heading,tool.guardMix,tool);
     next.scale=state.swordScale||1;
     if(next.scale!==1)next.tip=add(next.hand,next.axis,1.99*next.scale);
     if(tool.block||tool.guardMix>.01)blade=prior=null;
     const speed=prior?hypot(tool.x-prior.x,tool.y-prior.y)/max(.001,dt):0;
     if(blade&&!tool.flip&&speed>.87&&!delay){
       const volumeOfSwing=swingStrength(blade,next,dt,speed);
       if(volumeOfSwing)scene.foley?.('swing',volumeOfSwing,0,{local:next.tip});
       const impulse=add(next.tip,blade.tip,-1).map(x=>x/max(.03,dt));
       const near=volume([0,0,0],.26+max(...[blade,next].flatMap(g=>[g.hand,g.tip]).map(p=>hypot(p[0],p[1]))));
       if(sweep(blade,next,(p,r)=>contact(p,r,true,impulse,near)))delay=.19;
     }
     if(!tool.block&&tool.guardMix<=.01){blade=next;prior={x:tool.x,y:tool.y}}
     mesh.sword(next);
   }else if(tool.id==='bow'){
     const {grip,nock,dir}=heldBow(hands,heading,tool.guardMix);
     const ready=!tool.block&&tool.guardMix<.02;
     const direct=tool.riderAim&&character.debug.riderFrame;
     // The character is drawn in the mount's saddle frame, but
     // arrows use ENU. Convert the actual hand and launch direction once.
     const toENU=direct?M.multiply(M.inverseTransformation(frame,new M()),character.debug.riderFrame,new M()):null;
     const convert=(p,vector=false)=>{
       if(!toENU)return p;
       const q=(vector?M.multiplyByPointAsVector:M.multiplyByPoint)(toENU,new V(...p),new V());
       return [q.x,q.y,q.z];
     };
     const axis=ready&&tool.bowTarget?bowAxis(grip,tool.bowTarget,max(.24,tool.fire?.draw??tool.pull),direct?undefined:tool.assist):dir;
     // Keep the loaded shaft through the rest during rapid camera turns.
     const string=ready?add(grip,axis,-hypot(...add(nock,grip,-1))):nock;
     mesh.bow(convert(grip),convert(string),convert(axis,true),!tool.fire&&ready,-.14+.68*(body.immersionBlend||0),tool.ammo);
     const pixel=cursorPixel(canvas,tool.riderAim?null:tool.cursor);
     sight.classList.toggle('charging',!!(tool.riderAim&&tool.down));
     sight.style.setProperty('--charge',(.23+tool.pull*.77)*360+'deg');
     if(pixel&&ready&&(!tool.tracking||tool.riderAim)){
       sight.hidden=false;
       placeSight(pixel);
     }
     if(tool.fire){
       const fire=tool.fire,rest=fire.direct?convert(grip):fire.grip??grip;
       const launch=fire.direct?convert(axis,true):fire.target?bowAxis(rest,fire.target,fire.draw,fire.assist):axis;
       const wired=fire.type==='rope'||fire.type==='taser';
       if(tool.air&&line.held)line.reset();
       const a=shot(add(rest,launch,arrowRest),launch,fire.draw,tool.air&&!wired);
       if(!wired&&state.bowScale>1)a.v=a.v.map(x=>x*state.bowScale);
       if(a.mounted&&!deck&&fire.lock===boss&&boss.pose)a.host={...boss.pose};
       scene.foley?.('bow',fire.draw,0,{local:rest});
       a.type=fire.type;a.target=fire.type==='seek'?fire.lock:null;
       if(a.type==='rope'||a.type==='taser'){
         for(let j=arrows.length-1;j>=0;j--)if(['rope','taser'].includes(arrows[j].type))arrows.splice(j,1);
       }
       a.origin=fire.origin??origin;arrows.push(a);
       if(arrows.length>18)arrows.shift();
       tool.fire=null;
     }
   }
   for(let i=arrows.length-1;i>=0;i--){
     const a=arrows[i],base=a.origin;
     const delta=deck?[base.x-origin.x,base.y-origin.y]:offset(origin,base);
     a.p=add(a.p,[...delta,base.z-origin.z]);a.origin=origin;
     // A focused bolt shares the migrating body's translation, never its
     // steering. Distance is integrated from flight, independent of the rider.
     if(a.host&&boss.pose){
       const delta=[...offset(a.host,boss.pose),boss.pose.z-a.host.z];
       if(hypot(...delta)>350){arrows.splice(i,1);continue}
       a.p=add(a.p,delta);a.host={...boss.pose};
     }
     if(a.age>(a.stuck?3.2:8)||!a.mounted&&hypot(...a.p)>370){arrows.splice(i,1);continue}
     if(!a.stuck){
       if(a.type==='seek'&&!(a.mounted&&a.target===boss))guidance(a,dt,origin,deck?.wildlife??[...fauna.actors,...(field.weaponSpirits||[])],state);
       const near=volume(a.p,.22+dt*(hypot(...a.v)+hypot(...wind)+2));
       near.blast=a.type==='blast';near.bolt=a;
       const wired=a.type==='rope'||a.type==='taser';
       fly(a,dt,wind,(p,last,v)=>{
         if(wired){
           const target=grappleTarget(absolute(origin,p),deck,near,wounds,boss,scene,roots,a.type,ground,lakeAt,flora,scree,v);
           if(target===undefined)return false;
           if(target&&!(a.type==='taser'&&!target.actor)){
             a.attached=true;line.attach(target,a.type);scene.foley?.('arrowWood',.7,0,{local:p});
           }
           return true;
         }
         return contact(p,.057,false,v,near);
       });
       if(a.expired||a.attached){arrows.splice(i,1);continue}
       if(a.stuck&&(a.type==='blast'||a.type==='fire')){
         specialHit(a.type,a.p,origin,context);
         if(a.type==='blast'){arrows.splice(i,1);continue}
       }
     }else a.age+=dt;
     if(a.type==='fire'&&(a.flare=(a.flare||0)-dt)<=0){
       a.flare=.085;
       if(origin.z+a.p[2]>(deck?.lake??0))fx.fire(a.p,a.stuck?1.12:.54);
     }
     if(a.mounted&&!a.stuck)mesh.segment(a.p,add(a.p,a.axis,-min(a.distance,12)),.26,.26,0xffe6ac,undefined,.06);
     mesh.arrow(a.p,a.axis,a.type);
   }
   line.draw(dt,origin,frame,hands,arrows);
 }
 function toggleFocus(){
   if(!active&&!state.scout?.giant)return;
   if(tool.focused&&state.scout?.giant)scene.giantPrey?.orders?.delete(state.scout.giant.id);
   assist.focus(!tool.focused);
 }
 return {cameraGesture,mountedPointer:track,pet,pipe,line,loot,selector,begin,finish,belt,down,move,release,completeTouchTap,startMountedDraw,fireMounted,cancelMounted,cancel,arrows,toggleFocus,cycle:assist.cycle};
}
