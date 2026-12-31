// Touch owns only its own pointer. A thumb on the stick or a swipe on the
// quiver must never release an arrow. Anchor the drag to the centre of view.
export function mountedBow(tool,canvas,focus,release){
 const host=document.getElementById('moves');
 const button=(name,path)=>{
   const b=document.createElement('button');
   b.type='button';b.hidden=true;b.className='saddle';b.ariaLabel=name;
   b.innerHTML='<svg viewBox="0 0 32 32"><path d="'+path+'"/></svg><span>'+name+'</span>';
   host.append(b);return b;
 };
 const draw=button('Arco','M5 5q21 0 22 22L7 25zM4 28L26 6m-7 0h7v7');
 const lock=button('Foco','M4 12V4h8m8 0h8v8M4 20v8h8m8 0h8v-8M10 16h12M16 10v12');
 lock.id='focusButton';lock.title='Fijar o liberar objetivo (Ctrl)';
 lock.innerHTML='<svg viewBox="0 0 32 32"><path d="M4 12V4h8m8 0h8v8M4 20v8h8m8 0h8v-8M10 16h12M16 10v12"/></svg>';
 draw.classList?.add('saddle-draw');
 lock.onclick=focus;
 let drag;
 function aim(e){
   if(!drag||drag.id!==e.pointerId||tool.pointer!==e.pointerId)return;
   const r=canvas.getBoundingClientRect();
   const k=Math.max(1.4,Math.min(r.width,r.height)/250);
   tool.touchCursor=true;tool.orbiting=false;
   return tool.cursor={x:r.left+r.width*.5+(e.clientX-drag.x)*k,
                       y:r.top+r.height*.5+(e.clientY-drag.y)*k};
 }
 draw.onpointerdown=e=>{
   if(tool.down||tool.block||e.button||draw.hidden)return;
   e.preventDefault();draw.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,x:e.clientX,y:e.clientY};
   tool.down=true;tool.pointer=drag.id;tool.held=tool.pull=0;tool.cursorDepth=undefined;
   aim(e);
 };
 draw.onpointermove=aim;
 draw.onpointerup=e=>{
   const p=aim(e);if(!p)return;
   drag=null;
   release({pointerId:e.pointerId,button:0,pointerType:'touch',clientX:p.x,clientY:p.y});
 };
 draw.onpointercancel=draw.onlostpointercapture=e=>{
   if(drag?.id!==e.pointerId)return;
   drag=null;
   if(tool.pointer===e.pointerId){tool.pointer=null;tool.down=false;tool.pull=tool.held=0}
 };
 draw.oncontextmenu=e=>e.preventDefault();
 return (visible,direct=false,focusVisible=visible)=>{
   lock.hidden=!focusVisible;draw.hidden=!visible||direct;
   lock.setAttribute('aria-pressed',String(!!tool.focused));
   lock.ariaLabel=tool.focused?'Liberar objetivo':'Fijar objetivo';
   if(draw.hidden){
     if(drag)draw.onpointercancel({pointerId:drag.id});
     return;
   }
   draw.style.setProperty('--draw',(tool.down?tool.pull:0)*360+'deg');
 };
}
