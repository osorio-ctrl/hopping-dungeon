import {giyerno} from './giyerno.js';
import {toolbelt} from './toolbelt.js';
import {add,forward,swordGrip,bowLine,sweep,shot,fly,weaponRenderer} from './weapons.js';
import {offset,point} from '../magic/coordinates.js';
import {splinters} from '../combat/harvest.js';
import {hasArm} from '../combat/injury.js';

const {min,max,hypot,atan2}=Math;
export function playTools(C,scene,state,character,flora,scree,boss,wounds,ground,field){
 const belt=toolbelt(),{tool}=belt,arrows=[],canvas=scene.canvas;
 const pet=giyerno(C,scene,state,tool,ground);
 let hitBox;
 const {mesh,setFrame}=weaponRenderer(C,scene),M=C.Matrix4,V=C.Cartesian3,camera=scene.camera;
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
   const anchor=tool.first?null:C.SceneTransforms.worldToWindowCoordinates(scene,center);
   const urgent=p&&p.left<=.245;
   const size=tool.first?180:Math.min(innerHeight*.73,Math.max(120,innerHeight*4.5/(state.follow?.range||state.range)));
   flash.style.left=(anchor?.x??innerWidth/2)+'px';flash.style.top=(anchor?.y??innerHeight/2)+'px';
   flash.style.height=size+'px';flash.style.width=size*(tool.first?1:.74)+'px';
   flash.style.color=state.parry?'#65fff2':urgent?'#fffcac':'#ff754b';
   flash.style.opacity=urgent||state.parry?1:.63+.29*(1-p.left/p.wind);
   flash.firstChild.style.transform='rotate('+((p?.bearing||0)-(tool.first?tool.yaw:state.follow?.heading??state.heading))+'rad)';
   flash.lastChild.textContent=state.parry?'BLOQUEO':urgent?'¡ESQUIVA!':p.move;
   flash.classList.toggle('now',!!urgent);
 }
 let active=false,blade,prior,delay=0,serial=0,origin,frame,lastDeck;
 belt.bar.hidden=true;
 const allowed=()=>tool.id!=='none'&&active;
 function down(e){
   if(pet.clicked(e))return true;
   if(state.scout)return false;
   if(e.button===0&&active&&!tool.first&&hitBox&&Math.abs(e.clientX-hitBox.x)<hitBox.r&&e.clientY>hitBox.top&&e.clientY<hitBox.bottom){
     belt.reveal();return true;
   }
   if(active&&tool.id==='flute'&&e.button===0&&!tool.block){pet.call();return true}
   if(active&&belt.guard(e)){canvas.setPointerCapture(e.pointerId);e.preventDefault();return true}
   if(tool.block)return true;
   if(!allowed()||e.button!==0)return false;
   if(tool.down)return true;
   canvas.setPointerCapture(e.pointerId);tool.down=true;tool.pointer=e.pointerId;tool.held=0;
   belt.point(e,canvas.getBoundingClientRect());e.preventDefault();return true;
 }
 function move(e){
   if(!allowed()||state.scout||tool.id==='flute'||e.buttons&2||tool.down&&e.pointerId!==tool.pointer)return false;
   if(e.pointerType==='mouse'||tool.down)belt.point(e,canvas.getBoundingClientRect());
   return true;
 }
 function release(e){
   if(belt.unguard(e))return true;
   if(tool.pointer!==e.pointerId)return false;
   if(tool.id==='bow'&&active){
     tool.fire={draw:max(.24,tool.pull),first:tool.first,yaw:tool.yaw,pitch:tool.pitch};
     if(tool.first){state.heading=tool.yaw;state.tilt=max(7,min(34,-tool.pitch*57.3));tool.tx=tool.ty=0}
   }
   tool.down=tool.first=false;tool.held=0;tool.pointer=null;
   return true;
 }
 function cancel(){belt.cancel();blade=prior=null}
 function begin(dt,playing){
   active=!!playing&&!state.dead&&state.body.action!=='Sit';
   if(state.deck!==lastDeck){arrows.length=0;cancel();lastDeck=state.deck}
   if(!active){cancel();sight.hidden=true;belt.show(false);state.tool=null;return}
   if(tool.id!=='none'&&(!hasArm(state,'R')||!hasArm(state,'L')))belt.select(0);
   if(!hasArm(state,'L'))tool.block=false;
   if(serial!==tool.serial){serial=tool.serial;blade=prior=null;delay=0}
   belt.tick(dt);delay=max(0,delay-dt);
   state.tool=tool;
   if(tool.first&&!Number.isFinite(tool.yaw))tool.yaw=state.heading;
 }
 function firstPerson(){
   if(!active||!tool.first)return;
   const loc=state.deck?.frame||C.Transforms.eastNorthUpToFixedFrame(
     V.fromDegrees(state.lon,state.lat,state.walkZ+state.body.lift+(state.body.swimming?-.78:.025)));
   const eye=M.multiplyByTranslation(loc,new V(0,0,2.57),new M());
   camera.lookAtTransform(eye,new C.HeadingPitchRange(tool.yaw,tool.pitch,.005));
   state.aimView={heading:tool.yaw,pitch:-tool.pitch};
 }
 function geographic(p){
   return {...point(origin,p[0],p[1]),z:origin.z+p[2]};
 }
 // Body transforms remain constant from pose evaluation to the end of this frame.
 const posed=new Map();
 function volume(p,r){
   if(state.deck)return;
   const q=geographic(p);
   return {plants:flora.candidates(q,r),rocks:scree?.candidates(q,r),actors:wounds.candidates(q,r,posed)};
 }
 function contact(p,r,sword,velocity,near){
   const [x,y,z]=p;
   const deck=state.deck;
   if(deck){
     const city=boss.streets?.damage;
     if(!city)return false;
     const X=deck.x+x,Y=origin.z+z,Z=deck.z-y;
     const material=city.contact(X,Y,Z,r,false);
     if(!material)return false;
     if(sword)city.breakAt(X,Y,Z,.43,material);
     return true;
   }
   const q=geographic(p);
   if((flora.logs.length||near?.plants?.length!==0)&&flora.strike(q,r,sword,near?.plants,velocity))return true;
   if(near?.rocks?.length!==0&&scree?.strike(q,r,sword,near?.rocks))return true;
   const floor=ground.collision?ground.collision(q,r):ground(q.lon,q.lat);
   if(Number.isFinite(floor)&&q.z<=floor+r){
     if(sword&&hypot(x,y)>.76&&floor>.2){
       field.quarry({lon:q.lon,lat:q.lat},{angle:state.heading,radius:.55,mesh:1});
       splinters(scene,q,false,10);
     }
     return true;
   }
   if(near?.actors&&!near.actors.animals.length&&!near.actors.spirits.length)return false;
   return wounds.weaponHit(q,r,velocity,sword,near?.actors);
 }
 function aim(){
   const box=canvas.getBoundingClientRect();
   const x=(tool.tx+1)*box.width*.5,y=(1-tool.ty)*box.height*.5;
   sight.style.left=(box.left+(tool.first?box.width*.5:x))+'px';
   sight.style.top=(box.top+(tool.first?box.height*.5:y))+'px';
   if(tool.first)return;
   const ray=camera.getPickRay(new C.Cartesian2(x,y));
   if(!ray)return;
   const inv=M.inverseTransformation(frame,new M()),dir=M.multiplyByPointAsVector(inv,ray.direction,new V());
   const start=M.multiplyByPoint(inv,ray.origin,new V());
   // Intersect the local ground height field. No synchronous full-globe
   // triangle pick on every mouse move. Projectiles still hit real geometry.
   let d=60;
   if(!state.deck){
     const h=state.walkZ+state.body.lift;
     const above=t=>{
       const q=point(state,start.x+dir.x*t,start.y+dir.y*t);
       return h+start.z+dir.z*t-ground(q.lon,q.lat);
     };
     let lo=state.range+.8;
     for(let t=lo+1.5;t<122;t=t*1.25+2){
       if(above(t)<=0){
         let hi=t;
         for(let i=0;i<6;i++){const mid=(lo+hi)*.5;if(above(mid)>0)lo=mid;else hi=mid}
         d=hi;break;
       }
       lo=t;
     }
   }
   if(d<state.range+.8)d=state.range+6;
   const target=[start.x+dir.x*d,start.y+dir.y*d,start.z+dir.z*d-2.28];
   tool.yaw=atan2(target[0],target[1]);
   tool.pitch=max(-1.25,min(1.25,atan2(target[2],hypot(target[0],target[1]))));
 }
 function beforePose(){
   if(!active||tool.id!=='bow'||tool.block||tool.first)return;
   frame=state.deck?.frame||C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(
     state.lon,state.lat,state.walkZ+state.body.lift+(state.body.swimming?-.78:.025)));
   aim();
 }
 function finish(dt,visible){
   posed.clear();mesh.clear();hitBox=null;sight.hidden=flash.hidden=true;
   if(state.scout||pet.phase==='released'||(!active&&pet.phase!=='away'&&(state.free||state.dead)))pet.draw(dt);
   if(!active||!visible||!character.debug?.joints){belt.show(false);blade=prior=null;return}
   const {deck,body}=state;
   const z=deck?deck.y+body.lift+.025:character.debug.height;
   origin=deck?{x:deck.x,y:-deck.z,z}:{lon:state.lon,lat:state.lat,z};
   frame=deck?.frame||C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(state.lon,state.lat,z));
   setFrame(frame);warning(dt);
   const head=M.multiplyByPoint(frame,new V(0,0,3.62),new V());
   const pt=C.SceneTransforms.worldToWindowCoordinates(scene,head);
   belt.show(!tool.first,pt?.x,pt?pt.y-40:58);
   const feet=C.SceneTransforms.worldToWindowCoordinates(scene,M.multiplyByPoint(frame,new V(0,0,0),new V()));
   if(pt&&feet)hitBox={x:(pt.x+feet.x)*.5,r:max(19,Math.abs(feet.y-pt.y)*.225),top:min(pt.y,feet.y),bottom:max(pt.y,feet.y)};
   const hands=character.debug.joints;
   if(pet.phase!=='released')pet.draw(dt,frame,hands);
   const heading=state.follow?.heading??state.heading;
   if(tool.shield&&hasArm(state,'L')&&!tool.first)mesh.shield(hands,state.bearing??heading,tool.block,tool.guardAngle);
   if(tool.id==='flute')mesh.flute(hands,tool.perch||tool.block);
   if(tool.block){
     blade=prior=null;
     if(tool.id==='sword')mesh.sword({hand:hands[14],axis:forward(heading-1.2,.55)});
     if(tool.id==='bow'){
       const dir=forward(heading-1.15,-.3);
       mesh.bow(hands[14],add(hands[14],dir,-.34),dir,false);
     }
   }else if(tool.id==='sword'){
     const next=swordGrip(hands);
     const speed=prior?hypot(tool.x-prior.x,tool.y-prior.y)/max(.001,dt):0;
     if(blade&&speed>.87&&!delay){
       const impulse=add(next.tip,blade.tip,-1).map(x=>x/max(.03,dt));
       const near=volume([0,0,0],.26+max(...[blade,next].flatMap(g=>[g.hand,g.tip]).map(p=>hypot(p[0],p[1]))));
       if(sweep(blade,next,(p,r)=>contact(p,r,true,impulse,near)))delay=.19;
     }
     blade=next;prior={x:tool.x,y:tool.y};mesh.sword(next);
   }else if(tool.id==='bow'){
     sight.hidden=false;if(tool.first)aim();
     const dir=tool.first?forward(tool.yaw,tool.pitch):bowLine(hands[26],hands[14]);
     let grip=hands[26],nock=hands[14];
     if(tool.first){
       const right=forward(tool.yaw+Math.PI/2);
       grip=add(add([0,0,2.42],dir,.94),right,-.155);
       nock=add(grip,dir,-.95);
     }
     mesh.bow(grip,nock,dir,!tool.fire);
     if(tool.fire){
       const f=tool.fire,v=f.first?forward(f.yaw,f.pitch):dir;
       const from=f.first?add([0,0,2.57],v,.12):add(grip,v,.05);
       const a=shot(from,v,f.draw);
       a.origin=origin;arrows.push(a);
       if(arrows.length>18)arrows.shift();
       tool.fire=null;
     }
   }
   const wind=deck?[0,0,0]:[state.air?.u||0,state.air?.v||0,state.air?.w||0];
   for(let i=arrows.length-1;i>=0;i--){
     const a=arrows[i],base=a.origin;
     const delta=deck?[base.x-origin.x,base.y-origin.y]:offset(origin,base);
     a.p=add(a.p,[...delta,base.z-origin.z]);a.origin=origin;
     if(a.age>(a.stuck?3.2:8)||hypot(...a.p)>370){arrows.splice(i,1);continue}
     if(!a.stuck){
       const near=volume(a.p,.22+dt*(hypot(...a.v)+hypot(...wind)+2));
       fly(a,dt,wind,(p,last,v)=>contact(p,.057,false,v,near));
     }else a.age+=dt;
     mesh.arrow(a.p,a.axis);
   }
 }
 return {pet,begin,beforePose,finish,firstPerson,belt,down,move,release,cancel,arrows};
}
