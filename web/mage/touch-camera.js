// A mounted shot is committed only on release. Movement can always turn
// the gesture into a camera drag, even after the bow began charging.
export function mountedPress(begin,fire,cancel,slop=8,hold=180){
 let press;
 const same=e=>press&&press.id===e.pointerId;
 const distance=e=>Math.hypot(e.clientX-press.x,e.clientY-press.y);
 function down(e){
   if(press||e.button!==0)return false;
   press={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,charged:false};
   return true;
 }
 function tick(now){
   if(press&&!press.charged&&now-press.time>=hold){
     press.charged=true;
     begin(press.id);
   }
 }
 function reset(){
   const old=press;press=undefined;
   if(old?.charged)cancel(old.id);
 }
 function move(e){
   if(!same(e))return false;
   if(distance(e)>slop){reset();return false}
   tick(e.timeStamp);return true;
 }
 function up(e){
   if(!same(e))return false;
   if(distance(e)>slop){reset();return false}
   const old=press;press=undefined;
   fire(old.id,old.charged,e);
   return true;
 }
 return {down,move,up,tick,reset,owns:e=>!!same(e)};
}

// A finger resting on the world is only a candidate tap. Once it exceeds
// the slop, returning to the starting pixel does not resurrect the click.
// CSS pixels keep the gesture consistent across Android display densities.
export function touchTap(slop=8,limit=500,mouse=false){
 let start;
 const same=e=>start&&start.id===e.pointerId;
 const distance=e=>Math.hypot(e.clientX-start.x,e.clientY-start.y);
 function down(e){
   start=(e.pointerType==='touch'||mouse&&e.pointerType==='mouse')&&e.button===0?
     {id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp}:undefined;
 }
 function move(e){
   if(!same(e))return false;
   if(distance(e)>slop){start=undefined;return false}
   return true;
 }
 function up(e){
   if(!same(e))return false;
   const tap=distance(e)<=slop&&e.timeStamp-start.time<=limit;
   start=undefined;return tap;
 }
 function reset(){start=undefined}
 return {down,move,up,reset};
}

// Only contacts starting on the world canvas participate. The stick, bow
// button and quiver retain their own pointer capture, even with three thumbs.
export function touchCamera(canvas,begin,orbit,dolly,end=()=>{},root=canvas){
 const fingers=new Map();
 let paired=false;
 const take=e=>{e.preventDefault();e.stopImmediatePropagation()};
 function down(e){
   if(e.pointerType!=='touch'||root!==canvas&&!e.composedPath().includes(canvas))return;
   fingers.set(e.pointerId,[e.clientX,e.clientY]);
   if(fingers.size<2&&!paired)return;
   if(!paired){
     paired=true;
     begin([...fingers.keys()]);
   }
   canvas.setPointerCapture(e.pointerId);
   take(e);
 }
 function move(e){
   const old=fingers.get(e.pointerId);
   if(!old)return;
   const now=[e.clientX,e.clientY];
   fingers.set(e.pointerId,now);
   if(!paired)return;
   take(e);
   const [a,b]=fingers.values();
   if(!b){orbit(now[0]-old[0],now[1]-old[1]);return}
   if(now!==a&&now!==b)return;
   const other=a===now?b:a;
   const distance=p=>Math.max(12,Math.hypot(p[0]-other[0],p[1]-other[1]));
   // A pointer event changes half the centroid. Log ratios add up even
   // when Android delivers one contact's moves more often than the other.
   orbit((now[0]-old[0])*.5,(now[1]-old[1])*.5);
   const delta=Math.log(distance(old)/distance(now));
   if(delta)dolly(delta);
 }
 function up(e){
   if(!fingers.delete(e.pointerId)||!paired)return;
   // Consume the entire gesture, including the last finger's release.
   // Otherwise lifting it shoots an arrow or sends the walker to a tap.
   if(!fingers.size){paired=false;end()}
   take(e);
 }
 for(const [name,f] of Object.entries({pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,lostpointercapture:up})){
   root.addEventListener(name,f,{capture:true,passive:false});
 }
 return ()=>{fingers.clear();if(paired)end();paired=false};
}
