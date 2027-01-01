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

// Listen before the tool handlers. Taps stay with the original target until
// a drag wins, even if the target captured the pointer or the bow is drawn.
// HUD controls (stick, action buttons and scrollable rails) own their touches.
export function touchCamera(canvas,begin,orbit,dolly,end=()=>{},root=canvas,requiresTwo=()=>false){
 const fingers=new Map();
 let dragging=false;
 const take=e=>{e.preventDefault();e.stopImmediatePropagation()};
 function claim(){
   dragging=true;
   begin([...fingers.keys()]);
 }
 function down(e){
   if(e.pointerType!=='touch'||root!==canvas&&!e.composedPath().includes(canvas))return;
   fingers.set(e.pointerId,[e.clientX,e.clientY]);
   canvas.setPointerCapture(e.pointerId);
   if(!dragging&&fingers.size===1)return;
   if(!dragging)claim();
   take(e);
 }
 function move(e){
   const old=fingers.get(e.pointerId);
   if(!old)return;
   const now=[e.clientX,e.clientY];
   if(fingers.size===1&&requiresTwo()){
     // Aim stays with the weapon. Track the actual finger position for a
     // subsequent pinch. After a pinch, swallow the remaining finger.
     fingers.set(e.pointerId,now);
     if(dragging)take(e);
     return;
   }
   if(!dragging){
     // Keep the initial coordinates until the threshold is crossed, so
     // slow drags and a single fast swipe both retain their full motion.
     if(Math.hypot(now[0]-old[0],now[1]-old[1])<=5)return;
     claim();
   }
   fingers.set(e.pointerId,now);
   take(e);
   const [a,b]=fingers.values();
   if(!b){orbit(now[0]-old[0],now[1]-old[1]);return}
   if(now!==a&&now!==b)return;
   const other=a===now?b:a;
   const distance=p=>Math.max(12,Math.hypot(p[0]-other[0],p[1]-other[1]));
   orbit((now[0]-old[0])*.5,(now[1]-old[1])*.5);
   const delta=Math.log(distance(old)/distance(now));
   if(delta)dolly(delta);
 }
 function up(e){
   if(!fingers.has(e.pointerId))return;
   // A fast flick may only deliver its final displacement on pointerup.
   if(e.type==='pointerup')move(e);
   fingers.delete(e.pointerId);
   if(!dragging)return;
   take(e);
   if(!fingers.size){dragging=false;end()}
 }
 for(const [name,f] of Object.entries({pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,lostpointercapture:up})){
   root.addEventListener(name,f,{capture:true,passive:false});
 }
 return ()=>{fingers.clear();if(dragging)end();dragging=false};
}
