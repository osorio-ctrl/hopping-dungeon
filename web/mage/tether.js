import {offset,point} from '../magic/coordinates.js';
import {add,unit,weaponRenderer} from './weapons.js';
import {follow} from './camera.js';
import {cable,electric} from './line.js';
import {clamp} from '../world.js';
import {species} from '../fauna/species.js';
import {intercept,crossings,tug} from './ropeContact.js';
import {loadLeaf} from './carrotLeaves.js';
import {knockdown} from './impact.js';

const {hypot,min,max,sin,cos,atan2,exp}=Math;
export const relative=(a,b)=>[...(a.x==null?offset(a,b):[b.x-a.x,b.y-a.y]),b.z-a.z];
export const absolute=(a,p)=>({...(a.x==null?point(a,p[0],p[1]):{x:a.x+p[0],y:a.y+p[1]}),z:a.z+p[2]});
const mix=(a,b,k)=>a+(b-a)*k;
export function stun(actor,seconds=4){
 if(!actor||actor.dead)return false;
 actor.stiffUntil=performance.now()+1000*seconds;
 return true;
}
// Both the canvas and the touch hint use the same press. A late timer
// must never act on a second arrow or turn a completed hold into a tap.
export const anchorDelay=400;
export function ropeInput(command){
 let press;
 function clear(){
   if(!press)return;
   clearTimeout(press.timer);
   press=null;
 }
 function down(e){
   if(e.button===2){
     clear();command('cancel');
   }else if(e.button===0){
     if(!press){
       e.currentTarget.setPointerCapture(e.pointerId);
       const p=press={id:e.pointerId,start:e.timeStamp};
       p.timer=setTimeout(()=>{
         if(press!==p)return;
         clear();command('pin');
       },anchorDelay);
     }
   }else return false;
   e.preventDefault();return true;
 }
 function up(e){
   if(!press||press.id!==e.pointerId)return false;
   const elapsed=e.timeStamp-press.start;
   clear();
   if(e.button===0)command(elapsed>=anchorDelay?'pin':'reel');
   return true;
 }
 function move(e){
   if(!press||press.id!==e.pointerId)return false;
   // Pressing the second mouse button emits pointermove, not pointerdown.
   if(e.buttons&2){clear();command('cancel')}
   else if(e.button===0&&!(e.buttons&1))up(e);
   return true;
 }
 function lost(e){if(press?.id===e.pointerId)clear()}
 return {down,move,up,lost,clear};
}
export function tether(C,scene,state,boss,ground,carrots,fx,fauna){
 const contacts=crossings(),input=ropeInput(command);
 const view=weaponRenderer(C,scene,24000,900,false);
 let link,mode,time=0,charge,bridge,jumpQueued=false,motion,climb=0;
 const feet=()=>state.deck?{x:state.deck.x,y:-state.deck.z,z:state.deck.y+state.body.lift}:
   {lon:state.lon,lat:state.lat,z:state.walkZ+state.body.lift};
 const floorAt=p=>p.x==null?ground(p.lon,p.lat):boss.streets?.chart?.groundAt(p.x,-p.y)?.height;
 function detach(drop=true){
   input.clear();
   const b=state.body;
   for(const a of [link?.target.actor,bridge?.target.actor])if(a)delete a.towed;
   if(b.cableZ!=null){
     const h=floorAt(feet());
     if(Number.isFinite(h)){
       b.lift=max(0,b.cableZ-h);b.vy=0;
       if(state.deck)state.deck.y=h;else state.walkZ=h;
     }
   }
   delete b.cableZ;delete b.linePose;
   motion=null;mode=null;link=null;
   if(drop)bridge=null;
   else if(bridge){mode='bridge';bridge.cool=.26;bridge.previous=null}
   jumpQueued=false;climb=0;
 }
 function reset(){detach();charge=null;view.mesh.clear()}
 function attach(target,type){
   const q=feet(),p=target.point();
   if(!p)return;
   detach();
   const length=hypot(...relative(q,p));
   if(type==='rope'&&species[target.actor?.kind]&&!target.giant&&!target.whale){
     const [x,y]=relative(q,p);
     target.actor.escape=atan2(x,y);target.actor.panic=1.25;
   }
   link={target,type,last:q,length,line:cable(length),reel:false,tension:0};
   mode=type==='taser'?'taser':'held';
 }
 function command(k){
   if(k==='cancel'&&link?.type==='rope'){detach();return true}
   if(k==='jump'&&(link||motion)){jumpQueued=true;return true}
   if(k==='pin'&&link){
     if(link.type==='taser'){
       const {target}=link;
       if(stun(target.actor)){charge={target,until:target.actor.stiffUntil};fx.zap?.([0,0,1.6])}
       detach();return true;
     }
     const start=feet(),h=floorAt(start);
     if(state.body.lift>.28||state.body.swimming||state.body.cableZ!=null||!Number.isFinite(h))return true;
     start.z+=.13;
     const end=link.target.point();
     if(!end){detach();return true}
     const length=hypot(...relative(start,end));
     if(length<1)return true;
     bridge={start,target:link.target,line:cable(length),length,cool:.08,tension:0};
     if(link.target.actor)delete link.target.actor.towed;
     link=null;mode='bridge';delete state.body.linePose;
     bridge.line.update([0,0,0],relative(start,end),.016);
     return true;
   }
   if(k==='reel'&&link&&link.type==='rope'){
     link.reel=true;mode='reel';
     return true;
   }
   if(motion&&(k==='q'||k==='e')){
     motion.choice=(motion.choice+(k==='e'?1:2))%3;
     climb=0;return true;
   }
   return false;
 }
 function place(p){
   const b=state.body;
   if(!Number.isFinite(p.z))return;
   if(state.deck)Object.assign(state.deck,{x:p.x,y:p.z,z:-p.y,dive:0,lake:undefined});
   else Object.assign(state,{lon:p.lon,lat:p.lat,walkZ:p.z});
   Object.assign(b,{cableZ:p.z,lift:0,vy:0,action:'Idle',swimming:false,immersionBlend:0,stepOffset:0});
 }
 function passAnimals(line,start,target,dt){
   for(const v of (state.deck?state.deck.wildlife:fauna?.visible)??[]){
     const a=v.actor||v,s=species[a.kind];
     if(!s||a===target.actor||a.dead||s.body==='fungus')continue;
     const size=s.size*(a.bodyScale||1),r=clamp(size*.55,.13,4);
     const p=state.deck?[a.x-start.x,-a.z-start.y,a.g.h+a.alt-start.z]:
       [...offset(start,v),(v.flyZ??((v.g?.h??a.z)+v.alt))-start.z];
     if(!Number.isFinite(p[2]))continue;
     contacts.pass(line,a,p,r,2*r,clamp(4*size**2,.45,350),dt);
   }
 }
 function move(dt,y,jump,x=0){
   time+=dt;
   const b=state.body;
   if(!link&&!bridge)return false;
   if((jump||jumpQueued)&&(link||motion)){
     const vy=motion?.vertical||0;
     if(motion){
       const {dir}=bridge.line.gait(motion.t,0),v=motion.speed*motion.sign;
       b.speed=Math.abs(v)*hypot(dir[0],dir[1]);b.direction=atan2(dir[0]*v,dir[1]*v);
     }
     detach(!motion);
     if(!b.swimming){
       b.vy=8+clamp(vy,-1.5,1.5);b.lift+=.04;
       b.releaseTime=.26;b.buffer=b.grace=0;b.autoJump=false;b.action='Fall';
       return true;
     }
     return false;
   }
   const q=feet(),target=(link||bridge).target,end=target.point();
   if(!end||target.actor?.dead||target.carrot?.eaten||b.ragdoll||b.ledge||!Number.isFinite(q.z+end.z)){
     detach();return false;
   }
   // A migrating leviathan can cover more than the entire rope in a frame.
   // Feed anchor displacement into the rider, never into the animal.
   const whaleRide=link?.type==='rope'&&target.whale&&end.lon!=null;
   if(whaleRide){
     const d=relative(end,q),span=hypot(...d);
     if(span>link.length+.18){
       const carried=absolute(end,d.map(n=>n*link.length/span));
       const h=floorAt(carried);
       if(Number.isFinite(h))carried.z=max(h,carried.z);
       Object.assign(q,carried);
       link.taut=true;
     }
   }
   const delta=relative(q,end),distance=hypot(...delta);
   if(distance>760){detach();return false}
   if(bridge){
     const {line,start,length}=bridge,far=relative(start,end);
     const stretch=hypot(...far)-length;
     if(target.carrot)loadLeaf(target,start,clamp(stretch/1.42,0,1));
     if(target.actor&&!target.whale&&!target.giant){
       bridge.tension=mix(bridge.tension,clamp(stretch/1.42,0,1),1-exp(-dt*9));
       tug(bridge,unit(far),stretch,dt,time,floorAt);
     }
     if(stretch>length*.4+8){detach();return false}
     bridge.cool=max(0,bridge.cool-dt);
     const here=relative(start,q);
     contacts.begin();
     if(!motion){
       if(!bridge.cool&&!jump&&(b.speed>.05||b.lift>0||b.vy<0||y||x)){
         motion=intercept(line,here,bridge.previous,b,dt);
         if(motion){
           motion.z=q.z;mode='cross';b.roll=b.buffer=b.grace=0;
           b.landing=null;
         }
       }
       if(!motion)contacts.pass(line,state,here,.38,3.12,67,dt);
       bridge.previous=here;
     }
     passAnimals(line,start,target,dt);
     if(motion){
       const a=motion;
       follow(a,'speed',clamp(y,-1,1)*3.35,dt,8);
       follow(a,'spin',clamp(x,-1,1)*2.25,dt,13);
       a.yaw+=dt*a.spin;
       a.t=clamp(a.t+a.sign*dt*a.speed/max(.5,line.span),0,1);
       a.phase+=dt*a.speed*4.5;
     }
     line.update([0,0,0],far,dt,motion?.t,state.air?.u,motion);
     if(!motion){
       mode='bridge';
       return false;
     }
     const a=motion;
     const g=line.gait(a.t,a.speed);
     if(g.shake>.57)climb=.92;
     climb=max(0,climb-dt);
     const pose=a.choice===2?'hang':a.choice===1||climb?'crawl':'balance';
     const next=absolute(start,line.sample(a.t));
     const floor=floorAt(next);
     const room=Number.isFinite(floor)?max(0,next.z-floor):10;
     const hang=pose==='hang'&&room>3.2;
     const drop=hang?3.13:0;
     follow(a,'drop',drop,dt,11);
     a.vertical=a.z==null?0:(next.z-a.z)/max(dt,.001);a.z=next.z;
     if(room<.04&&a.vertical< -15.5&&Number.isFinite(floor)){
       const impact=-a.vertical;
       next.z=floor;place(next);detach(false);
       knockdown(b,[0,0,0],impact,state.travel);return true;
     }
     next.z-=a.drop;
     if(Number.isFinite(floor))next.z=max(next.z,floor);
     place(next);
     b.vy=a.vertical;
     const axis=atan2(g.dir[0]*a.sign,g.dir[1]*a.sign);
     state.travel=state.steering=axis+a.yaw;
     if(state.deck)state.deck.travel=state.travel;
     a.pose=hang?'hang':pose==='hang'?'crawl':pose;
     follow(a,'lean',g.lean-.065*a.spin,dt,10);
     follow(a,'tilt',g.tilt*a.sign,dt,10);
     b.linePose={...g,axis,spin:a.spin,phase:a.phase,tilt:a.tilt,lean:a.lean,mode:a.pose,drop:a.drop};
     if((a.t===1&&a.speed*a.sign>.2||a.t===0&&a.speed*a.sign<-.2)&&room<1.5)detach(false);
     return true;
   }
   const dir=unit(delta);
   const force=clamp((distance-link.length-.05)/1.42,0,1);
   link.tension=mix(link.tension,force,1-exp(-dt*9));
   if(link.reel){
     const speed=target.whale?max(52,(target.speed?.()||0)+38):31;
     link.speed=mix(link.speed||0,speed,1-exp(-dt*6));
     const step=min(max(0,distance-1.3),link.speed*dt);
     if(whaleRide)link.length=max(1.3,distance-step);
     const next=absolute(q,dir.map(v=>v*step)),h=floorAt(next);
     if(Number.isFinite(h))next.z=max(next.z,h);
     place(next);state.steering=atan2(dir[0],dir[1]);
     b.linePose={mode:'reel',dir,phase:time*7,force:1};
     if(distance<1.55||step>0&&Number.isFinite(h)&&h>end.z&&hypot(delta[0],delta[1])<1.3){
       const board=target.board?.();
       detach();
       if(board)state.boardFromLine=board;
     }
     return true;
   }
   if(whaleRide&&link.taut){
     place(q);
     b.linePose={mode:'reel',dir,phase:time*5,force:1};
     return true;
   }
   const tension=link.tension;
   const last=link.last;link.last=q;
   if(link.type==='rope'){
     if(target.carrot&&tension>.015)carrots.pull(target.carrot,q,tension,dt,last,target);
     else if(target.actor&&!target.whale&&!target.giant)tug(link,dir,distance-link.length,dt,time,floorAt);
   }
   b.linePose={mode:'pull',force:tension,dir,phase:time*(2+tension*3)};
   return false;
 }
 function draw(dt,origin,frame,hands,arrows){
   const mesh=view.mesh;mesh.clear();
   if(!link&&!bridge&&!charge&&!arrows.length)return;
   view.setFrame(frame);
   const hand=hands[26]||[0,0,1.6];
   function paint(line,base,blue){
     const n=min(380,line.count),width=blue?.039:.068;
     let a=add(base,line.sample(0));
     for(let i=1;i<=n;i++){
       const b=add(base,line.sample(i/n));
       mesh.segment(a,b,width,width,blue?0x56dcfb:i%5?0xe0ad68:0x9d643e);
       a=b;
     }
   }
   if(link){
     const end=link.target.point();if(!end)return;
     const p=relative(origin,end);
     contacts.begin();passAnimals(link.line,origin,link.target,dt);
     link.line.update(hand,p,dt,-1,state.air?.v);
     paint(link.line,[0,0,0],link.type==='taser');
     mesh.arrow(p,unit(add(p,hand,-1)),link.type);
   }else if(bridge){
     const base=relative(origin,bridge.start);
     paint(bridge.line,base,false);
     for(const t of [0,1]){
       const p=add(base,bridge.line.sample(t));
       mesh.segment(add(p,[0,0,-.23]),add(p,[0,0,.46]),.13,.13,0x604135);
       mesh.segment(p,add(p,[0,0,.12]),.2,.2,0xffc771);
     }
   }else{
     const shot=arrows.find(a=>!a.stuck&&['rope','taser'].includes(a.type));
     if(shot){
       const l=shot.wire??=cable(370);l.update(hand,shot.p,dt);paint(l,[0,0,0],shot.type==='taser');
     }
   }
   if(charge){
     const q=charge.target.point();
     if(!q||performance.now()>=charge.until){charge=null;return}
     const p=relative(origin,q);
     electric(mesh,p,clamp(charge.target.size||1,.58,7),time);
     if(Math.floor(time*12)!==charge.frame){charge.frame=Math.floor(time*12);fx.zap(p)}
   }
 }
 return {input,command,reset,attach,move,draw,get mode(){return mode},get link(){return link},get held(){return !!link},get crossing(){return !!motion},get posture(){return motion?.pose},get bridge(){return bridge}};
}
