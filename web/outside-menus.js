// Dismiss only on a deliberate primary click/tap that starts AND ends
// outside the same menu. Dragging, pinching and opening another menu
// never count as outside clicks.
export function outsideMenus(root,menus,consume){
 const fingers=new Set();
 let candidate;
 const take=e=>{e.preventDefault();e.stopImmediatePropagation()};
 function down(e){
   if(e.pointerType==='touch')fingers.add(e.pointerId);
   if(fingers.size>1){candidate=null;return}
   if(e.button!==0||candidate)return;
   const outside=menus().filter(m=>!m.inside(e));
   if(outside.length)candidate={id:e.pointerId,x:e.clientX,y:e.clientY,slop:e.pointerType==='touch'?5:8,outside};
 }
 function move(e){
   if(candidate?.id===e.pointerId&&Math.hypot(e.clientX-candidate.x,e.clientY-candidate.y)>candidate.slop)candidate=null;
 }
 function up(e){
   fingers.delete(e.pointerId);
   if(candidate?.id!==e.pointerId)return;
   const c=candidate;candidate=null;
   if(Math.hypot(e.clientX-c.x,e.clientY-c.y)>c.slop)return;
   const closed=c.outside.filter(m=>!m.inside(e)&&m.open());
   for(const m of closed)m.close();
   if(closed.length&&consume(e)){take(e)}
 }
 function lost(e){
   fingers.delete(e.pointerId);
   if(candidate?.id===e.pointerId)candidate=null;
 }
 for(const [name,fn] of Object.entries({pointerdown:down,pointermove:move,pointerup:up,pointercancel:lost,lostpointercapture:lost}))
   root.addEventListener(name,fn,{capture:true,passive:false});
 return {pending:id=>candidate?.id===id,reset(){candidate=null;fingers.clear()}};
}
