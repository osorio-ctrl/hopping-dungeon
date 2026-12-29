import {toolbelt} from './toolbelt.js';
import {add,forward,edge,sweep,shot,fly,weaponRenderer} from './weapons.js';
import {offset,point} from '../magic/coordinates.js';
import {splinters} from '../combat/harvest.js';
import {hasArm} from '../combat/injury.js';

const {min,max,hypot,atan2}=Math;
export function playTools(C,scene,state,character,flora,scree,boss,wounds,ground,field){
 const belt=toolbelt(),{tool}=belt,arrows=[],canvas=scene.canvas;
 const {mesh,setFrame}=weaponRenderer(C,scene),M=C.Matrix4,V=C.Cartesian3,camera=scene.camera;
 const sight=document.createElement('div');
 sight.className='hd-sight';sight.hidden=true;document.body.append(sight);
 let active=false,blade,prior,delay=0,serial=0,origin,frame,lastDeck;
 belt.bar.hidden=true;
 const allowed=()=>tool.id!=='none'&&active;
 function down(e){
   if(!allowed()||e.button!==0)return false;
   if(tool.down)return true;
   canvas.setPointerCapture(e.pointerId);tool.down=true;tool.pointer=e.pointerId;tool.held=0;
   belt.point(e,canvas.getBoundingClientRect());e.preventDefault();return true;
 }
 function move(e){
   if(!allowed()||e.buttons&2||tool.down&&e.pointerId!==tool.pointer)return false;
   if(e.pointerType==='mouse'||tool.down)belt.point(e,canvas.getBoundingClientRect());
   return true;
 }
 function release(e){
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
   if(tool.id!=='none'&&(!hasArm(state,'R')||tool.id==='bow'&&!hasArm(state,'L')))belt.select(0);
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
 function contact(p,r,sword,velocity){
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
   if(flora.strike(q,r,sword)||scree.strike(q,r,sword))return true;
   const floor=ground(q.lon,q.lat);
   if(Number.isFinite(floor)&&q.z<=floor+r){
     if(sword&&hypot(x,y)>.76&&floor>.2){
       field.quarry({lon:q.lon,lat:q.lat},{angle:state.heading,radius:.55,mesh:1});
       splinters(scene,q,false,10);
     }
     return true;
   }
   return wounds.weaponHit(q,r,velocity,sword);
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
   const worldHit=!state.deck&&scene.globe.pick(ray,scene);
   let d=worldHit?V.distance(ray.origin,worldHit):60;
   if(d<state.range+.8)d=state.range+6;
   const target=[start.x+dir.x*d,start.y+dir.y*d,start.z+dir.z*d-2.28];
   tool.yaw=atan2(target[0],target[1]);
   tool.pitch=max(-1.25,min(1.25,atan2(target[2],hypot(target[0],target[1]))));
 }
 function finish(dt,visible){
   mesh.clear();sight.hidden=true;
   if(!active||!visible||!character.debug?.joints){belt.show(false);blade=prior=null;return}
   const {deck,body}=state;
   const z=deck?deck.y+body.lift+.025:character.debug.height;
   origin=deck?{x:deck.x,y:-deck.z,z}:{lon:state.lon,lat:state.lat,z};
   frame=deck?.frame||C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(state.lon,state.lat,z));
   setFrame(frame);
   const head=M.multiplyByPoint(frame,new V(0,0,3.62),new V());
   const pt=C.SceneTransforms.worldToWindowCoordinates(scene,head);
   belt.show(!tool.first,pt?.x,pt?pt.y-40:58);
   const hands=character.debug.joints;
   if(tool.id==='sword'){
     const next=edge(tool,hands[14],state.follow?.heading??state.heading);
     const speed=prior?hypot(tool.x-prior.x,tool.y-prior.y)/max(.001,dt):0;
     if(blade&&speed>.87&&!delay){
       const impulse=add(next.tip,blade.tip,-1).map(x=>x/max(.03,dt));
       if(sweep(blade,next,(p,r)=>contact(p,r,true,impulse)))delay=.19;
     }
     blade=next;prior={x:tool.x,y:tool.y};mesh.sword(next);
   }else if(tool.id==='bow'){
     sight.hidden=false;aim();
     const dir=forward(tool.yaw,tool.pitch);
     let grip=hands[26],nock=hands[14];
     if(tool.first){
       const right=forward(tool.yaw+Math.PI/2);
       grip=add(add([0,0,2.42],dir,.94),right,-.155);
       nock=add(add([0,0,2.4],dir,.20),right,-.05);
     }
     mesh.bow(grip,nock,dir,!tool.fire);
     if(tool.fire){
       const f=tool.fire,v=f.first?forward(f.yaw,f.pitch):dir;
       const from=f.first?[0,0,2.57]:add(grip,v,.05);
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
     fly(a,dt,wind,(p,last,v)=>contact(p,.057,false,v));
     mesh.arrow(a.p,a.axis);
   }
 }
 return {begin,finish,firstPerson,belt,down,move,release,cancel,arrows};
}
