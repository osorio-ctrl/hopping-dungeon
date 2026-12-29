const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const items=[
 ['none','Manos libres','<circle r="11" cx="16" cy="16"/><path d="M8 8l16 16"/>'],
 ['sword','Espada','<path d="M11 18L24 5l4-1-1 5-13 13M7 15l10 10M11 21l-6 6M4 25l3 3"/>'],
 ['bow','Arco','<path d="M5 5q21 0 22 22L7 25zM4 28L26 6m-7 0h7v7"/>']
];
export function toolbelt(host=document.body){
 const bar=document.createElement('div'),rail=document.createElement('div');
 bar.className='hd-belt';bar.role='toolbar';bar.ariaLabel='Herramientas';
 const style=document.createElement('style');
 style.textContent=`
 .hd-belt{position:absolute;left:50%;top:14%;transform:translate(-50%,-50%);width:196px;height:60px;
 z-index:14;pointer-events:auto;touch-action:none;user-select:none;opacity:0;transition:opacity .44s;
 mask-image:linear-gradient(90deg,transparent,#000 24%,#000 76%,transparent)}
 body>.hd-belt{position:fixed}
 .hd-belt[hidden]{display:none!important}
 .hd-belt.show,.hd-belt:focus-within{opacity:1;transition:opacity .13s}
 .hd-belt>div{position:absolute;left:50%;top:0;display:flex;width:max-content;height:60px;align-items:center;
 transition:transform .23s cubic-bezier(.22,.72,.2,1)}
 .hd-belt button,.hd-belt button:hover,.hd-belt button[aria-pressed=true]{all:unset;display:grid;
 place-items:center;width:54px;height:54px;cursor:pointer;color:white;opacity:.69;filter:drop-shadow(0 1px 2px #141316) drop-shadow(0 1px 4px #140e09a8);
 transition:transform .23s,color .2s,opacity .2s,filter .2s;touch-action:none}
 .hd-belt button[aria-pressed=true]{color:#ffdb91;transform:scale(1.27);opacity:1}
 .hd-belt button:focus-visible{outline:1px solid currentColor;outline-offset:-5px;border-radius:50%}
 .hd-belt svg{width:30px;height:30px;pointer-events:none}
 .hd-belt button.edge{filter:drop-shadow(0 2px 2px #181419) blur(.7px)}
 .hd-sight{position:absolute;z-index:9;pointer-events:none;transform:translate(-50%,-50%);width:16px;height:16px;
 border:1px solid #fffc;border-radius:50%;box-shadow:0 0 3px #151515,inset 0 0 3px #151515}
 .hd-sight:after{content:'';position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#ffe3ab;width:3px;height:3px;border-radius:50%;box-shadow:0 1px 2px #000}
 `;
 document.head.append(style);bar.append(rail);host.append(bar);
 const tool={id:'none',x:0,y:0,tx:0,ty:0,pull:0,pitch:0,down:false,first:false,held:0};
 let index=0,drag,timer,prevWheel=-Infinity;
 const reveal=()=>{bar.classList.add('show');clearTimeout(timer);
   timer=setTimeout(()=>{if(!drag)bar.classList.remove('show')},1950)};
 function cancel(){tool.down=tool.first=false;tool.held=tool.pull=0;tool.pointer=null;tool.fire=null}
 function slide(dx=0){rail.style.transform='translateX('+(-27-54*index+dx)+'px)'}
 function select(i){
   const next=clamp(i,0,2);
   if(index!==next){cancel();tool.x=tool.tx=tool.y=tool.ty=0;tool.serial=(tool.serial||0)+1}
   index=next;tool.id=items[index][0];
   [...rail.children].forEach((el,j)=>{
     el.setAttribute('aria-pressed',String(j===index));el.classList.toggle('edge',j!==index);
   });
   slide();reveal();
 }
 items.forEach(([id,label,path],j)=>{
   const el=document.createElement('button');el.type='button';el.title=label;el.ariaLabel=label;el.dataset.tool=id;
   el.innerHTML='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
   el.onclick=e=>{if(!e.detail)select(j)};rail.append(el);
 });
 bar.onpointerenter=reveal;
 bar.onpointerdown=e=>{
   if(drag)return;
   const id=e.target.closest('button')?.dataset.tool;
   drag={id:e.pointerId,x:e.clientX,choice:id?items.findIndex(a=>a[0]===id):index};
   e.preventDefault();bar.setPointerCapture(e.pointerId);rail.style.transition='none';reveal();
 };
 bar.onpointermove=e=>{if(drag?.id===e.pointerId)slide(clamp(e.clientX-drag.x,-110,110))};
 bar.onpointerup=e=>{
   if(drag?.id!==e.pointerId)return;
   const d=drag.x-e.clientX;rail.style.transition='';
   select(Math.abs(d)<14?drag.choice:index+Math.sign(d)*(Math.abs(d)>84?2:1));drag=null;
 };
 bar.onlostpointercapture=bar.onpointercancel=()=>{drag=null;rail.style.transition='';slide();reveal()};
 function wheel(e){
   e.preventDefault();const dy=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
   if(!dy||e.timeStamp-prevWheel<125)return;
   prevWheel=e.timeStamp;select(index+Math.sign(dy));
 }
 bar.addEventListener('wheel',wheel,{passive:false});
 bar.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();e.stopPropagation();select(index+(e.key==='ArrowLeft'?-1:1));rail.children[index].focus()}};
 function show(active,x,y){
   if(bar.hidden===active){bar.hidden=!active;if(active)reveal()}
   if(!active)return;
   if(Number.isFinite(x))bar.style.left=clamp(x,96,(host===document.body?innerWidth:host.clientWidth)-96)+'px';
   if(Number.isFinite(y))bar.style.top=clamp(y,38,(host===document.body?innerHeight:host.clientHeight)*.42)+'px';
 }
 function point(e,box){
   if(tool.first){
     tool.yaw+=clamp(e.clientX-tool.px,-90,90)*.004;
     tool.pitch=clamp(tool.pitch-(e.clientY-tool.py)*.004,-1.24,1.23);
   }else{
     tool.tx=clamp((e.clientX-box.left)/box.width*2-1,-1,1);
     tool.ty=clamp(1-(e.clientY-box.top)/box.height*2,-1,1);
   }
   tool.px=e.clientX;tool.py=e.clientY;
 }
 function tick(dt){
   const follow=1-Math.exp(-dt*23);
   tool.x+=(tool.tx-tool.x)*follow;tool.y+=(tool.ty-tool.y)*follow;
   if(tool.down&&tool.id==='bow'){
     tool.held+=dt;tool.pull=Math.min(1,.23+tool.held*1.55);
     if(tool.held>.25)tool.first=true;
   }else tool.pull*=Math.exp(-dt*15);
 }
 select(0);
 return {bar,tool,show,select,wheel,reveal,point,tick,cancel};
}
