import {stock,trade} from '../../items/world.js';
import {chest} from '../../mage/wading.js';
import './gabinete/tracks.js';
import './gabinete/replays.js';
import {townEnabled,setTown} from '../townSwitch.js';
import {boarded,session} from './runtime.js';
import {survey} from './survey.js';
import {roomView} from './view.js';
import {streetTap} from '../footing.js';
export function atlasControls(C,scene,state,query){
 const root=document.createElement('div');
 root.id='v7Control';root.hidden=true;
 root.style.cssText='position:fixed;z-index:90;left:12px;bottom:min(23vh,150px);display:flex;flex-direction:column-reverse;align-items:start;color:#f9edce;font:14px system-ui;max-width:90vw;pointer-events:auto';
 root.innerHTML='<style>#v7Control :is(button,select,input,a){display:inline-block;box-sizing:border-box;position:static;background:#0d252bdc;color:inherit;font:inherit;border:1px solid #ebc47e66;border-radius:9px;margin:2px;padding:9px;text-decoration:none;max-width:240px}#v7Control [hidden]{display:none!important}#v7Control section{border-radius:12px;padding:7px;background:#081a20ee;max-width:270px;max-height:59vh;overflow:auto}</style><button id="v7toggle">Leviathan · V7</button><section hidden><div></div><input placeholder="Código o destino"><select aria-label="Destino"></select><br><button>Ir</button><button>Volver al lomo</button><br><button>Planta inferior</button><button>Subir</button><button>Salir del edificio</button><br><button>Probar derrumbe</button><br><a href="./leviatham/v7/atlas.html" target="_blank" rel="noopener">Consultar atlas V7</a><br><a href="./leviatham/v7/gabinete/Abrir.html" target="_blank" rel="noopener">Gabinete de arquitectura V7</a></section>';
 document.body.append(root);
 const [toggle,go,back,down,up,out,fall]=root.querySelectorAll('button'),panel=root.querySelector('section'),label=root.querySelector('div'),sel=root.querySelector('select'),filter=root.querySelector('input');
 let load,sim,dest=[],drawer,mouse,attempted,opening=false,last;
 const kitchen=V7Kitchen.interfaceFor();
 const market={stock,pay:()=>trade(true)};
 const mountButton=document.createElement('button');
 mountButton.hidden=true;root.append(mountButton);
 mountButton.onclick=()=>{
   const m=state.deck?.mount;
   if(m&&!mountButton.hidden){m.riding=!m.riding;delete state.routePin}
 };
 const buy=document.createElement('button');
 buy.hidden=true;root.append(buy);
 buy.onclick=()=>{if(!buy.hidden&&trade())balance()};
 function balance(){
   const bag=stock();
   buy.disabled=!bag.coin;
   buy.textContent='Ingredientes · 1 corona  ('+(bag.coin||0)+' disponibles · '+(bag.provisions||0)+' lotes)';
 }
 const hands=document.createElement('div');
 hands.innerHTML='<button type="button"></button><button type="button">›</button><button type="button">Lanzar</button>';
 root.append(hands);
 const [use,more,toss]=hands.children;
 const eat=document.createElement('button');
 hands.append(eat);
 eat.onclick=()=>active()?.carry?.kit.consume(state);
 let choice=0,pendingKitchen='',busy=0;
 const shortcuts=document.createElement('div');panel.insertBefore(shortcuts,filter);
 const shortcut=(name,fn)=>{const b=document.createElement('button');b.textContent=name;b.onclick=fn;shortcuts.append(b)};
 shortcut('Londres · centro',()=>boot('barrio-5'));
 shortcut('Puerto Abisal',()=>boot('barrio-37'));
 shortcut('Cuevas · Candil',()=>boot('barrio-17'));
 for(const [id,name] of V7Replay.places)shortcut(name,()=>boot('cocina-'+id));
 shortcut('▶ Efectos de comidas',()=>V7Replay.open(0));
 const mapButton=document.createElement('button');
 mapButton.textContent='Mapa interior · Londres';
 mapButton.onclick=()=>boot('barrio-5');root.append(mapButton);
 const active=()=>state.deck?.v7||state.deck?.crown;
 use.onclick=()=>active()?.operate(choice);
 toss.onclick=()=>active()?.operate(0,true);
 more.onclick=()=>{choice=(choice+1)%Math.max(1,active()?.actions?.length||0)};
 window.addEventListener('keydown',e=>{
  if(root.hidden||hands.hidden||!panel.hidden||e.repeat||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  if(!['KeyF','KeyG','KeyR'].includes(e.code))return;
  e.stopImmediatePropagation();e.preventDefault();
  if(e.code==='KeyF')use.click();else if(e.code==='KeyR')more.click();else if(!toss.hidden)toss.click();
 },true);
 function options(){
 const q=filter.value.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 sel.replaceChildren(...[...(scene.dorsalCity?.destinations||[]),...dest].filter(([id,name])=>(id+' '+name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(q)).map(([id,title])=>new Option(title,id)))
 }
 async function prepare(){
 load??=fetch(new URL('./atlas.html',import.meta.url)).then(r=>{if(!r.ok)throw Error('Atlas V7 no disponible');return r.text()}).then(survey).then(data=>{
 dest=[['barrio-5','Londres · centro — calles'],...V7Replay.places.map(([id,name])=>['cocina-'+id,name+' · '+id]),
 ...data.infra.stations.map(s=>['acceso-'+s.id,'Metro · acceso de '+s.name]),
 ...data.extra.towns.map((t,i)=>['barrio-'+(data.city.districts.length+i),t.name+' · '+data.atlas.org[t.organ].name]),
 ...data.atlas.org.flatMap((o,j)=>o.rooms.map((r,i)=>['org-'+j+'-'+i,o.name+' · '+r.name])),
 ['V0891','Universidad · V0891'],['corazon','Arena del Latido'],...data.city.districts.map((s,i)=>['barrio-'+i,s]),...data.city.towns.map((s,i)=>['cueva-'+i,'Cueva · '+s.name]),...data.routes.map(r=>[r.id,r.kind+' · '+r.name]),...data.atlas.sites.map((s,i)=>['sitio-'+i,s.title]),...data.plots.filter(p=>p.id!=='V0891').map(p=>[p.id,p.id+' · '+p.use])];
 return session(data)
 });

 try{sim=await load}catch(e){load=null;throw e}
 }
 async function boot(id){
 const rider=state.deck;if(!boarded(rider))return;
 label.textContent='Leyendo el atlas…';go.disabled=true;
 try{
 const ticket=++busy;
 if(!sim)await prepare();
 if(ticket!==busy)return;
 sim.data.chart.connect(scene.v7Lake);
 if(!id)options();
 if(id&&state.deck===rider&&boarded(rider)){
 if(scene.dorsalCity?.destinations.some(t=>t[0]===id)){
   if(!townEnabled)setTown(true);
   scene.dorsalCity.travel(state,id);
   panel.hidden=true;sel.blur();filter.blur();last=null;return;
 }
 if(rider.v7?.dorsal){
   rider.v7.leave();delete rider.v7;
 }
 if(!dest.some(t=>t[0]===id)&&id!=='lomo')id='V0891';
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
 const floor=i=>{let v=state.deck?.v7;if(v?.room)v.lift(v.level+i)};
 down.onclick=()=>floor(-1);up.onclick=()=>floor(1);
 fall.onclick=()=>{const v=state.deck?.v7;if(v?.room){v.fall();panel.hidden=true}};
 const journey=document.createElement('section');
 journey.hidden=true;root.append(journey);
 const routes=document.createElement('select'),ride=document.createElement('button'),speed=document.createElement('button'),progress=document.createElement('div');
 routes.setAttribute('aria-label','Conexión próxima');
 journey.append(progress,routes,ride,speed);
 let offers=[],lastOffers='',lastFrame=0;
 ride.onclick=()=>{
  const v=state.deck?.v7;if(!v)return;
  if(v.ride)v.ride.paused=!v.ride.paused;
  else if(offers[routes.selectedIndex])v.depart(offers[routes.selectedIndex]);
 };
 speed.onclick=()=>{const t=state.deck?.v7?.ride;if(t)t.speed=t.speed>=4?1:t.speed*2};
 function travelPanel(v){
  journey.hidden=true;
  if(!v||v.dorsal||v.room||!panel.hidden)return;
  if(v.ride){
   const t=v.ride;
   journey.hidden=false;routes.hidden=true;speed.hidden=false;
   progress.textContent=t.to.name||t.edge.route?.name||t.edge.type;
   progress.textContent+=' · '+Math.ceil(t.length-t.s)+' m';
   speed.textContent=t.speed+'×';ride.textContent=t.paused?'Continuar':'Pausa';
   lastOffers='';return;
  }
  if(performance.now()>lastFrame||!lastOffers){
   offers=v.options();lastFrame=performance.now()+140;
   const key=offers.map(e=>e.edge.id+(e.reverse?'-':'+')).join('/');
   if(key!==lastOffers){
    routes.replaceChildren(...offers.map((e,i)=>new Option((e.edge.type==='Metro'?e.edge.route.name.split(' · ')[0]:e.edge.type)+' · '+(e.to.name||e.edge.id),i)));
    lastOffers=key
   }
  }
  if(!offers.length)return;
  journey.hidden=false;routes.hidden=false;speed.hidden=true;
  progress.textContent='Conexiones · '+offers.length;
  ride.textContent='Recorrer';
 }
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
 if(!frame.passes.render||!boarded(q)||!(q.v7||q.crown&&!q.inside&&townEnabled&&q.crown.near.length)||!q.frame||state.free||state.map)return;
 drawer??=roomView(C,scene);drawer.render(q,frame.commandList,state,Math.min(.1,scene.v7dt||.016))
 },isDestroyed:()=>false,destroy(){drawer?.destroy()}});
 function tick(dt){
 scene.v7dt=dt;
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
 const hide=!!state.deck?.v7?.room;
 if(hide!==scene.v7Hidden){scene.v7Hidden=hide;scene.globe.show=!hide}
 const q=state.deck,v=q?.v7;
 root.hidden=!boarded(q)||!state.started||state.dead||!!state.map||!!state.free;
 root.style.display=root.hidden?'none':'flex';
 const roomKit=v?.room&&v.kits?.find(e=>e.rec===v.room&&e.level===v.level)?.kit;
 if(roomKit)roomKit.market=market;
 const station=roomKit?.kitchen;
 const mount=q?.mount;
 mountButton.hidden=!mount||!!v?.room||(!mount.riding&&Math.hypot(q.x-mount.x,q.z-mount.z,q.y-mount.y)>14);
 if(!mountButton.hidden)mountButton.textContent=mount.riding?'Desmontar':mount.a.rabbit?'Montar conejo':'Montar polilla';
 const shop=v?.room?.p;
 buy.hidden=!shop||!panel.hidden||!(shop.group===1||/tienda|mercado|panader|pescader|fruter|comercio|almacén/i.test(shop.use));
 if(!buy.hidden&&(!buy.textContent||performance.now()>(buy.next||0))){balance();buy.next=performance.now()+400}
 const canCook=station&&[station.board,station.hob,station.oven,station.sink].some(o=>o&&Math.hypot(q.x-v.room.m.originXYZ[0]-o.x,q.z-v.room.m.originXYZ[2]-o.z)<7);
 mapButton.hidden=!q?.inside||!!v||!panel.hidden;
 kitchen.tick(canCook?roomKit:null,state,state.started&&!state.dead&&!state.free&&!state.map&&panel.hidden);
 if(root.hidden){panel.hidden=true;return}
 if(canCook&&pendingKitchen===v.room.p.id&&panel.hidden){pendingKitchen='';kitchen.show()}
 if(q.requestAtlas){const id=q.requestAtlas;delete q.requestAtlas;attempted=true;boot(typeof id==='string'?id:'barrio-5')}
 if(!attempted&&!query.has('atlas7')&&!query.has('zona')&&!query.has('maniobra')&&
   (q.london||query.get('leviatham')==='ciudad')&&scene.dorsalCity&&townEnabled){
   attempted=true;boot('D5')
 }
 if(query.has('atlas7')&&!attempted){attempted=true;boot(query.get('atlas7')||'barrio-5')}
 if(q.inside&&!v){
   if(!load&&!opening){
     opening=true;prepare().catch(e=>{label.textContent=e.message;console.error(e)});
   }
   if(q.reentry&&q.sink>.25)delete q.reentry;
   if(sim&&q.y< -270&&!q.reentry){
     sim.data.chart.connect(scene.v7Lake);
     if(sim.start(state,'dive')){
       if(state.routePin?.id==='harbour')delete state.routePin;
       return;
     }
   }
 }else {opening=false;delete q.reentry}
 if(v?.natural&&!v.room&&!v.ride&&!v.cave&&v.input?.rise){
   const chart=scene.dorsalCity?.sim?.data.chart;
   const roof=chart?.interior(q.x,q.z),level=chart?.groundAt(q.x,q.z).level;
   if(roof&&roof.height<=q.y&&roof.ceiling>q.y+3&&level>q.y+chest){
     q.y+=state.body.lift;state.body.lift=state.body.vy=0;
     delete q.v7;Object.assign(q,{inside:true,lake:level,dive:level-chest-q.y,sink:0,reentry:true});
     state.body.holdDepth=true;return;
   }
 }
 travelPanel(v);
 if(v?.ride)hands.hidden=true;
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
   const here=sim.data.transit.stops.reduce((best,t)=>{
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
 for(let b of [up,down,fall,out])b.hidden=!inside;
 up.disabled=!!v?.ride||!inside||v.level>=inside.m.floors.length-1;down.disabled=!!v?.ride||!inside||!v.level;
 back.hidden=!v||v.dorsal;
 }
 const host=active(),actions=host?.actions||[],held=host?.carry;
 hands.hidden=!!v?.ride||!panel.hidden||!actions.length&&!held;
 if(!hands.hidden){
  choice%=Math.max(1,actions.length);
  const o=actions[choice]?.o;
  const label=held?'Soltar '+held.o.name:(o.type==='item'?'Tomar ':o.type==='switch'?'Alternar ':['stove','oven','fan'].includes(o.type)?o.state.on?'Apagar ':'Encender ':o.state.on?'Cerrar ':'Abrir ')+o.name;
  const snack=held?.kit.snack();
  eat.hidden=!snack;
  if(snack)eat.textContent=snack[0];
  use.textContent='F · '+label;more.hidden=!!held||actions.length<2;more.textContent='R · '+(choice+1)+'/'+actions.length;
  toss.hidden=!held;
 }
 if(!v||v.dorsal)return;
 v.step(dt,v.input);v.input=null;
 }
 tick.prepare=prepare;
 return tick;
}
