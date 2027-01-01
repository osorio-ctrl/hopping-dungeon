// Touch owns only its own pointer. A thumb on the stick or a swipe on the
// quiver must never release an arrow. Anchor the drag to the centre of view.
export function mountedBow(tool,canvas,focus,release,shoot){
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
 draw.classList?.add('saddle-draw');draw.id='bowStick';
 draw.title='Mantén y apunta con el arco. Suelta para disparar';
 draw.innerHTML='<i><svg viewBox="0 0 32 32"><path d="M5 5q21 0 22 22L7 25zM4 28L26 6m-7 0h7v7"/></svg></i>';
 lock.onclick=focus;
 let drag;
 function aim(e){
   if(!drag||drag.id!==e.pointerId||tool.pointer!==e.pointerId)return;
   const r=canvas.getBoundingClientRect();
   const x=e.clientX-drag.x,y=e.clientY-drag.y;
   const radius=draw.getBoundingClientRect().width*.34;
   const k=1/Math.max(radius,Math.hypot(x,y),1);
   draw.style.setProperty('--bx',x*k*radius+'px');
   draw.style.setProperty('--by',y*k*radius+'px');
   tool.touchCursor=true;tool.orbiting=false;tool.bowStick=true;
   return tool.cursor={x:r.left+r.width*(.5+x*k*.42),y:r.top+r.height*(.5+y*k*.42)};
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
   drag=null;resetKnob();
   if(tool.riderAim&&shoot){shoot(e.pointerId);return}
   release({pointerId:e.pointerId,button:0,pointerType:'touch',clientX:p.x,clientY:p.y});
 };
 function resetKnob(){
   draw.style.setProperty('--bx','0px');draw.style.setProperty('--by','0px');tool.bowStick=false;
 }
 draw.onpointercancel=draw.onlostpointercapture=e=>{
   if(drag?.id!==e.pointerId)return;
   drag=null;resetKnob();tool.cursor=null;
   if(tool.pointer===e.pointerId){tool.pointer=null;tool.down=false;tool.pull=tool.held=0}
 };
 draw.oncontextmenu=e=>e.preventDefault();
 return (visible,direct=false,focusVisible=visible)=>{
   lock.hidden=!focusVisible;draw.hidden=!visible;
   lock.setAttribute('aria-pressed',String(!!tool.focused));
   lock.ariaLabel=tool.focused?'Liberar objetivo':'Fijar objetivo';
   if(draw.hidden){
     if(drag)draw.onpointercancel({pointerId:drag.id});
     return;
   }
   draw.style.setProperty('--draw',(tool.down?tool.pull:0)*360+'deg');
 };
}
