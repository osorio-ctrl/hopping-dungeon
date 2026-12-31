// Only contacts starting on the world canvas participate. The stick, bow
// button and quiver retain their own pointer capture, even with three thumbs.
export function touchCamera(canvas,begin,orbit,dolly){
 const fingers=new Map();
 let paired=false;
 const take=e=>{e.preventDefault();e.stopImmediatePropagation()};
 function down(e){
   if(e.pointerType!=='touch')return;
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
   if(!b||now!==a&&now!==b)return;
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
   if(!fingers.size)paired=false;
   take(e);
 }
 for(const [name,f] of Object.entries({pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,lostpointercapture:up})){
   canvas.addEventListener(name,f,{capture:true,passive:false});
 }
 return ()=>{fingers.clear();paired=false};
}
