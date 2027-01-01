import {nearCar,park,stepCar} from './streetCars.js';
import {concourse} from '../concourse.js';
import {objectActions} from './objectActions.js';
import {beltIcon,toolbelt,animals} from '../../mage/toolbelt.js';
import {stock,trade,buyItem} from '../../items/world.js';
import './gabinete/tracks.js';
import './gabinete/replays.js';
import {townEnabled,setTown} from '../townSwitch.js';
import {boarded,session} from './runtime.js';
import {survey} from './survey.js';
import {roomView} from './view.js';
import {streetTap} from '../footing.js';
export function atlasControls(C,scene,state,query){
 const root=document.createElement('div');
 root.id='v7Control';root.className='hd-icons';root.hidden=true;
 root.style.cssText='position:fixed;z-index:90;left:var(--pad,14px);bottom:calc(max(91px,71px + env(safe-area-inset-bottom)) + clamp(94px,28vw,126px) + 16px);display:flex;gap:8px;align-items:end;color:#f9edce;font:14px system-ui;max-width:90vw;pointer-events:auto';
 root.innerHTML='<style>@media(max-height:565px) and (min-width:510px){#v7Control{bottom:146px!important}}#v7Control:has(section:not([hidden])){bottom:10px!important;flex-direction:column-reverse}#v7Control:has(section:not([hidden])) .v7-mount{display:none}#v7Control section :is(button,select,input,a),#v7toggle{display:inline-block;box-sizing:border-box;position:static;background:#0d252bdc;color:inherit;font:inherit;border:1px solid #ebc47e66;border-radius:9px;margin:2px;padding:9px;text-decoration:none;max-width:240px}#v7Control [hidden]{display:none!important}#v7Control section{border-radius:12px;padding:7px;background:#081a20ee;max-width:270px;max-height:59vh;overflow:auto}</style><button id="v7toggle">Leviathan · V7</button><section hidden><div></div><input placeholder="Código o destino"><select aria-label="Destino"></select><br><button>Ir</button><button>Volver al lomo</button><br><button>Salir del edificio</button><br><button>Probar derrumbe</button><br><a href="./leviatham/v7/atlas.html" target="_blank" rel="noopener">Consultar atlas V7</a><br><a href="./leviatham/v7/gabinete/Abrir.html" target="_blank" rel="noopener">Gabinete de arquitectura V7</a></section>';
 document.body.append(root);
 const [toggle,go,back,out,fall]=root.querySelectorAll('button'),panel=root.querySelector('section'),label=root.querySelector('div'),sel=root.querySelector('select'),filter=root.querySelector('input');
 let load,sim,dest=[],drawer,mouse,attempted,last;
 const kitchen=V7Kitchen.interfaceFor();
 const market={stock,buyItem,pay:()=>trade(true)};
 const markers=objectActions(C,scene,state,kitchen);
 toggle.hidden=!query.has('debugV7');
 const mountButton=document.createElement('button');
 mountButton.innerHTML=beltIcon('<path d="M4 26h24M7 21l1-11 8 4 8-4 1 11M16 16V3m-5 5 5-5 5 5"/>');
 mountButton.className='v7-mount';
 mountButton.hidden=true;root.append(mountButton);
 const riding=toolbelt(document.body,()=>mountButton.onclick());
 riding.bar.hidden=true;riding.bar.classList.add('rider');
 const badge=riding.bar.querySelector('[data-tool=giyerno]'),leave=riding.bar.querySelector('[data-tool=return]');
 const caption=document.createElement('span');
 caption.style.cssText='position:absolute;top:58px;left:50%;transform:translateX(-50%);font:600 14px system-ui;color:#ffe4aa;text-shadow:0 1px 3px #000,0 1px 6px #000;white-space:nowrap;pointer-events:none';
 riding.bar.append(caption);
 let car,badgeName;
 function showRide(q,visible){
   const t=q?.v7?.ride,train=t?.vehicle,m=q?.mount;
   const on=visible&&(train||q.vehicle||m?.riding);
   riding.show(!!on,innerWidth/2,Math.max(56,innerHeight*.14));
   if(!on){badgeName=null;return}
   const [name,path]=train?['Metro','M6 21V7Q6 3 10 3H22Q26 3 26 7V21H6M6 14H26M16 3V14M11 21L6 28M21 21L26 28']:
     q.vehicle?[q.vehicle.spec.name,'M5 23V14L9 7H23L27 14V23H5M6 14H26M9 19H11M21 19H23']:animals[m.a.rabbit?1:2];
   if(badgeName!==name){
     badgeName=name;riding.select(0);
     riding.bar.ariaLabel='Herramientas de '+name;
     badge.innerHTML=beltIcon('<path d="'+path+'"/>');
     badge.title=badge.ariaLabel=name;
   }
   const stop=train&&t.platform();
   const to=train&&((t.velocity<0?-1:1)*t.facing>0?t.edge.b:t.edge.a);
   const text=train?'M'+(t.edge.line+1)+' · '+(stop?stop.name:to.name+' · '+Math.round(t.velocity*3.6)+' km/h'):'';
   if(caption.textContent!==text)caption.textContent=text;
   const message=train?(Math.abs(t.velocity)>.02?'Frenar':t.platform()?'Bajar en '+t.platform().name:'Bajar en un andén'):'Desmontar';
   leave.title=leave.ariaLabel=message+' · F';
   if(!train||Math.abs(t.velocity)<.02){
     if(leave.dataset.action!=='exit'){
       leave.innerHTML=beltIcon('<path d="M16 5H5v22h11m5-18 7 7-7 7m6-7H12"/>');
       leave.dataset.action='exit';
     }
   }else if(leave.dataset.action!=='brake'){
     leave.innerHTML=beltIcon('<rect x="7" y="7" width="18" height="18" rx="2"/>');leave.dataset.action='brake';
   }
   leave.disabled=!!(train&&!t.platform()&&Math.abs(t.velocity)<.02);
 }
 function getOff(q){
   const c=q.vehicle;
   if(q.v7&&c.curve)return park(q,state,c);
   delete q.vehicle;
   if(!c||q.v7)return;
   const track=scene.roadSurface;
   for(const side of [1,-1])for(let j=0;j<7;j++){
     const r=(c.spec.w/2+1.55+j*.6)*side,x=c.x+c.fz*r,z=c.z-c.fx*r;
     const g=track.sample(x,z,c.y);
     if(!g.blocked&&Math.abs(g.height-c.y)<2.4){
       Object.assign(q,{x,y:g.height,z});return;
     }
   }
 }
 mountButton.onclick=()=>{
   const q=state.deck;
   if(q?.v7?.ride?.vehicle){q.v7.alight();return}
   if(q?.vehicle){getOff(q);return}
   if(car?.curve&&q.v7&&!q.v7.ride){
     Object.defineProperty(q,'vehicle',{value:car,configurable:true});
     delete state.routePin;state.body.lift=state.body.speed=state.body.vy=0;return;
   }
   if(car&&!q.v7&&!q.mount?.riding&&car.state==='road'&&scene.roadCars?.includes(car)){
     Object.defineProperty(q,'vehicle',{value:car,configurable:true});
     delete state.routePin;state.body.lift=state.body.speed=state.body.vy=0;return;
   }
   const m=state.deck?.mount;
   if(m&&(m.riding||!mountButton.hidden)){if(!m.stride?.cliff){m.riding=!m.riding;delete m.stride;delete state.routePin}}
 };
 window.addEventListener('keydown',e=>{
   if(e.code!=='KeyF'||e.repeat||root.hidden||(mountButton.hidden&&riding.bar.hidden)||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
   e.stopImmediatePropagation();e.preventDefault();mountButton.onclick();
 },true);
 let choice=0,pendingKitchen='',busy=0;
 const shortcuts=document.createElement('div');panel.insertBefore(shortcuts,filter);
 const shortcut=(name,fn)=>{const b=document.createElement('button');b.textContent=name;b.onclick=fn;shortcuts.append(b)};
 shortcut('Londres · centro',()=>boot('barrio-5'));
 shortcut('Puerto Abisal',()=>boot('barrio-37'));
 shortcut('Cuevas · Candil',()=>boot('barrio-17'));
 for(const [id,name] of V7Replay.places)shortcut(name,()=>boot('cocina-'+id));
 shortcut('▶ Efectos de comidas',()=>V7Replay.open(0));
 const active=()=>state.deck?.v7||state.deck?.crown;
 window.addEventListener('keydown',e=>{
  const host=active();
  if(root.hidden||!host||host.ride||!panel.hidden||!kitchen.panel.hidden||e.repeat||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  if(!['KeyF','KeyG','KeyR'].includes(e.code)||!host.actions.length&&!host.carry)return;
  e.stopImmediatePropagation();e.preventDefault();
  if(e.code==='KeyR')choice=(choice+1)%Math.max(1,host.actions.length);
  else if(e.code==='KeyF'||host.carry)host.operate(choice,e.code==='KeyG');
 },true);
 function options(){
 const q=filter.value.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 sel.replaceChildren(...[...(scene.dorsalCity?.destinations||[]),...dest].filter(([id,name])=>(id+' '+name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(q)).map(([id,title])=>new Option(title,id)))
 }
 async function prepare(){
 load??=fetch(new URL('./atlas.html',import.meta.url)).then(r=>{if(!r.ok)throw Error('Atlas V7 no disponible');return r.text()}).then(survey).then(data=>{
 dest=[['barrio-5','Londres · centro — calles'],...V7Replay.places.map(([id,name])=>['cocina-'+id,name+' · '+id]),
 ...[...data.rail.stops.values()].map(s=>[s.id,'Metro · '+s.name]),
 ...data.extra.towns.map((t,i)=>['barrio-'+(data.city.districts.length+i),t.name+' · '+data.atlas.org[t.organ].name]),
 ...data.atlas.org.flatMap((o,j)=>o.rooms.map((r,i)=>['org-'+j+'-'+i,o.name+' · '+r.name])),
 ['V0891','Universidad · V0891'],['corazon','Arena del Latido'],...data.city.districts.map((s,i)=>['barrio-'+i,s]),...data.city.towns.map((s,i)=>['cueva-'+i,'Cueva · '+s.name]),...data.routes.filter(r=>!['Metro','Estación'].includes(r.kind)).map(r=>[r.id,r.kind+' · '+r.name]),...data.atlas.sites.map((s,i)=>['sitio-'+i,s.title]),...data.plots.filter(p=>p.id!=='V0891').map(p=>[p.id,p.id+' · '+p.use])];
 return session(data)
 });

 try{sim=await load}catch(e){load=null;throw e}
 }
 async function boot(id,preload=false){
 if(preload){try{await prepare()}catch(e){console.warn(e)}return}
 const rider=state.deck;if(!boarded(rider))return;
 label.textContent='Leyendo el atlas…';go.disabled=true;
 try{
 const ticket=++busy;
 if(id&&scene.dorsalCity?.destinations.some(t=>t[0]===id)){
   if(!townEnabled)setTown(true);
   scene.dorsalCity.travel(state,id);
   panel.hidden=true;sel.blur();filter.blur();last=null;return;
 }
 if(!sim)await prepare();
 if(ticket!==busy)return;
 sim.data.chart.connect(scene.v7Lake);
 if(!id)options();
 if(id&&state.deck===rider&&boarded(rider)){
 if(rider.v7?.hub)rider.v7.goto();
 if(rider.v7?.dorsal){
   rider.v7.leave();delete rider.v7;
 }
 if(!dest.some(t=>t[0]===id)&&id!=='lomo'&&id!=='plaza')id='V0891';
 pendingKitchen=id.startsWith('cocina-')?id.slice(7):'';
 if(rider.v7)rider.v7.goto(id);else if(id!=='lomo')sim.start(state,id);
 panel.hidden=true;sel.blur();filter.blur();
 }
 last=null;
 }catch(e){load=null;label.textContent=e.message;console.error(e)}finally{go.disabled=false}
 }
 toggle.onclick=()=>{panel.hidden=!panel.hidden;if(!panel.hidden&&!sel.options.length)boot()};
 filter.oninput=options;filter.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')boot(sel.value)};
 go.onclick=()=>boot(sel.value);back.onclick=()=>boot('lomo');out.onclick=()=>state.deck?.v7?.leave();
 fall.onclick=()=>{const v=state.deck?.v7;if(v?.room){v.fall();panel.hidden=true}};
 // One belt action. Turn toward an exit to choose a branch at a junction.
 const journey=document.createElement('button');
 journey.hidden=true;journey.type='button';journey.style.position='relative';root.append(journey);
 const goIcon=beltIcon('<path d="M6 27v-7q0-4 4-4h10q6 0 6-5V5m-5 5 5-5 4 6"/><circle cx="6" cy="26" r="3"/><circle cx="13" cy="6" r="2"/>');
 const stopIcon=beltIcon('<rect x="8" y="8" width="16" height="16" rx="3"/>');
 let selected,lastFrame=0,owner,explicit;
 function cycle(){
   const v=state.deck?.v7;
   if(!v||v.ride||v!==owner||journey.hidden||!selected)return false;
   const list=v.options().filter(e=>e.edge.type==='Metro'||e.edge.type==='Ascensor');
   if(!list.includes(selected)||list.length<2)return false;
   explicit=list[(list.indexOf(selected)+1)%list.length];lastFrame=0;travelPanel(v);return true;
 }
 let swipe,switched=false;
 journey.addEventListener('pointerdown',e=>{
   switched=false;
   if(selected?.edge.type==='Metro'&&e.pointerType==='touch'){
     swipe={id:e.pointerId,x:e.clientX,y:e.clientY};journey.setPointerCapture(e.pointerId);
   }
 });
 journey.addEventListener('pointermove',e=>{
   if(swipe?.id===e.pointerId&&!switched&&Math.hypot(e.clientX-swipe.x,e.clientY-swipe.y)>16)switched=cycle();
 });
 journey.onlostpointercapture=()=>{swipe=null};
 journey.addEventListener('contextmenu',e=>{if(cycle())e.preventDefault()});
 window.addEventListener('keydown',e=>{
   if(e.code==='KeyR'&&!e.repeat&&!/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)&&cycle()){e.preventDefault();e.stopImmediatePropagation()}
 },true);
 journey.onclick=e=>{
   if(e.detail&&switched){switched=false;return}
   const v=state.deck?.v7;
   if(!v||v!==owner||journey.hidden)return;
   if(v.ride)v.cancelTravel();
   else if(selected){delete state.routePin;explicit=null;v.depart(selected)}
   lastFrame=0;
 };
 function travelPanel(v){
  if(!v||state.deck.mount?.riding||state.deck.vehicle||car||v.dorsal||v.room||v.ride?.stationLift||v.ride?.vehicle||stationTick.active()||!panel.hidden||!kitchen.panel.hidden){journey.hidden=true;owner=null;return}
  const now=performance.now(),active=!!v.ride;
  if(owner!==v||now>=lastFrame||active){
    if(explicit&&(v!==owner||!v.options().includes(explicit)))explicit=null;
    selected=active?null:explicit||v.suggest(state.heading);lastFrame=active?0:now+100;owner=v;
  }
  journey.hidden=!active&&!selected;
  if(journey.hidden)return;
  if(selected?.edge.type==='Metro')v.trainChoice=selected;
  const train=selected?.edge.type==='Metro';
  const title=train?'Montar · '+selected.to.name+' · F · R para cambiar':active?'Detener recorrido':'Recorrer · '+(selected.to.name||selected.edge.route?.name||selected.edge.type);
  if(journey.title!==title){
    journey.innerHTML=train?beltIcon('<rect x="6" y="3" width="20" height="21" rx="5"/><path d="M6 14h20M16 3v11M11 24l-5 5m15-5 5 5M11 19h1m8 0h1"/>'):active?stopIcon:goIcon;
    if(train){
      const label=document.createElement('span');label.style.cssText='position:absolute;left:50px;font:600 14px system-ui;white-space:nowrap;text-shadow:0 1px 4px black';
      label.textContent='M'+(selected.edge.line+1)+' · '+selected.to.name;
      journey.append(label);
    }
    journey.title=journey.ariaLabel=title;
    journey.setAttribute('aria-pressed',String(active));
  }
 }
 window.addEventListener('keydown',e=>{
   if(e.code!=='KeyF'||journey.hidden||root.hidden||e.repeat||!owner||owner!==state.deck?.v7||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
   if(selected?.edge.type!=='Metro'&&owner.route?.kind!=='Estación'&&selected?.edge.type!=='Ascensor')return;
   e.stopImmediatePropagation();e.preventDefault();journey.click();
 },true);
 const connections=document.createElement('div');panel.insertBefore(connections,back);
 function link(text,fn){
 const b=document.createElement('button');b.textContent=text;b.onclick=()=>{fn();panel.hidden=true};connections.append(b)
 }
 function pointer(e){
 if(e.pointerType==='touch'&&e.type==='pointermove'&&state.tool?.pointer!==e.pointerId)return;
 const b=scene.canvas.getBoundingClientRect();mouse=new C.Cartesian2(e.clientX-b.left,e.clientY-b.top)
 }
 scene.canvas.addEventListener('pointermove',pointer);scene.canvas.addEventListener('pointerdown',pointer);
 function resume(){const v=state.deck?.crown;if(v)v.vista=null}
 for(const event of ['pointerdown','wheel','keydown'])window.addEventListener(event,resume,{capture:true,passive:true});
 scene.primitives.add({update(frame){
 const q=state.deck;
 if(q?.v7?.hub||!frame.passes.render||!boarded(q)||!(q.v7||q.subcity||q.crown&&!q.inside&&townEnabled&&q.crown.near.length)||!q.frame||state.free||state.map)return;
 drawer??=roomView(C,scene);drawer.render(q.subcity&&!q.v7?{...q,v7:q.subcity}:q,frame.commandList,state,Math.min(.1,scene.v7dt||.016))
 },isDestroyed:()=>false,destroy(){drawer?.destroy()}});
 const stationTick=concourse(C,scene,state,boot);
 const defaultRatio=scene.farToNearRatio;
 function tick(dt){
 scene.v7dt=dt;
 // Keep the neighbourhood in a single depth pass. The moving globe
 // still uses its original depth partitions when leaving the district.
 scene.farToNearRatio=state.deck?.v7&&!state.deck.v7.dorsal?12000:defaultRatio;
 if(stationTick(dt,state.started)){
   riding.show(false);root.hidden=panel.hidden=true;root.style.display='none';journey.hidden=true;
   markers.update(null,false,false);kitchen.tick(null,state,false);
   scene.v7Hidden=true;scene.globe.show=false;
   return;
 }
 scene.dorsalCity?.tick(state,dt);
 const tool=state.tool;
 if(mouse&&['bow','sword','shield'].includes(tool?.id)&&!tool.tracking&&(scene.sectionEarth||state.deck?.v7?.cut)){
 const ray=scene.camera.getPickRay(mouse),q=state.deck;
 const ref=q||{x:0,z:0,frame:C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(state.lon,state.lat,state.walkZ+state.body.lift+.025))};
 const hit=streetTap(C,ref,ray,state.body.lift);
 if(hit&&Math.hypot(ref.x-hit.x,ref.z-hit.z)>.25){
 const heading=Math.atan2(hit.x-ref.x,ref.z-hit.z);
 state.travel=state.bearing=tool.aimBearing=heading;
 if(q)q.travel=heading;
 }
 }
 const hide=!state.free&&!state.map&&!!(state.deck?.inside||state.deck?.v7&&!state.deck.v7.dorsal||state.deck?.v7?.room);
 if(hide!==scene.v7Hidden){scene.v7Hidden=hide;scene.globe.show=!hide}
 const q=state.deck,v=q?.v7;
 root.hidden=!boarded(q)||!state.started||state.dead||!!state.map||!!state.free;
 root.style.display=root.hidden?'none':'flex';
 const host=active(),roomKit=host?.room&&host.kits?.find(e=>e.rec===host.room&&e.level===host.level)?.kit;
 if(roomKit)roomKit.market=market;
 const station=roomKit?.kitchen;
 const mount=q?.mount;
 mountButton.hidden=!mount||!!v?.room||(!mount.riding&&Math.hypot(q.x-mount.x,q.z-mount.z,q.y-mount.y)>14);
 if(!mountButton.hidden)mountButton.title=mountButton.ariaLabel=mount.riding?'Desmontar':mount.a.rabbit?'Montar conejo':'Montar polilla';
 car=null;
 if(q?.vehicle?.curve){
   if(!v?.shuttles?.includes(q.vehicle)||v.room||v.ride||v.route||state.dead)delete q.vehicle;
   else stepCar(q,state,q.vehicle,dt);
 }else if(q?.vehicle&&(v||!scene.roadCars?.includes(q.vehicle)||q.vehicle.state!=='road'||state.dead))getOff(q);
 if(!v&&!q?.inside&&boarded(q)&&!mount?.riding&&!q.vehicle&&mountButton.hidden&&!host?.room){
   let best=Infinity;
   for(const c of scene.roadCars||[]){
     if(c.state!=='road'||Math.abs(c.y-q.y)>3.4)continue;
     const x=q.x-c.x,z=q.z-c.z;
     const d=Math.hypot(Math.max(0,Math.abs(x*c.fx+z*c.fz)-c.spec.l/2),Math.max(0,Math.abs(x*c.fz-z*c.fx)-c.spec.w/2));
     if(d<5&&d<best){best=d;car=c}
   }
 }
 if(v&&!v.ride&&!v.route&&!v.room&&!q.mount?.riding)car=nearCar(q);
 if(q?.vehicle||car){
   mountButton.hidden=false;
   mountButton.ariaLabel=mountButton.title=q.vehicle?'Desmontar · F':'Montar · '+car.spec.name+' · F';
 }
 showRide(q,!root.hidden&&panel.hidden);
 if(!riding.bar.hidden)mountButton.hidden=true;
 const canCook=station&&[station.board,station.hob,station.oven,station.sink].some(o=>o&&Math.hypot(q.x-host.room.m.originXYZ[0]-o.x,q.z-host.room.m.originXYZ[2]-o.z)<7);
 markers.update(host,!root.hidden&&panel.hidden,canCook);
 kitchen.tick(canCook?roomKit:null,state,state.started&&!state.dead&&!state.free&&!state.map&&panel.hidden);
 if(root.hidden){panel.hidden=true;return}
 if(canCook&&pendingKitchen===v.room.p.id&&panel.hidden){pendingKitchen='';kitchen.show()}
 if(q.requestAtlas){const id=q.requestAtlas;delete q.requestAtlas;attempted=true;boot(typeof id==='string'?id:'barrio-5')}
 if(!attempted&&!query.has('atlas7')&&!query.has('zona')&&!query.has('maniobra')&&
   (q.london||query.get('leviatham')==='ciudad')&&scene.dorsalCity&&townEnabled){
   attempted=true;boot('D5')
 }
 if(query.has('atlas7')&&!attempted){attempted=true;boot(query.get('atlas7')||'barrio-5')}
 // The upper lake has its own bed. Only the station changes worlds.
 travelPanel(v);

 const inside=v?.room,status=inside?inside.p.id+' · '+inside.m.floors[v.level].name:v?.cave?'Cueva':v?.route?.name||'Leviathan · V7';
 const key=status+' / '+v?.place+'/'+!!v?.ride+'/'+v?.level;
 const title=q.crown?.vista&&!v?'Vista del lomo · Toca para caminar':status;
 if(last!==key+title&&sim){
 last=key+title;toggle.textContent=title;label.textContent=inside?inside.p.use:'Viajar por el atlas';
 connections.replaceChildren();
 if(v&&!v.room&&!v.ride&&!v.dorsal){
  if(v.cave){
   const i=Number(v.place.slice(6));link('Volver a '+sim.data.city.towns[i].name,()=>v.passage(i,true));
  }else if(v.route){
   if(v.route.kind==='Estación'){
    for(const e of v.options())link(e.edge.type+' · '+e.to.name,()=>v.depart(e))
   }else{
    link('Recorrer al inicio',()=>v.station(false));
    link('Recorrer al final',()=>v.station(true))
   }
  }else{
   const here=sim.data.transit.stops.filter(t=>sim.data.rail.stops.has(t.s.id)).reduce((best,t)=>{
    const [x,y,z]=t.top.p,d=Math.hypot(q.x-x,q.z-z,2*(q.y-y));
    return d<best.d?{s:t.s,d}:best
   },{d:Infinity});
   if(here.d<350&&here.s){
    const s=here.s;
    link('Acceso al metro · '+s.name,()=>v.approach(s.id));
    const i=sim.data.city.towns.findIndex(t=>t.district===s.id);
    if(i>=0)link('Entrar en la cueva · '+sim.data.city.towns[i].name,()=>v.passage(i))
   }
  }
 }
 for(let b of [fall,out])b.hidden=!inside;

 back.hidden=!v||v.dorsal;
 }
 choice%=Math.max(1,host?.actions?.length||0);
 if(!v||v.dorsal)return;
 v.step(dt,v.input);v.input=null;
 }
 tick.pick=markers.pick;
 tick.prepare=prepare;
 return tick;
}
