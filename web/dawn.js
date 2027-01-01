import {gameStore,worlds,current,chooseWorld} from './saves.js';
import {beltIcon} from './mage/toolbelt.js';
import {labels,describe} from './items/models.js';
import {inventoryDrag} from './items/drag.js';
import {portrait} from './items/icons.js';
import {installChart} from './chart.js';
import {courseVector,streetFrame} from './leviatham/footing.js';

const $=id=>document.getElementById(id);
const paths={
 newGame:'M12 2v20M2 12h20',
 seaSound:'M3 9H7L12 4V20L7 15H3ZM16 8Q20 12 16 16M19 5Q26 12 19 19',
 impacts:'M2 8H6L8 5H16L18 8H22V20H2ZM16 13a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
 meadow:'M12 21Q12 6 3 4Q7 9 6 21ZM13 21Q15 3 22 3Q17 11 18 21Z',
 grid:'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
 blur:'M3 12Q12-2 21 12Q12 26 3 12ZM15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
 mini:'M12 2 20 21 12 17 4 21Z',
 play:'M6 3 21 12 6 21Z',bag:'M2 7 12 2 22 7 22 18 12 23 2 18ZM2 7 12 12 22 7M12 12V23',
 map:'M2 5 9 2 15 5 22 2V19L15 22 9 19 2 22ZM9 2V19M15 5V22',
 gear:'M9 2H15L16 5 19 6 21 9 20 12 21 15 19 18 16 19 15 22H9L8 19 5 18 3 15 4 12 3 9 5 6 8 5ZM16 12A4 4 0 1 0 8 12A4 4 0 1 0 16 12',
 exit:'M13 4H3V20H13M9 12H22M17 7 22 12 17 17',
 world:'M1 20 9 5 14 14 17 10 23 20ZM6 11 9 13 12 11',
 sign:'M12 2V22M2 5H19L22 8 19 11H2ZM22 14H5L2 17 5 20H22Z',
 book:'M2 4Q8 2 12 6Q16 2 22 4V20Q16 18 12 22Q8 18 2 20ZM12 6V22',
 tail:'M12 21Q12 14 6 13Q1 12 1 4Q8 4 12 9Q16 4 23 4Q23 12 18 13Q12 14 12 21Z',
 back:'M21 12H3L11 4M3 12 11 20',tools:'M8 4 1 12 8 20M16 4 23 12 16 20M14 2 10 22',
 pause:'M8 5V19M16 5V19',heart:'M12 21 3 12C-2 4 7 0 12 6C17 0 26 4 21 12Z'
};
function icon(key){
 return beltIcon('<path transform="scale(1.33333)" d="'+paths[key]+'"/>');
}
function heading(title){return '<div class="d-title">'+title+'</div>'}
function button(action,label,symbol){
 return '<button type="button" data-do="'+action+'">'+icon(symbol)+'<span>'+label+'</span>'+'</button>';
}
function devTabs(){
 const journal=$('journal'),groups=['world','places','places','world','book','book','world','world','places','tail'];
 const pages={};
 const row=document.createElement('div');row.className='d-dev';
 const nav=document.createElement('nav');nav.setAttribute('aria-label','Categorías DEV');row.append(nav);
 const body=document.createElement('div');body.className='d-sections';row.append(body);
 for(const [key,label,symbol] of [['world','Mundo','world'],['places','Destinos','sign'],['book','Bestiarios','book'],['tail','Leviatanes','tail']]){
   nav.insertAdjacentHTML('beforeend',button(key,label,symbol));
   const page=pages[key]=document.createElement('section');body.append(page);
 }
 let current,index=0;
 for(const node of [...journal.children]){
   if(node.tagName==='H3')current=pages[groups[index++]]||pages.world;
   if(node.id==='wildlife')current=pages.book;
   if(current&&node.id!=='credits')current.append(node);
 }
 function choose(name){
   for(const [key,page] of Object.entries(pages))page.hidden=name!==key;
   for(const el of nav.children)el.setAttribute('aria-pressed',String(name===el.dataset.do));
   body.scrollTop=0;
 }
 for(const el of nav.children)el.onclick=()=>choose(el.dataset.do);
 choose('world');
 const title=document.createElement('div');title.className='d-devTitle';
 const resume=$('resume');
 resume.innerHTML=icon('back')+'Esc';resume.setAttribute('aria-label','Volver al juego');
 title.innerHTML=heading('DEV');title.append(resume);
 journal.prepend(title,row);
}

