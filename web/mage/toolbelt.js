const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const equipment=[
 ['none','Manos libres','<circle r="11" cx="16" cy="16"/><path d="M8 8l16 16"/>'],
 ['sword','Espada','<path d="M11 18L24 5l4-1-1 5-13 13M7 15l10 10M11 21l-6 6M4 25l3 3"/>'],
 ['bow','Arco','<path d="M5 5q21 0 22 22L7 25zM4 28L26 6m-7 0h7v7"/>'],
 ['shield','Escudo · equipar o quitar','<path d="M16 3L27 7v8q0 9-11 14Q5 24 5 15V7zM16 4v23M6 12h20"/>'],
 ['flute','Flauta · Llamar a compañeros','<path d="M4 25 24 5l3 3L7 28zM6 23l3 3m11-17 3 3m2-8 3 3M11 21l-3-3m7-1-3-3m7-1-3-3"/>']
];
export const scoutIcon='M16 12C10 4 1 3 3 10l3 6 7 1-5 4-2 7 7-5 3-5 3 5 7 5-2-7-5-4 7-1 3-6c2-7-7-6-13 2ZM16 9v11';
export const animals=[
 ['Giyerno',scoutIcon],
 ['Conejo','M10 14C2-1 14 0 15 13h2C18 0 30-1 22 14c8 8 1 14-6 14S2 22 10 14Zm1 5v1m10-1v1m-6 3h2'],
 ['Polilla','M16 14C6 2 1 6 4 17l6 1c-10 11 4 13 6 2 2 11 16 9 6-2l6-1C31 6 26 2 16 14Zm0 10V12l-4-7m4 7 4-7']
];

