import {followTarget} from './bow-tracking.js';
import {offset} from '../magic/coordinates.js';
import {arrowSpeed} from './weapons.js';
import {worldCell} from '../combat/injury.js';
import {bowReachable,cursorDepth,cursorPixel} from './bow-aim.js';

const {max,min,hypot}=Math;
const smooth=x=>{x=max(0,min(1,x));return x*x*(3-2*x)};
export function hostile(a,state){
 return !!(a.attack?.hostile||a.huntPlayer||a.retaliate>0||a.pursuing||a.summoned||
   a.mode==='chase'&&(!a.target||a.target===state));
}
function alive(a){
 return !a.dead&&!(a.hp<=0)&&!['forming','lost','burst'].includes(a.mode);
}
// Screen-space ranking applies only to initial acquisition and soft aim.
export function selectAim(rows,pixel,radius,range,prior,visible){
 if(!pixel)return;
 const ranked=[];
 for(const row of rows){
   if(!alive(row.actor)||row.distance>=range)continue;
   const d=hypot(row.x-pixel.x,row.y-pixel.y)/(radius*(row.enemy?1.15:1));
   if(d>=1)continue;
   const weight=smooth((1-d)/.59)*smooth((1-row.distance/range)/.14);
   const score=d+row.distance/range*.06-(row.enemy?.38:0)-(row.actor===prior?.10:0);
   ranked.push({row,score,weight});
 }
 ranked.sort((a,b)=>a.score-b.score);
 return ranked.slice(0,3).find(({row})=>visible(row));
}
export function weaponAssist(C,scene,state,tool){
 const {canvas}=scene,V=C.Cartesian3,M=C.Matrix4,poses=[],rows=[],checks=new WeakMap();
 const history=new WeakMap();
 canvas.addEventListener?.('pointerleave',()=>{if(!tool.down){tool.cursor=null;reset()}});
 const mark=document.createElement('div');
 mark.className='hd-assist';mark.hidden=true;document.body.append(mark);
 let previous,strength=0,step=0,radius,range,serial,ready=false;
 let lock,candidate,dwell=0,cooldown=0,sequence=0;
 const drawing=()=>tool.id==='bow'&&tool.down&&!tool.block;
 function unlock(){
   const view=tool.tracking;
   // Adopt the current azimuth on exit. Blending back to the old camera
   // heading could otherwise spin the view after a long chase.
   if(view&&tool.aim>0){
     state.heading=view.yaw;
     const delta=view.yaw-tool.aimBearing;
     tool.orbitYaw=Math.atan2(Math.sin(delta),Math.cos(delta));
   }
   lock=candidate=tool.tracking=scene.bowFocus=undefined;dwell=0;
 }
 function clear(){
   unlock();previous=tool.assist=undefined;strength=0;mark.hidden=true;
 }
 function manual(){clear();cooldown=.28}
 function reset(){clear();poses.length=rows.length=0;ready=false;cooldown=0}
 const enabled=()=>ready&&tool.cursor&&!tool.orbiting&&!state.scout&&!tool.block&&tool.guardMix<.02&&
   (tool.id==='bow'||tool.id==='sword')&&serial===tool.serial;
 scene.aimTarget=(actor,body,spirit)=>{
   if(enabled()&&(!state.deck||spirit)&&body.grid.heart&&alive(actor))poses.push({actor,body});
 };
 function begin(dt){
   if(serial!==tool.serial)reset();
   serial=tool.serial;step=dt;ready=true;poses.length=0;
   cooldown=drawing()?max(0,cooldown-dt):0;
   if(!enabled())clear();
   else if(!drawing())unlock();
 }
 function visible(row,release){
   const now=performance.now();
   const old=checks.get(row.actor);
   if(!release&&old&&now-old.time<80&&hypot(old.x-row.x,old.y-row.y)<9&&Math.abs(old.depth-row.depth)<.6)return old.ok;
   const depth=cursorDepth(C,scene,row);
   const ok=depth==null||depth+max(.16,min(2,row.size*.42))>=row.depth;
   checks.set(row.actor,{time:now,x:row.x,y:row.y,depth:row.depth,ok});
   return ok;
 }
 function locked(row,release){
   if(!release){
     lock.lost=0;
     if(tool.aim>0)followTarget(tool,state,row,step);
     lock.blend=min(1,lock.blend+step/.16);
   }
   return {point:row.point,velocity:row.velocity,weight:release?1:smooth(lock.blend),
     locked:true,enemy:row.enemy,x:row.x,y:row.y};
 }
 function choose(pixel,release){
   if(!enabled())return;
   if(lock){
     // Measure intentional motion from the user's original cursor. Camera
     // motion and a moving target must never cancel their own lock.
     if(!pixel||hypot(pixel.x-lock.x,pixel.y-lock.y)>max(44,radius*1.9)){
       manual();return;
     }
     const row=rows.find(r=>r.actor===lock.actor);
     if(!alive(lock.actor)||row?.distance>54){manual();return}
     if(row&&!row.outside&&visible(row,release))return locked(row,release);
     // A transient occlusion suspends assistance immediately. Reserve the
     // identity for a moment instead of switching to the animal in front.
     mark.hidden=true;
     if(!release){
       lock.lost+=step;
       if(row?.outside&&tool.aim>0)followTarget(tool,state,row,step);
       if(lock.lost>(row?.outside?1.6:.36))manual();
     }
     return;
   }
   if(cooldown>0)return;
   const pick=selectAim(rows,pixel,radius,range,previous,row=>visible(row,release));
   if(!pick){clear();return}
   const {row,weight}=pick;
   if(previous!==row.actor)strength=0;
   previous=row.actor;
   strength+=(1-strength)*(1-Math.exp(-min(.06,step)*31));
   if(!release&&drawing()){
     if(candidate!==row.actor||weight<.2)dwell=0;
     candidate=row.actor;
     if(weight>=.2)dwell+=min(.06,step);
     if(dwell>=.095){
       scene.bowFocus=row.actor;
       lock={actor:row.actor,x:pixel.x,y:pixel.y,blend:0,lost:0};
       tool.tracking={yaw:state.follow?.heading??state.heading??0,pitch:.084+(tool.orbitPitch||0),
         facing:tool.aimBearing??state.bearing??state.heading??0};
       return locked(row,false);
     }
   }
   // Only lead a moving animal inside the capture cone. Once fired the
   // projectile never consults the target or corrects its direction.
   let point=row.point;
   if(row.velocity){
     const lead=min(row.distance/arrowSpeed(max(.24,tool.pull||0)),min(.9,row.distance*.027)/(hypot(...row.velocity)||1));
     point=point.map((x,i)=>x+row.velocity[i]*lead);
   }
   return {point,weight:strength*weight,enemy:row.enemy,x:row.x,y:row.y};
 }
 function update(frame){
   rows.length=0;sequence++;
   if(!enabled()||!frame){clear();return}
   const sword=tool.id==='sword',eye=scene.camera.positionWC,now=performance.now();
   const inv=M.inverseTransformation(frame,new M());
   range=sword?3.1:46;
   radius=max(24,min(65,min(canvas.clientWidth,canvas.clientHeight)*(sword?.082:.055)));
   for(const {actor,body} of poses){
     const q=worldCell(body,body.grid.heart),p=V.fromDegrees(q.lon,q.lat,q.z);
     const {x,y,z}=M.multiplyByPoint(inv,p,new V()),distance=hypot(x,y,z-1.65);
     const tracked=lock?.actor===actor;
     if((!tracked&&distance>=range)||distance<.15)continue;
     const h=state.bearing??state.heading;
     if(sword?x*Math.sin(h)+y*Math.cos(h)<.22:!drawing()&&!bowReachable([x,y,z-1.65],h))continue;
     const front=V.dot(V.subtract(p,eye,new V()),scene.camera.directionWC)>0;
     const uv=front&&C.SceneTransforms.worldToWindowCoordinates(scene,p);
     if(!uv||uv.x<0||uv.x>canvas.clientWidth||uv.y<0||uv.y>canvas.clientHeight){
       if(tracked)rows.push({actor,point:[x,y,z],distance,outside:true});
       continue;
     }
     let velocity;
     if(!sword&&!state.deck){
       const last=history.get(actor);
       if(last&&last.frame===sequence-1&&step>.001&&step<.12&&now-last.time<150){
         const v=[...offset(last.q,q),q.z-last.q.z].map(n=>n/step);
         if(hypot(...v)<22)velocity=v.map((n,i)=>n+((last.velocity?.[i]||0)-n)*Math.exp(-step*14));
       }
       history.set(actor,{q,time:now,velocity,frame:sequence});
     }
     rows.push({actor,point:[x,y,z],velocity,distance,enemy:hostile(actor,state),x:uv.x,y:uv.y,size:body.scale,depth:V.distance(eye,p)});
   }
   const pixel=cursorPixel(canvas,tool.cursor);
   const aim=tool.assist=choose(pixel,false);
   if(!aim)return;
   const box=canvas.getBoundingClientRect();
   mark.hidden=false;mark.className=aim.locked?'hd-assist locked':'hd-assist';
   mark.style.left=box.left+aim.x*box.width/canvas.clientWidth+'px';
   mark.style.top=box.top+aim.y*box.height/canvas.clientHeight+'px';
   mark.style.opacity=aim.weight*.85;
   mark.style.color=aim.enemy?'#ff8267':'#ffdf96';
 }
 function release(pixel){
   const aim=choose(pixel,true);
   unlock();
   return aim;
 }
 return {begin,reset,manual,update,release};
}