const store=key=>key==='materials.v1'?gameStore():localStorage;
function read(key){
 try{return JSON.parse(store(key).getItem('hd.'+key)||'{}')||{}}catch{return {}}
}
function write(key,value){
 try{store(key).setItem('hd.'+key,JSON.stringify(value))}catch{}
}
export function installDawn(env){
 const {state,menu,query,boss,C,giants,pet}=env;
 const panel=$('gameMenu'),journal=$('journal');
 if($('dawn'))return;
 devTabs();
 const ui=document.createElement('div');ui.id='dawn';
 const pages={
   start:'<h1>Hopping<br>Dungeon</h1><nav>'+button('play','Continuar','play')+button('settings','Ajustes','gear')+button('fresh','Nueva partida','newGame')+'</nav><div id="savedWorlds"></div>',
   pause:'<div id="d-life"></div><nav aria-label="Pausa">'+button('play','Continuar','play')+button('bag','Inventario','bag')+button('map','Mapa','map')+button('settings','Ajustes','gear')+button('credits','Créditos','book')+button('dev','DEV','tools')+button('start','Salir','exit')+'</nav>',
   bag:heading('Inventario')+'<div class="d-materials"><div class="d-tip">Arrastra fuera para soltar la pila · Con el derecho pulsado, clic izquierdo para soltar uno</div><div class="d-strip"><div id="d-cards"></div></div><div id="d-count" aria-live="polite"></div></div>',
   settings:heading('Ajustes')+'<div class="d-prefs"></div>',
   credits:heading('Créditos')+'<p>Hopping Dungeon · Tierra 3D</p><p>Cesium · Mapzen / AWS · NOAA ETOPO · NASA Blue Marble · Natural Earth · IGN LiDAR HD · Copernicus DEM</p><p>Vegetación de Beyond the Last Dawn y Dylearn. Agua de AnyWater y Ultra Water.</p><a href="./sonidos.html" target="_blank" rel="noopener">Sonidos y licencias ↗</a>'
 };
 ui.innerHTML=Object.entries(pages).map(([k,html])=>'<section hidden id="d-'+k+'">'+html+(['pause','start'].includes(k)?'':button('back','Volver','back'))+'</section>').join('');
 panel.append(ui);
 let route='',stack=[],selected=0;
 const trigger=$('menuButton');trigger.setAttribute('aria-label','Menú del Errante (Esc)');
 trigger.onclick=()=>open('pause');
 function switchWorld(id){
   if(!chooseWorld(id)){$('savedWorlds').textContent='No se pudo guardar la partida';return}
   const url=new URL(location.href);
   for(const k of [...url.searchParams.keys()])if(!['v','offline','lang'].includes(k))url.searchParams.delete(k);
   url.hash='entrar';history.replaceState(null,'',url.href);location.reload();
 }
 const count=worlds().count;
 if(count>1){
   const select=document.createElement('select');select.ariaLabel='Partida guardada';
   for(let i=0;i<count;i++)select.add(new Option('Partida '+(i+1),i,false,i===current));
   select.onchange=()=>switchWorld(+select.value);
   $('savedWorlds').append(select);
 }
 const pause=ui.querySelector('#d-pause nav');
 let wheelAt=-Infinity;
 pause.onwheel=e=>{
   e.preventDefault();
   if(!e.deltaY||e.timeStamp-wheelAt<105)return;
   const buttons=[...pause.children],i=buttons.indexOf(document.activeElement);
   buttons[(Math.max(0,i)+Math.sign(e.deltaY)+buttons.length)%buttons.length].focus();
   wheelAt=e.timeStamp;
 };
 const cards=[],portraits=new Map();
 function inventory(){
   const stock=read('materials.v1');
   const items=Object.keys(stock).filter(id=>/^[a-zA-Z]+(:\d{1,4})?$/.test(id)&&
     Object.hasOwn(labels,id.split(':')[0])&&stock[id]>0);
   const keys=[...items,...Object.keys(labels).filter(k=>k!=='crystal'&&!items.some(id=>id.split(':')[0]===k))];
   if(cards.length!==keys.length||keys.some((id,i)=>id!==cards[i].dataset.material)){
     const list=$('d-cards'),active=cards[selected]?.dataset.material;
     cards.length=0;list.replaceChildren();
     keys.forEach((id,i)=>{
       const c=document.createElement('button'),title=document.createElement('strong');
       c.dataset.material=id;c.type='button';title.textContent=describe(id).name;
       if(!portraits.has(id)){
         const canvas=document.createElement('canvas');portrait(canvas,id);portraits.set(id,canvas);
       }
       c.append(portraits.get(id),title,document.createElement('output'));
       c.onclick=()=>pick(i);cards.push(c);list.append(c);
     });
     selected=Math.max(0,keys.indexOf(active));
   }
   for(const [i,card] of cards.entries()){
     const n=stock[card.dataset.material];
     card.querySelector('output').textContent='×'+(Number.isSafeInteger(n)&&n>0?n:0);
     card.setAttribute('aria-pressed',String(i===selected));
   }
   $('d-count').textContent=describe(cards[selected].dataset.material).name+'  ·  '+cards[selected].querySelector('output').textContent;
 }
 const stopDrag=inventoryDrag($('d-cards'),panel,env.loot,inventory);
 function pick(n){
   selected=(n+cards.length)%cards.length;inventory();
   const list=$('d-cards'),c=cards[selected];
   list.scrollTo({top:c.offsetTop+(c.offsetHeight-list.clientHeight)/2,behavior:'smooth'});
 }

 let lastWheel=-Infinity;
 $('d-bag').onwheel=e=>{
   e.preventDefault();e.stopPropagation();
   if(!e.deltaY||e.timeStamp-lastWheel<90)return;
   pick(selected+Math.sign(e.deltaY));lastWheel=e.timeStamp;
 };
 window.addEventListener('hd:materials',e=>{
   const stock=read('materials.v1');
   for(const key of Object.keys(e.detail||{})){
     if(!Object.hasOwn(labels,key.split(':')[0]))continue;
     const n=e.detail?.[key];if(Number.isSafeInteger(n)&&n>=0)stock[key]=n;
   }
   write('materials.v1',stock);inventory();
 });
 const prefs=read('dawn.v1');
 for(const [key,label] of [['seaSound','Sonido'],['impacts','Impactos y cámara'],['meadow','Pasto'],['grid','Tamaño del píxel'],['blur','Desenfoque'],['mini','Minimapa']]){
   const src=$(key),b=document.createElement('button');b.innerHTML=icon(key)+label;
   const value=document.createElement('span');b.append(value);ui.querySelector('.d-prefs').append(b);
   const get=()=>!src?prefs[key]!==false:key==='grid'?src.textContent:'checked' in src?src.checked:src.getAttribute('aria-pressed')==='true';
   function sync(){
     const v=get();value.textContent=typeof v==='string'?v:'';
     if(typeof v==='boolean')b.setAttribute('aria-pressed',String(v));
     if(!src)document.body.classList.toggle('d-no-'+key,!v);
   }
   function save(){prefs[key]=get();write('dawn.v1',prefs);sync()}
   if(src){
     if(key==='grid'){
       if(!query.has('block')&&/^[1-4]×$/.test(prefs[key]))for(let i=0;i<4&&get()!==prefs[key];i++)src.click();
     }else if(typeof prefs[key]==='boolean'&&prefs[key]!==get())src.click();
     src.addEventListener('checked' in src?'change':'click',save);
   }
   b.onclick=()=>{if(src)src.click();else{prefs[key]=!get();save()}};
   sync();
 }
 function markers(){
   const marks=[],known=giants.pets.known;
   const add=(kind,p,name)=>{if(p&&!p.dead&&Number.isFinite(p.lon+p.lat))marks.push({kind,id:p.id??kind,lon:p.lon,lat:p.lat,name})};
   if(!boss.dead){
     add('whale',boss.pose,'Leviatán');
     const spawn=boss.streets?.chart?.town?.spawn;
     if(spawn&&boss.chart&&boss.spine&&boss.pose){
       const v=courseVector(boss.pose,streetFrame(boss.spine,spawn.x,spawn.y,spawn.z).pos);
       const g=C.Cartographic.fromCartesian(C.Matrix4.multiplyByPoint(boss.chart,C.Cartesian3.fromArray(v),new C.Cartesian3()));
       if(g)add('city',{lon:g.longitude*180/Math.PI,lat:g.latitude*180/Math.PI},'Londres');
     }
   }
   for(const a of giants.animals)if(!a.dead&&!known.has(a.id))add(a.rabbit?'rabbit':'moth',a,a.rabbit?'Conejo gigante':'Polilla gigante');
   for(const a of known.values())add(a.rabbit?'tameRabbit':'tameMoth',a,a.rabbit?'Conejo compañero':'Polilla compañera');
   if(pet.phase!=='away'&&!state.scout?.giant)add('pet',pet.contactPoints[0]||state.scout||state,'Giyerno');
   return marks;
 }
 const chart=installChart({...env,markers,expand:()=>open('map'),close:back,resume:()=>display('play')});
 function display(next){
   stopDrag();
   panel.dataset.page=next;
   if(next==='play'){
     state.portrait=false;state.started=true;stack=[];route='';
     menu.show(false);chart.setOpen(false);return;
   }
   route=next;state.portrait=next==='start'||stack.includes('start');
   if(!menu.open)menu.show(true);
   for(const k in pages)$('d-'+k).hidden=k!==next;
   chart.setOpen(next==='map');
   if(next==='map')return;
   if(next==='start')panel.setAttribute('aria-label','Hopping Dungeon');else panel.removeAttribute('aria-label');
   if(next==='pause'){
     const life=Math.ceil(Math.max(0,Math.min(1,state.dead?0:(state.hp??1)))*5);
     $('d-life').innerHTML=Array.from({length:5},(_,i)=>'<span class="'+(i<life?'full':'')+'">'+icon('heart')+'</span>').join('');
     $('d-life').setAttribute('aria-label','Salud '+life+' de 5');
   }
   if(next==='bag'){inventory();pick(selected)}
   const view=next==='dev'?journal:$('d-'+next);
   view.scrollTop=0;
   view.querySelector('button')?.focus({preventScroll:true});
 }
 function open(next){
   if(!menu.open||next==='start'||next==='dev')stack=[];
   else stack.push(route);
   display(next);
 }
 function back(){display(stack.pop()||'play')}
 ui.onclick=e=>{
   const action=e.target.closest('button')?.dataset.do;
   if(action==='fresh')switchWorld();else if(action==='back')back();else if(action)open(action);
 };
 menu.dismiss=()=>{if(panel.dataset.page!=='start')display('play')};
 window.addEventListener('keydown',e=>{
   if(e.altKey||e.metaKey||e.ctrlKey||document.querySelector('dialog[open]')||!$('mageView').hidden)return;
   const key=e.key.toLowerCase();
   if(!menu.open){
     if(e.repeat||!$('skyPanel').hidden||!$('climate').hidden||e.target.matches?.('input,select,textarea'))return;
     if(key==='escape'&& (!$('skyPanel').hidden||!$('climate').hidden||document.querySelector('.hd-pet:not([hidden])')))return;
     if(key==='i'&&state.scout?.giant&&!state.scout.giant.rabbit)return;
     const shortcut={escape:'pause',p:'pause',i:'bag',m:'map'}[key];
     if(shortcut){e.preventDefault();e.stopImmediatePropagation();open(shortcut)}
     return;
   }
   if(menu.dev&&key!=='escape')return;
   if(e.target.tagName==='SELECT'&&key!=='escape')return;
   if(route==='start'&&['w'].includes(key)){e.preventDefault();e.stopImmediatePropagation();open('play');return}
   if(key==='escape'||(key==='m'&&route==='map')||(key==='i'&&route==='bag')||(key==='p'&&route==='pause')){
     e.preventDefault();e.stopImmediatePropagation();if(!e.repeat&&route!=='start')back();return;
   }
   if(route==='map')return;
   if(route==='bag'&&['arrowleft','arrowright','arrowup','arrowdown'].includes(key)){
     e.preventDefault();pick(selected+(key==='arrowleft'||key==='arrowup'?-1:1));cards[selected].focus({preventScroll:true});return;
   }
   if(key==='arrowdown'||key==='arrowup'){
     e.preventDefault();const buttons=[...$('d-'+route).querySelectorAll('button,a')];
     buttons[(buttons.indexOf(document.activeElement)+(key==='arrowdown'?1:-1)+buttons.length)%buttons.length]?.focus();
   }
 },true);
 if(location.hash==='#entrar'){
   history.replaceState(null,'',location.pathname+location.search);display('play');
 }else if(![...query.keys()].some(k=>!['magia','v','offline','lang'].includes(k)))open('start');
 else state.started=true;
}