export function beltIcon(path){
 return '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
}
export function highlight(rail,index,vertical=false){
 [...rail.children].forEach((el,j)=>{
   el.setAttribute('aria-pressed',String(j===index));el.classList.toggle('edge',j!==index);
 });
 if(vertical)rail.style.transform='translateY('+(-27-54*index)+'px)';
}
// Keep gesture ownership on the toolbar until release, including when
// Android moves outside the original icon or reports buttons=0.
export function railDrag(e,vertical=false){
 return {id:e.pointerId,x:e.clientX,y:e.clientY,last:vertical?e.clientY:e.clientX,
   vertical,moved:false};
}
export function railSteps(d,e,step=32){
 if(!d||d.id!==e.pointerId)return 0;
 if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>9)d.moved=true;
 const pos=d.vertical?e.clientY:e.clientX;
 const n=Math.trunc((d.last-pos)/step);
 d.last-=n*step;
 return n;
}
export function sideRail(box,rail,cycle){
 let drag,last=-Infinity,suppress=false;
 box.role='toolbar';
 box.onpointerdown=e=>{
   if(drag||e.button!==0)return;
   drag={...railDrag(e,true),button:e.target?.closest('button')};
   suppress=true;e.preventDefault();e.stopPropagation();box.setPointerCapture(e.pointerId);
 };
 box.onpointermove=e=>{
   if(drag?.id!==e.pointerId)return;
   const n=railSteps(drag,e);if(n)cycle(n);
   e.stopPropagation();
 };
 box.onpointerup=e=>{
   if(drag?.id!==e.pointerId)return;
   const n=railSteps(drag,e);if(n)cycle(n);
   const button=!drag.moved&&drag.button;
   drag=null;e.preventDefault();e.stopPropagation();
   if(button)button.click();
 };
 box.onpointercancel=box.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null};
 // A browser-generated click after the captured pointer is not a second tap.
 // Keyboard activation and the intentional button.click() remain accessible.
 box.addEventListener('click',e=>{if(suppress&&e.detail){e.preventDefault();e.stopImmediatePropagation()}},true);
 box.addEventListener('wheel',e=>{
   e.stopPropagation();e.preventDefault();
   const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
   if(delta&&e.timeStamp-last>125){cycle(Math.sign(delta));last=e.timeStamp}
 },{passive:false});
 box.onkeydown=e=>{
   if(!['ArrowUp','ArrowDown'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();cycle(e.key==='ArrowUp'?-1:1);
   rail.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
 };
}
const companion=[
 ['giyerno','Controlar a Giyerno','<path d="'+scoutIcon+'"/>'],
 ['return','Volver al Errante','<circle cx="16" cy="16" r="12"/><path d="M8 8 24 24"/>']
];
export function toolbelt(host=document.body,onReturn=null){
 const items=onReturn?companion:equipment;
 const bar=document.createElement('div'),rail=document.createElement('div'),windowEl=document.createElement('div');
 const slots=onReturn?[0,1]:[0,1,2,4];
 bar.className=onReturn?'hd-belt scout':'hd-belt';bar.role='toolbar';
 bar.classList.add("hd-icons");
 bar.ariaLabel=onReturn?'Herramientas de Giyerno':'Herramientas';
 const style=document.createElement('style');
 style.textContent=`
 :root{--belt-gold:#ffdb91;--belt-shadow:drop-shadow(0 1px 2px #141316) drop-shadow(0 1px 4px #140e09a8);--belt-type:600 12px system-ui,sans-serif}
 .hd-belt{position:absolute;left:50%;top:14%;transform:translate(-50%,-50%);width:258px;height:60px;
 z-index:14;pointer-events:auto;touch-action:none;user-select:none;opacity:0;transition:opacity .44s}
 .hd-belt .tools{position:absolute;inset:0 64px 0 0;overflow:hidden;mask-image:linear-gradient(90deg,transparent,#000 14%,#000 86%,transparent)}
 .hd-belt[role=toolbar]>button[data-tool=shield]{position:absolute;top:3px;right:0}
 .hd-belt:after{content:'';position:absolute;right:59px;top:14px;height:32px;width:1px;background:#fff8;pointer-events:none}
 body>.hd-belt{position:fixed}
 .hd-belt.scout{width:174px;z-index:20}
 .hd-belt.scout .tools{right:0}
 .hd-belt.scout.rider:not([hidden]){opacity:1;pointer-events:auto}
 .hd-belt.scout.rider button:disabled{opacity:.32}
 .hd-belt.scout:after{display:none}
 .hd-belt[hidden]{display:none!important}
 .hd-belt:not(.show):not(:focus-within){pointer-events:none}
 .hd-belt.show,.hd-belt:focus-within{opacity:1;transition:opacity .13s}
 .hd-belt .tools>div{position:absolute;left:50%;top:0;display:flex;width:max-content;height:60px;align-items:center;
 transition:transform .23s cubic-bezier(.22,.72,.2,1)}
 .hd-icons button,.hd-icons button:hover,.hd-icons button[aria-pressed=true]{all:unset;display:grid;
 place-items:center;width:54px;height:54px;cursor:pointer;color:white;opacity:.69;filter:var(--belt-shadow);
 transition:transform .23s,color .2s,opacity .2s,filter .2s;touch-action:none}
 .hd-icons button[aria-pressed=true]{color:var(--belt-gold);transform:scale(1.27);opacity:1}
 .hd-icons button:focus-visible{outline:1px solid currentColor;outline-offset:-5px;border-radius:50%}
 .hd-icons svg{width:30px;height:30px;pointer-events:none}
 .hd-icons button.equipped{color:#7fffea;opacity:1}
 .hd-icons button.edge{filter:drop-shadow(0 2px 2px #181419) blur(.7px)}
 .hd-icons button:hover{color:#fff4d6;opacity:1}
 .hd-icons button[aria-pressed=true]:hover{color:var(--belt-gold)}
 .hd-icons.side{position:fixed;z-index:15;touch-action:none;user-select:none;display:flex;align-items:center;
 width:124px;height:194px;transform:translateY(-50%);overflow:hidden;mask-image:linear-gradient(transparent,#000 14%,#000 86%,transparent)}
 .hd-icons.side[hidden]{display:none}
 .hd-icons.side>div{position:absolute;top:50%;transition:transform .23s cubic-bezier(.22,.72,.2,1)}
 .hd-icons.side span{margin-left:54px;font:var(--belt-type);letter-spacing:.15px;pointer-events:none;color:var(--belt-gold);text-shadow:0 1px 2px #141316,0 1px 5px #140e09}
 @media(prefers-reduced-motion:reduce){.hd-icons.side>div,.hd-icons button,.hd-belt .tools>div{transition:none}}
 .hd-danger{position:fixed;transform:translate(-50%,-50%);pointer-events:none;z-index:8;
 border-radius:50%;border:2px solid currentColor;box-shadow:0 0 18px currentColor,inset 0 0 28px currentColor}
 .hd-danger.now{border-width:4px;box-shadow:0 0 32px currentColor,inset 0 0 42px currentColor,0 0 5px white}
 .hd-danger i{position:absolute;inset:0}
 .hd-danger i:before{content:'';position:absolute;top:-17px;left:50%;margin-left:-12px;
 border-left:12px solid transparent;border-right:12px solid transparent;border-top:16px solid currentColor;filter:drop-shadow(0 0 6px currentColor)}
 .hd-danger strong{position:absolute;bottom:10%;left:50%;transform:translateX(-50%);font:bold 16px monospace;
 letter-spacing:1px;white-space:nowrap;text-shadow:0 2px 3px #000,0 0 6px #000}
 body:has(>.hd-sight:not([hidden])) #globe canvas{cursor:none}
 .hd-focus-bars{position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden}
 .hd-focus-bars:before,.hd-focus-bars:after{content:'';position:absolute;left:0;width:100%;height:5.5%;background:#000;transition:transform .42s cubic-bezier(.4,0,.2,1)}
 .hd-focus-bars:before{top:0;transform:translateY(-100%)}
 .hd-focus-bars:after{bottom:0;transform:translateY(100%)}
 .hd-focus-bars.active:before,.hd-focus-bars.active:after{transform:translateY(0)}
 body:has(>.hd-focus-bars.active):has(>.hd-assist.locked:not([hidden])) #globe canvas{cursor:none}
 @media(prefers-reduced-motion:reduce){.hd-focus-bars:before,.hd-focus-bars:after{transition:none}}
 .hd-assist{position:fixed;pointer-events:none;z-index:8;width:12px;height:12px;transform:translate(-50%,-50%) rotate(45deg);border:1.5px solid;box-shadow:0 0 4px #10182e}
 .hd-assist.locked{width:22px;height:22px;border-radius:50%;box-shadow:0 0 0 1px #10182ea0,inset 0 0 0 1px #10182e90}
 .hd-assist.locked:after{content:'';position:absolute;inset:8px;background:currentColor;box-shadow:0 0 3px #182033}
 .hd-sight{position:fixed;z-index:9;pointer-events:none;transform:translate(-50%,-50%);width:16px;height:16px;
 border:1px solid #fffc;border-radius:50%;box-shadow:0 0 3px #151515,inset 0 0 3px #151515}
 .hd-sight.charging{width:22px;height:22px;border:2px solid transparent;background:conic-gradient(#ffdf96 var(--charge),transparent 0) border-box;mask:radial-gradient(transparent 58%,#000 61%)}
 .hd-sight:after{content:'';position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#ffe3ab;width:3px;height:3px;border-radius:50%;box-shadow:0 1px 2px #000}
 `;
 if(!document.getElementById('hd-tool-styles')){
   style.id='hd-tool-styles';document.head.append(style);
 }
 windowEl.className='tools';windowEl.append(rail);bar.append(windowEl);host.append(bar);
 const tool={id:'none',x:0,y:0,tx:0,ty:0,pull:0,pitch:0,down:false,aim:0,guardMix:0,pointerSign:1,held:0,shield:false,block:false,force:0,vx:0,vy:0};
 let index=0,drag,timer,until=0,slow=0,prevWheel=-Infinity;
 const reveal=()=>{bar.classList.add('show');clearTimeout(timer);
   timer=setTimeout(()=>{if(!drag&&tool.guardPointer==null)bar.classList.remove('show')},1950)};
 function cancel(){tool.block=false;tool.guardPointer=null;tool.down=false;tool.held=tool.pull=0;tool.pointer=null;tool.fire=tool.bowTarget=null;tool.cursorDepth=undefined}
 function slide(dx=0){rail.style.transform='translateX('+(-27-54*(onReturn?index:clamp(index,.62,2.38))+dx)+'px)'}
 function select(next,scroll=false){
   if(!scroll)until=0;
   if(next===3){
     tool.shield=!tool.shield;
     if(!tool.shield){tool.block=false;tool.guardPointer=null}
   }else if(slots.includes(next)){
     if(slots[index]!==next){
       cancel();tool.x=tool.tx=tool.y=tool.ty=0;tool.serial=(tool.serial||0)+1;
       tool.force=tool.vx=tool.vy=0;
     }
     index=slots.indexOf(next);tool.id=items[next][0];
   }
   highlight(rail,index);
   const shield=bar.querySelector('[data-tool=shield]');
   shield?.setAttribute('aria-pressed',String(tool.shield));
   shield?.classList.toggle('equipped',tool.shield);
   slide();reveal();
   if(onReturn&&!scroll&&tool.id==='return')onReturn();
 }
 function cycle(n,scroll=false){select(slots[clamp(index+n,0,slots.length-1)],scroll)}
 items.forEach(([id,label,path],j)=>{
   const el=document.createElement('button');el.type='button';el.title=label;el.ariaLabel=label;el.dataset.tool=id;
   el.innerHTML=beltIcon(path);
   el.onclick=e=>{if(!e.detail)select(j)};(j===3?bar:rail).append(el);
 });
 bar.onpointerenter=reveal;
 bar.onpointerdown=e=>{
   if(drag||e.button!==0)return;
   const id=e.target.closest('button')?.dataset.tool;
   drag={...railDrag(e),choice:id?items.findIndex(a=>a[0]===id):slots[index],touch:e.pointerType==='touch'};
   if(id==='shield'&&tool.shield&&drag.touch){
     cancel();tool.block=true;tool.guardPointer=e.pointerId;tool.guardStart=e.timeStamp;
   }
   e.preventDefault();e.stopPropagation();bar.setPointerCapture(e.pointerId);reveal();
 };
 function dragBelt(e){
   if(drag?.id!==e.pointerId)return;
   if(drag.touch&&!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>9){
     drag.vertical=Math.abs(e.clientY-drag.y)>Math.abs(e.clientX-drag.x);
     drag.last=drag.vertical?drag.y:drag.x;
   }
   const n=railSteps(drag,e);
   if(drag.moved)unguard(e);
   if(n)cycle(n,true);
   if(drag.moved)slide(clamp((drag.vertical?e.clientY:e.clientX)-drag.last,-32,32));
   e.stopPropagation();reveal();
 }
 bar.onpointermove=dragBelt;
 bar.onpointerup=e=>{
   if(drag?.id!==e.pointerId)return;
   dragBelt(e);
   const guarded=unguard(e),choice=drag.choice,moved=drag.moved;
   drag=null;
   if(!moved&&(!guarded||e.timeStamp-tool.guardStart<210))select(choice);
   else slide();
   e.preventDefault();e.stopPropagation();reveal();
 };
 bar.onlostpointercapture=bar.onpointercancel=e=>{
   if(drag?.id!==e.pointerId)return;
   unguard(e);drag=null;slide();reveal();
 };
 function wheel(e){
   e.preventDefault();const dy=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
   if(!dy||e.timeStamp-prevWheel<125)return;
   prevWheel=e.timeStamp;until=performance.now()+560;cycle(Math.sign(dy),true);
 }
 bar.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();e.stopPropagation();cycle(e.key==='ArrowLeft'?-1:1);rail.children[index].focus()}};
 function show(active,x,y){
   if(bar.hidden===active){bar.hidden=!active;if(active)reveal()}
   if(!active){until=0;drag=null;return}
   if(Number.isFinite(x))bar.style.left=clamp(x,122,(host===document.body?innerWidth:host.clientWidth)-122)+'px';
   if(Number.isFinite(y))bar.style.top=clamp(y,38,(host===document.body?innerHeight:host.clientHeight)*.42)+'px';
 }
 function point(e,box){
   tool.tx=clamp((e.clientX-box.left)/box.width*2-1,-1,1);
   tool.ty=clamp(1-(e.clientY-box.top)/box.height*2,-1,1);
 }
 function focus(dt,menu=false){
   if(onReturn&&until&&performance.now()>=until){
     until=0;
     if(!bar.hidden&&!drag&&tool.id==='return')onReturn();
   }
   const target=menu||!bar.hidden&&(drag||performance.now()<until)?1:0;
   const next=slow+(target-slow)*(1-Math.exp(-dt*18));
   if(next!==slow){
     slow=next<.005?0:next>.995?1:next;
   }
   // Both belts can finish their transitions in the same frame.
   // Only the world is blurred. Interactive overlays always stay sharp.
   return 1-slow*.57;
 }
 function doubleTap(){
   // Toggle the actual equipment, not only the guard animation.
   const equip=!tool.shield;
   cancel();select(3);
   tool.block=equip;
   reveal();
 }
 function guard(e){
   if(!tool.shield||e.button!==2||e.shiftKey)return false;
   cancel();tool.block=true;tool.guardPointer=e.pointerId;return true;
 }
 function unguard(e){
   if(!tool.block||e.pointerId!==tool.guardPointer)return false;
   tool.block=false;tool.guardPointer=null;return true;
 }
 function tick(dt){
   const dx=tool.tx*tool.pointerSign-tool.x,dy=tool.ty-tool.y;
   const k=1-Math.exp(-dt*15);
   tool.vx+=(Math.tanh(dx*5)-tool.vx)*k;
   tool.vy+=(Math.tanh(dy*5)-tool.vy)*k;
   tool.force+=(Math.min(1,Math.hypot(dx,dy)*5)-tool.force)*k;
   const follow=1-Math.exp(-dt*23);
   tool.x+=dx*follow;tool.y+=(tool.ty-tool.y)*follow;
   for(const [key,on] of [['aim',tool.focused],['guardMix',tool.block]]){
     const step=dt/(key==='aim'?.48:.24);
     tool[key+'Time']=clamp((tool[key+'Time']||0)+(on?step:-step),0,1);
     const t=tool[key+'Time'];
     tool[key]=t*t*(3-2*t);
   }
   if(tool.down&&tool.id==='bow'){
     tool.held+=dt;tool.pull=Math.min(1,.23+tool.held*1.55);
   }else tool.pull*=Math.exp(-dt*15);
 }
 select(0);
 return {bar,tool,doubleTap,guard,unguard,focus,show,select,wheel,reveal,point,tick,cancel};
}
