import {streetFrame,courseVector} from '../leviatham/footing.js';
import {followTarget,manualView} from './bow-tracking.js';
import {offset} from '../magic/coordinates.js';
import {arrowSpeed,mountedRange} from './weapons.js';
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
// Only soft aim uses screen space. A lock measures from the rider/player
// in the local frame, including targets outside the camera frustum.
export function focusRadius(giant,air){
 return giant?(air?mountedRange:370):46;
}
export function selectAim(rows,pixel,radius,range,prior,visible){
 if(!pixel)return;
 const ranked=[];
 for(const row of rows){
   if(!alive(row.actor)||row.distance>=range)continue;
   const d=hypot(row.x-pixel.x,row.y-pixel.y)/(radius*(row.enemy?1.15:1));
   if(d>=1)continue;
   const weight=smooth((1-d)/.59)*smooth((1-row.distance/range)/.14);
   const proximity=row.distance/range;
   const score=d+proximity*.32-(row.enemy?.38*(1-.4*proximity):0)-(row.actor===prior?.10:0);
   ranked.push({row,score,weight});
 }
 ranked.sort((a,b)=>a.score-b.score);
 return ranked.slice(0,3).find(({row})=>visible(row));
}
export function weaponAssist(C,scene,state,tool){
 const {canvas}=scene,V=C.Cartesian3,M=C.Matrix4,poses=new Map(),rows=[],checks=new WeakMap();
 const history=new WeakMap(),blocked=new WeakMap();
 const mark=document.createElement('div'),bars=document.createElement('div');
 mark.className='hd-assist';mark.hidden=true;document.body.append(mark);
 bars.className='hd-focus-bars';document.body.append(bars);
 let playerInverse,previous,strength=0,step=0,radius,range,serial,ready=false,sequence=0;
 let lock,reserved,order=[],queued=0,lastWheel=-Infinity,lastEvent=-Infinity,scroll=0;
 function unlock(){
   const view=tool.tracking;
   if(view){
     state.heading=view.yaw;
     state.tilt=view.pitch*180/Math.PI;
     state.travel=tool.aimBearing;
     if(state.deck&&!state.deck.escort)state.deck.travel=state.travel;
   }
   lock=tool.tracking=scene.bowFocus=undefined;
   tool.assist=previous=undefined;strength=0;mark.hidden=true;
 }
 function focus(on){
   if(!!tool.focused===on)return;
   unlock();reserved=null;tool.focused=on;bars.className='hd-focus-bars'+(on?' active':'');
   tool.aimBearing=state.bearing??state.heading;
   tool.cursorDepth=undefined;order=[];queued=scroll=0;lastWheel=-Infinity;
 }
 function reset(){focus(false);unlock();poses.clear();rows.length=0;ready=false}
 function manual(){if(!tool.focused)unlock()}
 canvas.addEventListener?.('pointerleave',()=>{if(!tool.down){tool.cursor=null;manual()}});
 function cycle(e){
   if(!tool.focused||e.altKey||e.shiftKey||!e.deltaY||(!lock&&!reserved))return false;
   const now=e.timeStamp??performance.now();
   if(now-lastEvent>180||scroll*e.deltaY<0)scroll=0;
   lastEvent=now;
   scroll+=e.deltaY*(e.deltaMode===1?20:e.deltaMode===2?100:1);
   if(Math.abs(scroll)>=36&&now-lastWheel>=100){
     queued=Math.sign(scroll);lastWheel=now;scroll=0;
   }
   return true;
 }
 const enabled=()=>ready&&(!state.scout||tool.mounted&&tool.focused)&&(tool.focused||tool.cursor&&!tool.orbiting&&!tool.block&&
   tool.guardMix<.02&&(tool.id==='bow'||tool.id==='sword'))&&serial===tool.serial;
 scene.aimTarget=(actor,body,spirit)=>{
   if(enabled()&&(!state.deck||spirit)&&body.grid.heart&&alive(actor))poses.set(actor,{body});
 };
 // A cheap centre for candidates outside the frustum. Only the chosen
 // skeleton needs a full pose when the camera starts turning towards it.
 scene.focusCandidate=(actor,position,size,spirit)=>{
   if(tool.focused&&enabled()&&(!state.deck||spirit)&&actor&&alive(actor)&&!poses.has(actor))
     poses.set(actor,{position:V.clone(position),size});
 };
 function begin(dt){
   if(serial!==tool.serial&&!tool.focused)unlock();
   serial=tool.serial;step=dt;ready=true;poses.clear();
   if(!enabled())unlock();
 }
 function visible(row,release){
   const now=performance.now();
   const old=checks.get(row.actor);
   if(!release&&old&&now-old.time<(old.ok?80:32)&&hypot(old.x-row.x,old.y-row.y)<9&&Math.abs(old.depth-row.depth)<.6)return old.ok;
   const depth=cursorDepth(C,scene,row,tool.focused?playerInverse:undefined);
   // Ignore the saddle between eye and hand. The flight sweep still
   // checks every obstacle from the actual arrow rest onwards.
   const saddle=row.boss&&tool.air&&depth<Math.max(5,row.depth-row.distance+8);
   const ok=depth==null||saddle||depth+(row.giant?row.size:max(.16,min(2,row.size*.42)))>=row.depth;
   checks.set(row.actor,{time:now,x:row.x,y:row.y,depth:row.depth,ok});
   return ok;
 }
 function focused(release){
   if(release){
     const row=rows.find(r=>r.actor===lock?.actor);
     return row&&alive(row.actor)&&!row.outside&&visible(row,true)?solution(row):undefined;
   }
   const now=performance.now();
   let current=rows.find(r=>r.actor===lock?.actor);
   if(lock&&!alive(lock.actor)){unlock();current=null}
   if(lock&&!current&&!queued){
     // A missing render pose (LOD, camera cut or budget) is not a new
     // targeting request. Never steer to an unrelated actor during the gap.
     lock.lost+=step;mark.hidden=true;
     if(lock.lost<.48){manualView(tool.tracking,step);return}
     reserved=lock.actor;unlock();
   }
   if(reserved&&(!alive(reserved)||queued))reserved=null;
   if(!lock||queued){
     const sorted=rows.filter(r=>alive(r.actor)&&(!reserved||reserved===r.actor)&&
       r.distance<=focusRadius(r.giant,tool.air||state.scout?.giant||state.deck?.escort)&&!(blocked.get(r.actor)>now))
       .sort((a,b)=>a.distance-b.distance||Number(b.enemy)-Number(a.enemy));
     // Keep the wheel order stable when two animals cross each other.
     const byActor=new Map(sorted.map(r=>[r.actor,r]));
     order=lock?order.filter(a=>byActor.has(a)):[];
     const known=new Set(order);
     for(const r of sorted)if(!known.has(r.actor))order.push(r.actor);
     let i=order.indexOf(lock?.actor),direction=queued||1;
     if(i<0)i=direction>0?-1:0;
     queued=0;
     // Limit synchronous depth reads in a crowded or occluded scene.
     let probes=0;
     for(let n=0;n<order.length;n++){
       i=(i+direction+order.length)%order.length;
       const row=byActor.get(order[i]);
       if(!row.outside&&!visible(row,false)&&!reserved){
         blocked.set(row.actor,now+140);
         if(++probes>=4){if(lock)queued=direction;break}
         continue;
       }
       current=row;
       reserved=null;scene.bowFocus=row.actor;lock={actor:row.actor,lost:0};
       tool.tracking??={yaw:state.scout?.viewHeading??state.follow?.heading??state.heading,
         pitch:state.scout?.giant ? .18-(state.scout.viewPitch??0) : state.follow?.pitch??(state.tilt??37)*Math.PI/180,
         facing:state.bearing??state.heading};
       break;
     }
   }
   if(!lock||!current){tool.aimBearing=state.heading;mark.hidden=true;return}
   lock.lost=0;
   if(state.scout?.giant&&scene.giantPrey?.orders)scene.giantPrey.orders.set(state.scout.giant.id,current.actor);
   tool.tracking.fovy=scene.camera.frustum?.fovy;
   followTarget(tool,state,current,step);
   // A wall vetoes the shot, not the identity of a living target.
   if(current.outside||!visible(current,false)){mark.hidden=true;return}
   return solution(current);
 }
 function solution(row){
   // Let a deliberate slash sweep across the target instead of pinning the
   // blade tip to the same point for the entire swing.
   const weight=tool.id==='sword'?1-.52*min(1,tool.force||0):1;
   return {point:row.point,velocity:row.velocity,weight,
     locked:true,enemy:row.enemy,x:row.x,y:row.y};
 }
 function choose(pixel,release){
   if(!enabled())return;
   if(tool.focused)return focused(release);
   const pick=selectAim(rows,pixel,radius,range,previous,row=>visible(row,release));
   if(!pick){unlock();return}
   const {row,weight}=pick;
   if(previous!==row.actor)strength=0;
   previous=row.actor;
   strength+=(1-strength)*(1-Math.exp(-min(.06,step)*31));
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
   if(!enabled()||!frame){unlock();return}
   const sword=tool.id==='sword',eye=scene.camera.positionWC,now=performance.now();
   const inv=playerInverse=M.inverseTransformation(frame,playerInverse??new M());
   range=sword?3.1:46;
   radius=max(24,min(65,min(canvas.clientWidth,canvas.clientHeight)*(sword?.082:.055)));
   if(tool.focused&&state.deck?.escort&&scene.boss?.visible){
     const q=state.deck,side=scene.boss.streets.chart.side(q.x,q.y,1);
     if(side>0)poses.set(scene.boss,{position:M.multiplyByPoint(frame,new V(0,q.z-side,1.55),new V()),size:12,giant:true});
   }
   if(tool.focused&&!state.deck){
     const boss=scene.boss;
     if(boss?.pose&&alive(boss)&&boss.visible!==false){
       const {lon,lat,z}=boss.pose;
       const local=boss.approach,chart=boss.streets?.chart;
       if(local&&chart&&boss.spine&&boss.chart){
         const x=max(100,min(13400,local.x)),y=max(-520,min(590,local.y));
         const sign=local.z<0?-1:1;
         const edge=chart.side(x,y,sign);
         const v=courseVector(boss.pose,streetFrame(boss.spine,x,y,sign*Math.abs(edge||0)).pos);
         poses.set(boss,{position:M.multiplyByPoint(boss.chart,V.fromArray(v),new V()),size:12,giant:true});
       }else if(Number.isFinite(lon+lat+z))poses.set(boss,{position:V.fromDegrees(lon,lat,z),size:1800,giant:true});
     }
     for(const a of scene.giantPrey?.animals||[]){
       if(a!==state.scout?.giant&&alive(a)&&!a.bonded&&Number.isFinite(a.z))poses.set(a,{position:V.fromDegrees(a.lon,a.lat,a.z+(a.rabbit?82:0)),size:220,giant:true});
     }
   }
   for(const [actor,{body,position,size,giant}] of poses){
     if(actor===state.scout?.giant)continue;
     const boss=actor===scene.boss;
     const limit=giant?focusRadius(true,tool.air||state.scout?.giant||state.deck?.escort)*1.15:54;
     const q=body&&worldCell(body,body.grid.heart);
     const p=position??V.fromDegrees(q.lon,q.lat,q.z);
     const {x,y,z}=M.multiplyByPoint(inv,p,new V()),distance=hypot(x,y,z-1.65);
     if(distance>limit){
       if(actor===lock?.actor)unlock();
       if(actor===reserved)reserved=null;
     }
     if(distance<.15||distance>(tool.focused?limit:range))continue;
     const h=state.bearing??state.heading;
     if(!tool.focused&&(sword?x*Math.sin(h)+y*Math.cos(h)<.22:!tool.down&&!bowReachable([x,y,z-1.65],h)))continue;
     const front=V.dot(V.subtract(p,eye,new V()),scene.camera.directionWC)>0;
     const uv=front&&C.SceneTransforms.worldToWindowCoordinates(scene,p);
     if(!uv||uv.x<0||uv.x>canvas.clientWidth||uv.y<0||uv.y>canvas.clientHeight){
       if(tool.focused)rows.push({actor,giant,boss,point:[x,y,z],distance,outside:true,enemy:hostile(actor,state)});
       continue;
     }
     let velocity;
     if(q&&!sword&&!state.deck){
       const last=history.get(actor);
       if(last&&last.frame===sequence-1&&step>.001&&step<.12&&now-last.time<150){
         const v=[...offset(last.q,q),q.z-last.q.z].map(n=>n/step);
         if(hypot(...v)<22)velocity=v.map((n,i)=>n+((last.velocity?.[i]||0)-n)*Math.exp(-step*14));
       }
       history.set(actor,{q,time:now,velocity,frame:sequence});
     }
     rows.push({actor,giant,boss,point:[x,y,z],velocity,distance,enemy:hostile(actor,state),x:uv.x,y:uv.y,size:body?.scale??size,depth:V.distance(eye,p)});
   }
   const pixel=cursorPixel(canvas,tool.cursor);
   const aim=tool.assist=choose(pixel,false);
   if(!aim)return;
   const box=canvas.getBoundingClientRect();
   mark.hidden=false;mark.className=aim.locked?'hd-assist locked':'hd-assist';
   mark.style.left=box.left+aim.x*box.width/canvas.clientWidth+'px';
   mark.style.top=box.top+aim.y*box.height/canvas.clientHeight+'px';
   mark.style.opacity=aim.weight*.85;
   if(mark.dataset&&tool.air&&aim.locked){
     const metres=Math.round(hypot(...aim.point));
     mark.dataset.range=metres+' m'+(tool.longShot&&metres>mountedRange?' · Fuera de alcance':'');
   }else if(mark.dataset)delete mark.dataset.range;
   mark.style.color=aim.enemy?'#ff8267':'#ffdf96';
 }
 return {begin,reset,manual,update,focus,cycle,release:pixel=>choose(pixel,true)};
}
