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
// Filter in screen space first. Hysteresis affects ranking only, never
// capture radius: moving away always returns control immediately.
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
 function clear(){
   previous=tool.assist=undefined;strength=0;mark.hidden=true;
 }
 function reset(){clear();poses.length=rows.length=0;ready=false}
 const enabled=()=>ready&&tool.cursor&&!tool.orbiting&&!state.scout&&!tool.block&&tool.guardMix<.02&&
   (tool.id==='bow'||tool.id==='sword')&&serial===tool.serial;
 scene.aimTarget=(actor,body,spirit)=>{
   if(enabled()&&(!state.deck||spirit)&&body.grid.heart&&alive(actor))poses.push({actor,body});
 };
 function begin(dt){
   if(serial!==tool.serial)reset();
   serial=tool.serial;step=dt;ready=true;poses.length=0;
   if(!enabled())clear();
 }
 function choose(pixel,release){
   if(!enabled())return;
   const now=performance.now();
   const pick=selectAim(rows,pixel,radius,range,previous,row=>{
     const old=checks.get(row.actor);
     if(!release&&old&&now-old.time<80&&hypot(old.x-row.x,old.y-row.y)<9&&Math.abs(old.depth-row.depth)<.6)return old.ok;
     const depth=cursorDepth(C,scene,row);
     const ok=depth==null||depth+max(.16,min(2,row.size*.42))>=row.depth;
     checks.set(row.actor,{time:now,x:row.x,y:row.y,depth:row.depth,ok});
     return ok;
   });
   if(!pick){clear();return}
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
   rows.length=0;
   if(!enabled()||!frame||!poses.length){clear();return}
   const sword=tool.id==='sword',eye=scene.camera.positionWC,now=performance.now();
   const inv=M.inverseTransformation(frame,new M());
   range=sword?3.1:46;
   radius=max(24,min(65,min(canvas.clientWidth,canvas.clientHeight)*(sword?.082:.055)));
   for(const {actor,body} of poses){
     const q=worldCell(body,body.grid.heart),p=V.fromDegrees(q.lon,q.lat,q.z);
     const {x,y,z}=M.multiplyByPoint(inv,p,new V()),distance=hypot(x,y,z-1.65);
     if(distance>=range||distance<.15)continue;
     const h=state.bearing??state.heading;
     if(sword?x*Math.sin(h)+y*Math.cos(h)<.22:!bowReachable([x,y,z-1.65],h))continue;
     if(V.dot(V.subtract(p,eye,new V()),scene.camera.directionWC)<=0)continue;
     const uv=C.SceneTransforms.worldToWindowCoordinates(scene,p);
     if(!uv||uv.x<0||uv.x>canvas.clientWidth||uv.y<0||uv.y>canvas.clientHeight)continue;
     let velocity;
     if(!sword&&!state.deck){
       const last=history.get(actor);
       if(last&&step>.001&&step<.12&&now-last.time<150){
         const v=[...offset(last.q,q),q.z-last.q.z].map(n=>n/step);
         if(hypot(...v)<22)velocity=v.map((n,i)=>n+((last.velocity?.[i]||0)-n)*Math.exp(-step*14));
       }
       history.set(actor,{q,time:now,velocity});
     }
     rows.push({actor,point:[x,y,z],velocity,distance,enemy:hostile(actor,state),x:uv.x,y:uv.y,size:body.scale,depth:V.distance(eye,p)});
   }
   const pixel=cursorPixel(canvas,tool.cursor);
   const aim=tool.assist=choose(pixel,false);
   if(!aim)return;
   const box=canvas.getBoundingClientRect();
   mark.hidden=false;
   mark.style.left=box.left+aim.x*box.width/canvas.clientWidth+'px';
   mark.style.top=box.top+aim.y*box.height/canvas.clientHeight+'px';
   mark.style.opacity=aim.weight*.85;
   mark.style.color=aim.enemy?'#ff8267':'#ffdf96';
 }
 return {begin,reset,update,release:pixel=>choose(pixel,true)};
}
