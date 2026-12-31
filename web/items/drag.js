import {stock} from './world.js';

// A left drag drops a stack. Hold the right button to carry a stack
// while clicking with the left. Pointer capture also supports touch.
export function inventoryDrag(list,panel,loot,inventory){
 const badge=document.createElement('aside');
 badge.id='d-grab';badge.hidden=true;
 const icon=document.createElement('canvas'),label=document.createElement('span');
 badge.append(icon,label);panel.append(badge);
 let held,suppress=false;
 const count=()=>stock()[held.id]||0;
 function outside(e){
   const r=list.closest('.d-materials').getBoundingClientRect();
   return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;
 }
 function cancel(){
   if(!held)return;
   const {pointer}=held;held=null;badge.hidden=true;
   if(list.hasPointerCapture(pointer))list.releasePointerCapture(pointer);
 }
 function move(e){
   if(!held||held.pointer!==e.pointerId)return;
   if(!held.drag&&Math.hypot(e.clientX-held.x,e.clientY-held.y)<7)return;
   held.drag=true;held.out=outside(e);badge.hidden=false;
   badge.style.left=e.clientX+'px';badge.style.top=e.clientY+'px';
   label.textContent='×'+held.n+(held.out?(held.right?' · Clic para soltar uno':' · Soltar todo'):'');
 }
 function send(one){
   if(!loot?.discard(held.id,one)){
     document.getElementById('d-count').textContent='No hay espacio para soltarlo aquí';
     cancel();return;
   }
   held.n=count();inventory();
   if(!held.n||!one)cancel();
   else label.textContent='×'+held.n+' · Clic para soltar uno';
 }
 list.addEventListener('pointerdown',e=>{
   const c=e.target.closest('[data-material]');
   if(!c||held||![0,2].includes(e.button))return;
   const id=c.dataset.material,n=stock()[id];
   if(!(n>0))return;
   const src=c.querySelector('canvas');
   icon.width=src.width;icon.height=src.height;icon.getContext('2d').drawImage(src,0,0);
   held={id,n,pointer:e.pointerId,x:e.clientX,y:e.clientY,right:e.button===2};
   list.setPointerCapture(e.pointerId);
 });
 window.addEventListener('pointermove',move,true);
 list.addEventListener('pointercancel',cancel);
 list.addEventListener('lostpointercapture',e=>{if(!held?.right||!(e.buttons&2))cancel()});
 list.addEventListener('contextmenu',e=>e.preventDefault());
 panel.addEventListener('contextmenu',e=>{if(held||panel.dataset.page==='bag')e.preventDefault()});
 // Chorded mouse buttons issue mousedown, but no second pointerdown.
 window.addEventListener('mousedown',e=>{
   if(held?.right&&held.drag&&e.button===0&&outside(e)){
     e.preventDefault();e.stopImmediatePropagation();send(true);
   }
 },true);
 window.addEventListener('pointerup',e=>{
   if(!held||held.pointer!==e.pointerId)return;
   move(e);
   if(held.drag){
     suppress=true;setTimeout(()=>suppress=false,0);
     if(!held.right&&held.out)send(false);
   }else if(!held.right)list.querySelector('[data-material="'+held.id+'"]')?.click();
   cancel();
 },true);
 panel.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation()}},true);
 window.addEventListener('blur',cancel);
 return cancel;
}
