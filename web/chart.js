import {beltIcon} from './mage/toolbelt.js';
import {whaleAtlas} from './leviatham/atlas.js';
import {gameStore} from './saves.js';
import {sampleBase} from './terrain/local.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const wrap=x=>((x+180)%360+360)%360-180;
const metre=111195;
export function projection(center,scale,w,h){
 const dx=scale/w,local=dx*Math.max(.07,Math.cos(center.lat*Math.PI/180));
 const dy=scale>=360?180/h:local+(180/h-local)*clamp((scale-180)/180,0,1);
 return {
   dx,dy,
   pixel:p=>[w/2+wrap(p.lon-center.lon)/dx,h/2+(center.lat-p.lat)/dy],
   point:(x,y)=>({lon:wrap(center.lon+(x-w/2)*dx),lat:center.lat+(h/2-y)*dy})
 };
}
export function readPins(raw){
 try{return JSON.parse(raw).filter(p=>p&&Number.isFinite(p.lon)&&Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180).slice(0,200)}
 catch{return []}
}
// Stamps are drawn at integer pixel sizes. Companions carry a coral heart.
const shapes={
 rabbit:['..##..##..','..#w##w#..','..#w##w#..','..#wwww#..','.#wwwwww#.','.#w#ww#w#.','.#wwrrww#.','..######..'],
 moth:['#..#..#..#','#a..##..a#','#aaabbaaa#','#awabbawa#','#aaabbaaa#','.##abba##.','.#aa##aa#.','..##..##..'],
 whale:['........#.#','..####..#b#','.#bbbb#..#.','#bbbbbb##b#','#b#wbbbbb#.','#wwwww###..','.####......'],
 city:['.#....#..#','###..###.#','#w####w###','#w#ww#w#w#','#w#w##w#w#','##########'],
 pin:['..###..','.#rrr#.','#rrwrr#','#rwwwr#','#rrwrr#','.#rrr#.','..#r#..','...#...'],
 pet:['#..###..#','#bb#b#bb#','.#bbbbb#.','.#w#b#w#.','..#www#..','...###...'],
 star:['...#...','..#a#..','##aaa##','#aaaaa#','.#aaa#.','.#a#a#.','.#...#.']
};
const palette={'#':'#482e20',w:'#fff7db',a:'#ec9943',r:'#dc4c38',b:'#4fa5a1'};
function stamp(ctx,kind,x,y,size,tame){
 const a=shapes[kind]||shapes.star;
 x=Math.round(x-a[0].length*size/2);y=Math.round(y-a.length*size/2);
 for(let j=0;j<a.length;j++)for(let i=0;i<a[j].length;i++){
   const ink=palette[a[j][i]];if(!ink)continue;
   ctx.fillStyle=ink;ctx.fillRect(x+i*size,y+j*size,size,size);
 }
 if(tame){
   ctx.fillStyle=palette.r;
   for(const [i,j,n] of [[0,0,2],[3,0,2],[0,1,5],[1,2,3],[2,3,1]])ctx.fillRect(x+(6+i)*size,y+(j-2)*size,n*size,size);
 }
}
export function installChart({state,boss,data,lakes,residentHeight,markers,expand,close,resume=close}){
 const root=document.createElement('section');root.id='atlas';root.setAttribute('aria-label','Mapa del mundo');
 root.innerHTML='<div class="a-frame"><canvas role="button" tabindex="0" aria-label="Ampliar mapa"></canvas><div class="a-compass">N</div><div class="a-ruler"></div></div><div class="a-status" role="status"></div>';
 document.body.append(root);
 const find=sel=>root.querySelector(sel),canvas=find('canvas'),ctx=canvas.getContext('2d');
 const status=find('.a-status'),ruler=find('.a-ruler');
 const whale=whaleAtlas();
 const exit=document.createElement('button');
 exit.type='button';exit.className='a-exit';exit.textContent='×';exit.setAttribute('aria-label','Cerrar mapa');
 exit.onclick=close;root.append(exit);
 const steps=document.createElement('button');
 steps.type='button';steps.className='a-steps';steps.hidden=true;
 steps.innerHTML=beltIcon(
   '<g transform="rotate(-12 9 19)"><path d="M6 21c0-3-2-5-2-8a4.5 4.5 0 0 1 9 0v8zM6 25h7v1a3.5 3.5 0 0 1-7 0z"/></g>'+
   '<g transform="translate(32 -6) scale(-1 1) rotate(-12 9 19)"><path d="M6 21c0-3-2-5-2-8a4.5 4.5 0 0 1 9 0v8zM6 25h7v1a3.5 3.5 0 0 1-7 0z"/></g>');
 root.append(steps);
 let selected;
 function placeSteps(at,mark){
   selected=mark;steps.hidden=!open||!at||!mark;
   if(steps.hidden)return;
   const active=!!state.routePin&&identity(state.routePin)===identity(mark);
   if(active)state.routePin=mark;
   steps.title=active?'Detener marcha':'Seguir · '+mark.name;
   steps.setAttribute('aria-label',steps.title);steps.setAttribute('aria-pressed',String(active));
   steps.style.left=clamp(at.x,27,w-27)+'px';
   steps.style.top=clamp(at.y<45?at.y+40:at.y-43,open?27:0,h-(open?27:0))+'px';
 }
 steps.onpointerdown=e=>e.stopPropagation();
 steps.onclick=e=>{
   e.stopPropagation();
   if(steps.getAttribute('aria-pressed')==='true')delete state.routePin;
   else state.routePin=selected;
   if(open)resume();
   paint();
 };
 let aboard=false;
 function syncLayer(){
   const local=!!state.deck;
   if(local!==aboard){
     aboard=local;root.classList.toggle('whale',local);task=null;drawn=[];ptr.clear();
     status.textContent='';notice=0;
     root.setAttribute('aria-label',local?'Mapa del Leviathan':'Mapa del mundo');
     if(!local){center=pos();follow=true;base=null}
   }
 }
 const key='hd.chart.pins.1';
 let pins=[],external=[],target;
 const identity=a=>a.kind==='pin'?a.ref:a.id??a.kind+'/'+a.name;
 try{pins=readPins(gameStore().getItem(key))}catch{}
 window.addEventListener('hd:places',e=>{
   if(!Array.isArray(e.detail))return;
   external=e.detail.filter(p=>p&&Number.isFinite(p.lon+p.lat)&&Math.abs(p.lat)<=90)
     .slice(0,500).map(p=>({lon:p.lon,lat:p.lat,kind:['city','whale'].includes(p.kind)?p.kind:'star',name:String(p.name||'Lugar').slice(0,45)}));
   paint();
 });
 function save(){
   try{gameStore().setItem(key,JSON.stringify(pins));return true}catch{return false}
 }
 const pos=()=>({lon:state.scout?.lon??state.lon,lat:state.scout?.lat??state.lat});
 let open=false,center=pos(),miniScale=.018,span=miniScale,follow=true;
 const rasters=[];
 let w=0,h=0,base=null,task=null,refresh=0,again=0,drawn=[],notice=0;
 const ptr=new Map();
 let dragged=false,down;
 function view(){return projection(center,span,w,h)}
 function tell(msg){status.textContent=msg;notice=performance.now()+2600}
 function fit(){
   const width=canvas.clientWidth,height=canvas.clientHeight;
   if(!width||!height)return;
   const ratio=Math.min(2,devicePixelRatio||1);w=width;h=height;
   canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
   ctx.setTransform(ratio,0,0,ratio,0,0);
   task=null;base=rasters[+open]||base;paint();schedule();
 }
 // Rebuild just the terrain layer, in short slices. Movement and pins redraw
 // independently and never cause a DEM request or a Cesium pick.
 function schedule(){
   if(state.deck||task||!w||!h||!root.offsetWidth)return;
   if(!open&&residentHeight&&lakes){
     const offset=base&&view().pixel(base.loc);
     if(!base||span>base.s||Math.abs(offset[0]-w/2)>w*.31||Math.abs(offset[1]-h/2)>h*.31)render(true);
   }
   render(false);
 }
 function render(preview){
   if(task||!w||!h||!root.offsetWidth)return;
   const nx=preview?48:open?Math.min(w,Math.max(260,Math.min(1050,Math.round(w*.8)))):256;
   const ny=Math.min(540,Math.max(48,Math.round(nx*h/w)));
   const target=document.createElement('canvas');target.width=nx;target.height=ny;
   const c=target.getContext('2d'),img=c.createImageData(nx,ny),z=new Float32Array(nx*ny);
   // Sample a margin on the minimap only. Keep the old raster while moving.
   const margin=open?1:1.75;
   const loc={...center},s=span,pr=view(),sx=w*margin/nx,sy=h*margin/ny;
   const job=task={loc,s};let row=0;const smooth=new Float32Array(nx*ny);
   const gap=s<.006?2:s<.04?10:s<.3?50:s<3?200:600;
   function chunk(){
     if(job!==task)return;
     const until=performance.now()+(open?4:1.4);
     do{
       const j=row++%ny,pass=Math.floor((row-1)/ny);
       for(let i=0;i<nx;i++){
         const idx=j*nx+i,k=idx*4;
         if(!pass){
           const p=pr.point((i+.5)*sx-w*(margin-1)/2,(j+.5)*sy-h*(margin-1)/2);
           if(Math.abs(p.lat)>90){z[idx]=-9000;continue}
           const local=s<5?residentHeight(p.lon,p.lat):NaN;
           const v=Number.isFinite(local)?local:sampleBase(data,p.lon,p.lat);
           z[idx]=s<1&&v>0&&lakes.contains(p.lon,p.lat)?-1:v;
           continue;
         }
         const a=idx-(i>0?1:0),b=idx+(i+1<nx?1:0);
         const t=j>0?nx:0,u=j+1<ny?nx:0;
         if(pass===1){
           smooth[idx]=(4*z[idx]+2*(z[a]+z[b]+z[idx-t]+z[idx+u])+z[a-t]+z[b-t]+z[a+u]+z[b+u])/16;
           continue;
         }
         const v=smooth[idx],water=z[idx]<.15;
         const metreStep=Math.max(.3,pr.dy*sy*metre);
         const gx=(smooth[b]-smooth[a])/(2*metreStep),gy=(smooth[idx+u]-smooth[idx-t])/(2*metreStep);
         const hill=(gx*.76+gy*.65)/Math.sqrt(.22+gx*gx+gy*gy);
         const coast=water!== (z[a]<.15)||water!== (z[idx-t]<.15);
         const alpine=clamp((v-750)/2900,0,1),depth=clamp(-v/4600,0,1);
         // Fade closely spaced contours instead of aliasing on steep ridges.
         const interval=gap*5, slope=Math.hypot(gx,gy)*metreStep;
         const line=open&&!water&&slope>.01?clamp(1-Math.abs(v-interval*Math.round(v/interval))/(slope*1.22),0,1)*clamp(2-16*slope/interval,0,1):0;
         const light=(water?17:49)*hill+(coast?43:line*21);
         const rgba=img.data;
         rgba[k]=(water?36-14*depth:45+79*alpine)+light;
         rgba[k+1]=(water?103-47*depth:79+60*alpine)+light;
         rgba[k+2]=(water?122-43*depth:76+61*alpine)+light;
         rgba[k+3]=255;
       }
     }while(row<3*ny&&(preview||performance.now()<until));
     if(row<3*ny){requestAnimationFrame(chunk);return}
     c.putImageData(img,0,0);base=rasters[+open]={target,loc,s:s*margin,dy:pr.dy,height:h*margin};task=null;
     refresh=performance.now();paint();
   }
   if(preview)chunk();else requestAnimationFrame(chunk);
 }
 function invalidate(){
   task=null;clearTimeout(again);paint();again=setTimeout(schedule,55);
 }
 function marks(){
   return [...external,...markers(),...pins.map((p,i)=>({...p,ref:p,kind:'pin',index:i,name:'Pin '+(i+1)}))];
 }
 function paint(){
   if(!w||!root.offsetWidth)return;
   syncLayer();
   if(aboard){
     const msg=whale.draw(ctx,w,h,state.deck,boss?.streets?.chart,open);
     const s=whale.selection();placeSteps(s?.at,s?.mark);
     if(status.textContent!==msg)status.textContent=msg;
     return;
   }
   const pr=view(),now=performance.now();
   ctx.fillStyle='#283f47';ctx.fillRect(0,0,w,h);
   if(base){
     const [x,y]=pr.pixel(base.loc),bw=w*base.s/span,bh=base.height*base.dy/pr.dy;
     ctx.drawImage(base.target,x-bw/2,y-bh/2,bw,bh);
   }
   drawn=[];
   const size=open?2:1;
   const all=marks();
   const live=all.find(a=>identity(a)===target?.key);
   if(live&&target)target.mark=live;
   if(state.routePin)state.routePin=all.find(a=>identity(a)===identity(state.routePin))||state.routePin;
   for(const a of all){
     let [x,y]=pr.pixel(a);
     const tame=a.kind==='pet'||a.kind.startsWith('tame');
     if(x<0||y<0||x>w||y>h)continue;
     if(tame&&Math.hypot(x-w/2,y-h/2)<size*10){x+=size*10;y-=size*8}
     const kind=a.kind==='tameRabbit'?'rabbit':a.kind==='tameMoth'?'moth':a.kind;
     stamp(ctx,kind,x,y,size,tame);drawn.push({...a,x,y});
   }
   const at=target&&drawn.find(a=>identity(a)===target.key);
   placeSteps(at,target?.mark);
   if(target){
     const [tx,ty]=pr.pixel(target.mark),dx=tx-w/2,dy=ty-h/2,r=Math.hypot(dx,dy);
     ctx.save();ctx.strokeStyle='#ffdb91';ctx.lineWidth=2;ctx.shadowColor='#0a111c';ctx.shadowBlur=3;
     if(!open&&r>w*.32){
       ctx.translate(w/2+dx*w*.36/r,h/2+dy*w*.36/r);
       ctx.rotate(Math.atan2(dy,dx));ctx.beginPath();ctx.moveTo(-5,-6);ctx.lineTo(3,0);ctx.lineTo(-5,6);ctx.stroke();
     }else{
       const pin=drawn.find(a=>identity(a)===target.key);
       ctx.beginPath();ctx.arc(pin?.x??tx,pin?.y??ty,open?19:10,0,Math.PI*2);ctx.stroke();
     }
     ctx.restore();
   }
   const [x,y]=pr.pixel(pos());
   ctx.save();ctx.translate(x,y);ctx.rotate(state.travel??state.heading??0);
   ctx.fillStyle='#ffdf95';ctx.strokeStyle='#192733';ctx.lineWidth=2;ctx.beginPath();
   const d=open?11:7;
   ctx.moveTo(0,-d);ctx.lineTo(d*.75,d);ctx.lineTo(0,d*.55);ctx.lineTo(-d*.75,d);
   ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
   const m=pr.dx*metre*Math.cos(center.lat*Math.PI/180),len=Math.max(.01,m*(open?92:42));
   const scale=10**Math.floor(Math.log10(len)),v=scale*(len/scale>=5?5:len/scale>=2?2:1);
   ruler.style.width=(v/m)+'px';ruler.textContent=v>=1000?v/1000+' km':v+' m';
   if(open&&now>notice)status.textContent=target?.mark.name||'';
 }
 function tick(){
   if(!document.hidden&&root.offsetWidth&&w&&getComputedStyle(root).visibility==='visible'){
     syncLayer();
     if(aboard){paint();return}
     if(follow)center=pos();
     const [x,y]=base?view().pixel(base.loc):[0,0];
     if(!open&&task&&base&&(Math.abs(x-w/2)>w*.33||Math.abs(y-h/2)>h*.33))task=null;
     if(!task&&(!base||Math.abs(x-w/2)>w*(open?.038:.17)||Math.abs(y-h/2)>h*(open?.038:.17)||performance.now()-refresh>(open?8500:4200)))schedule();
     paint();
   }
 }
 function zoom(f,x=w/2,y=h/2){
   if(state.deck){whale.magnify(f,x,y,open,w,h);paint();return}
   const a=view().point(x,y);span=clamp(span*f,.00045,360);
   if(open&&!follow){
     const b=view().point(x,y);
     center={lon:wrap(center.lon+a.lon-b.lon),lat:clamp(center.lat+a.lat-b.lat,-89.99,89.99)};
   }
   if(!open)miniScale=span;
   invalidate();
 }
 const xy=e=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*w/r.width,(e.clientY-r.top)*h/r.height]};
 canvas.onwheel=e=>{e.preventDefault();e.stopPropagation?.();zoom(Math.exp(clamp(e.deltaY*.002,-.65,.65)),...xy(e))};
 function hit(x,y,pinsOnly=false){
   let best,d=18;
   for(const a of drawn){
     if(pinsOnly&&a.kind!=='pin')continue;
     const r=Math.hypot(x-a.x,y-a.y);
     if(r<=d){best=a;d=r}
   }
   return best;
 }
 canvas.oncontextmenu=e=>{
   e.preventDefault();
   if(state.deck)return;
   const pin=hit(...xy(e),true);
   if(!pin)return;
   if(target?.key===pin.ref)target=null;
   if(state.routePin?.ref===pin.ref)delete state.routePin;
   pins.splice(pin.index,1);save();tell('Marca eliminada');paint();
 };
 canvas.onpointerdown=e=>{
   if(e.button!==0)return;
   canvas.setPointerCapture(e.pointerId);
   if(!ptr.size){down=xy(e);dragged=false}
   ptr.set(e.pointerId,xy(e));if(ptr.size>1)dragged=true;
 };
 canvas.onpointermove=e=>{
   if(!ptr.has(e.pointerId))return;
   const a=ptr.get(e.pointerId),b=xy(e);ptr.set(e.pointerId,b);
   if(ptr.size===2){
     const c=[...ptr.values()].find(q=>q!==b);
     zoom(Math.max(5,Math.hypot(a[0]-c[0],a[1]-c[1]))/Math.max(5,Math.hypot(b[0]-c[0],b[1]-c[1])),(b[0]+c[0])/2,(b[1]+c[1])/2);
   }else if(open&&(dragged||Math.hypot(b[0]-down[0],b[1]-down[1])>5)){
     dragged=true;
     if(state.deck){whale.pan(b[0]-a[0],b[1]-a[1]);paint();return}
     follow=false;
     const pr=view();center={lon:wrap(center.lon+(a[0]-b[0])*pr.dx),lat:clamp(center.lat+(b[1]-a[1])*pr.dy,-89.99,89.99)};
     invalidate();
   }
 };
 canvas.onpointercancel=canvas.onlostpointercapture=e=>{ptr.delete(e.pointerId)};
 canvas.onpointerup=e=>{
   if(!ptr.delete(e.pointerId)||dragged)return;
   const [x,y]=xy(e),p=view().point(x,y);
   if(!open){expand();return}
   if(state.deck){
     if(whale.choose(x,y)||open)paint();
     else expand();
     return;
   }
   const mark=hit(x,y);
   if(mark){
     const key=identity(mark);
     target=key===target?.key?null:{key,mark};
     tell(target?mark.name:'');paint();return;
   }
   if(Math.abs(p.lat)>90)return;
   if(pins.length>=200){tell('Elimina un pin para añadir otro');return}
   pins.push(p);target={key:p,mark:{...p,ref:p,kind:'pin',name:'Pin '+pins.length}};tell(save()?'Pin '+pins.length+' guardado':'Pin guardado solo en esta sesión');paint();
 };
 canvas.onkeydown=e=>{
   if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!open)expand();else close()}
   if(e.key==='+'||e.key==='-'){e.preventDefault();zoom(e.key==='+'?.5:2)}
 };
 new ResizeObserver(fit).observe(canvas);
 setInterval(tick,160);
 function setOpen(next){
   if(next===open)return;
   const old=root.getBoundingClientRect();
   open=next;steps.hidden=true;selected=null;root.classList.toggle('large',open);
   center=pos();follow=true;span=miniScale;notice=0;ptr.clear();
   whale.reset();
   canvas.setAttribute('aria-label',open?(state.deck?'Mapa del Leviathan. Selecciona un destino':'Mapa del mundo. Toca para colocar un pin'):'Ampliar mapa');
   const box=root.getBoundingClientRect();
   if(old.width&&box.width&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
     root.animate([{transform:'translate('+(old.left-box.left)+'px,'+(old.top-box.top)+'px) scale('+(old.width/box.width)+','+(old.height/box.height)+')'},{transform:'none'}],{duration:330,easing:'cubic-bezier(.19,.78,.25,1)'});
   }
   fit();if(open)canvas.focus({preventScroll:true});
 }
 return {setOpen};
}
