import {animals,beltIcon,highlight,sideRail} from './toolbelt.js';
import {muzzle} from './feeding.js';
import {size,bodyBase} from '../moth/range.js';
import {distance,shift} from '../fauna/ecology.js';
import {clamp} from '../world.js';

export function whistle(C,scene,state,tool,pet){
 const herd=scene.giantPrey,V=C.Cartesian3,M=C.Matrix4;
 const ui=(cls,tag='div',host=document.body)=>{
   const o=document.createElement(tag);o.className=cls;host.append(o);return o;
 };
 const list=ui('hd-pipe hd-icons side'),rail=ui('','div',list),label=ui('','span',list);
 const dialog=ui('hd-lines hd-pet'),note=ui('hd-lines hd-call'),hearts=ui('hd-love');
 list.hidden=dialog.hidden=note.hidden=hearts.hidden=true;
 ui('','style',document.head).textContent=`
 .hd-pet{bottom:16%}.hd-call{bottom:24%;pointer-events:none}
 .hd-love{position:fixed;font:bold 28px system-ui;color:#ff5472;text-shadow:0 2px 0 #86254c,0 0 9px #ff9c89;pointer-events:none;z-index:13;white-space:nowrap}
 .hd-love b{display:inline-block;animation:hd-rise 1.5s ease-out infinite}.hd-love b:nth-child(2){animation-delay:-.8s;font-size:38px}
 .hd-love b:last-child{animation-delay:-.25s}
 @keyframes hd-rise{0%{opacity:0;transform:translateY(12px) scale(.6)}25%{opacity:1}100%{opacity:0;transform:translateY(-65px) scale(1.08)}}`;
 hearts.innerHTML='<b>♥</b><b>♥</b><b>♥</b>';
 list.ariaLabel="Compañeros";
 let selected=0,lastTap=-Infinity,lastIndex,until=0,subject,stroke;
 function toast(text){note.hidden=false;note.textContent=text;until=performance.now()+3200}
 function select(i){
   selected=((i%3)+3)%3;
   highlight(rail,selected,true);
   label.textContent=animals[selected][0];
 }
 const indoors=()=>!!(state.deck?.inside||state.deck?.v7?.room||state.deck?.crown?.room||
   state.deck?.v7&&!state.deck.v7.dorsal);
 function call(free=false){
   if(indoors())return;
   dialog.hidden=true;
   if(!selected){if(free)pet.leave();else pet.call();return}
   if(state.deck)return toast('Llama a tus compañeros desde tierra firme');
   const a=herd.request(selected===1,state,free);
   const name=animals[selected][0];
   if(free)return toast(name+' · Ruta libre');
   if(!a)return toast(selected===1?'Primero ofrece una zanahoria a un conejo':'No hay una polilla en esta región');
   scene.foley?.('flute');toast(name+(a.rabbit?' · En camino · ':' · Turbo · ')+Math.round(distance(state,a))+' m');
 }
 animals.forEach(([name,path],i)=>{
   const b=ui('','button',rail);b.title=name+' · Doble clic para liberar';b.ariaLabel=name;
   b.innerHTML=beltIcon('<path d="'+path+'"/>');
   b.onclick=e=>{
     const t=performance.now(),free=i===lastIndex&&t-lastTap<390;
     select(i);call(free);lastTap=free?-Infinity:t;lastIndex=i;
   };
 });
 select(0);
 sideRail(list,rail,n=>select(selected+n));
 function option(name,path,fn){
   const b=ui('','button',dialog);b.innerHTML=beltIcon('<path d="'+path+'"/>')+name;b.onclick=()=>{dialog.hidden=true;fn(subject)};
 }
 const title=ui('','strong',dialog);
 option('Acariciar','M16 27 5 16C-2 6 11 1 16 10 21 1 34 6 27 16Z',a=>{
   const p=herd.contact.closest(state,a.id);
   if(!p||p.d>2.4)return toast('Acércate hasta poder tocar su cuerpo');
   if(!a.rabbit)herd.pets.adopt(a);
   a.hearts=3;a.stroking=3;a.speed=0;
   stroke={a,t:0};scene.foley?.('pet');
 });
 option('Montar','M2 16Q16-4 30 16 16 36 2 16ZM21 16a5 5 0 1 0-10 0 5 5 0 1 0 10 0',a=>{if(!a.rabbit)herd.pets.adopt(a);pet.pilot(a)});
 option('Cerrar','M8 8 24 24M8 24 24 8',()=>{});
 function clicked(e){
   if(e.button!==0||state.deck||!['none','flute'].includes(tool.id))return false;
   if(!dialog.hidden){dialog.hidden=true;return true}
   const ray=scene.camera.getPickRay(new C.Cartesian2(e.clientX,e.clientY));
   if(!ray)return false;
   let best=Infinity;subject=null;
   for(const a of herd.animals){
     if(a.dead||a.rabbit&&!a.bonded||distance(state,a)>size(a)*95+40)continue;
     // Paws and wingtips can lie outside the broad torso pick volume.
     const contact=herd.contact.closest(state,a.id);
     if(contact?.d<2.65){
       const hit=shift(state,contact.x,contact.y);
       const px=C.SceneTransforms.worldToWindowCoordinates(scene,V.fromDegrees(hit.lon,hit.lat,state.walkZ+state.body.lift+contact.z));
       if(px&&Math.hypot(px.x-e.clientX,px.y-e.clientY)<80){subject=a;break}
     }
     const k=size(a),p=V.fromDegrees(a.lon,a.lat,bodyBase(a)+(a.rabbit?16:0)*k);
     const m=M.inverseTransformation(C.Transforms.eastNorthUpToFixedFrame(p),new M());
     const from=M.multiplyByPoint(m,ray.origin,new V()),dir=M.multiplyByPointAsVector(m,ray.direction,new V());
     const local=v=>[(v.x*Math.cos(a.heading)-v.y*Math.sin(a.heading))/(a.rabbit?19:22),
       (v.x*Math.sin(a.heading)+v.y*Math.cos(a.heading))/(a.rabbit?29:35),v.z/(a.rabbit?19:15)];
     const q=local(from),u=local(dir);
     const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
     const t=-dot(q,u)/dot(u,u),gap=k*k-dot(q,q)+t*t*dot(u,u);
     if(gap<0)continue;
     const depth=Math.sqrt(gap/dot(u,u)),d=Math.max(0,t-depth);
     if(t+depth<0||d>=best)continue;
     subject=a;best=d;
   }
   if(!subject)return false;
   title.textContent=subject.rabbit?'Conejo':'Polilla';dialog.hidden=false;return true;
 }
 function tick(dt){
   if(indoors()){
     list.hidden=dialog.hidden=note.hidden=hearts.hidden=true;
     subject=stroke=null;until=0;delete state.body.caress;return;
   }
   note.hidden=performance.now()>=until;
   if(!state.scout&&!state.dead&&stroke){
     const p=herd.contact.closest(state,stroke.a.id);
     stroke.t+=dt;
     if(!p||p.d>2.65||stroke.t>=2.65||!['flute','none'].includes(tool.id))stroke=null;
     else{
       state.body.caress={...p,t:stroke.t};
       state.travel=Math.atan2(p.x,p.y);
     }
   }else stroke=null;
   if(!stroke)delete state.body.caress;
   const love=!state.deck&&herd.animals.find(a=>a.hearts>0&&distance(a,state)<500);
   hearts.hidden=!love;
   if(!love)return;
   const eating=love.rabbit&&love.snack>0;
   const p=eating?muzzle(love,herd.view.pose(love)):love;
   const z=eating?p.z+size(love)*6:bodyBase(love)+size(love)*(love.rabbit?36:13);
   const px=C.SceneTransforms.worldToWindowCoordinates(scene,V.fromDegrees(p.lon,p.lat,z));
   hearts.style.left=clamp((px?.x??innerWidth/2)-40,10,innerWidth-120)+'px';
   hearts.style.top=clamp(px?.y??innerHeight*.32,96,innerHeight-90)+'px';
 }
 function show(x,y){
   list.hidden=indoors()||x==null||tool.id!=='flute';
   if(indoors()||x==null||!['none','flute'].includes(tool.id)||subject?.dead)dialog.hidden=true;
   if(!list.hidden){
     list.style.left=clamp(x+Math.min(133,innerWidth*.18),0,innerWidth-124)+'px';
     list.style.top=clamp(y,97,innerHeight-97)+'px';
   }
 }
 return {show,clicked,tick,call,select,toast,get open(){return !dialog.hidden},close(){dialog.hidden=true}};
}
