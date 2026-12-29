import {book,glyphs,recipe,balls} from './book.js';
import {S} from './wizard/symbols.js';
const shapes=[
'M13 2C9 9 14 11 8 14L7 8Q-2 21 12 22C22 22 23 12 13 2Z',
'M12 2Q-3 21 12 22Q27 21 12 2ZM8 15L10 18',
'M2 8H16C23 8 21 1 17 4M2 12H20M5 16H15Q21 17 16 21',
'M2 20L9 6L13 12L16 8L22 20ZM6 13L10 15L13 12',
];
export function menu(start,reset,activate,prepare,cancel,adjustArea,cancelLaunch){
 const $=id=>document.getElementById(id);
 const el=document.createElement('section');el.id='arcana';
 el.innerHTML=`<div id="castbar"><button id="grimoire" aria-expanded="false"><span>✦</span> Magia</button><button id="aim">Dibujar</button><button id="throw" hidden>Lanzar</button></div>
 <div id="targeting" hidden>
 <button id="narrow" aria-label="Reducir radio">−</button>
 <output id="measurement"></output>
 <button id="widen" aria-label="Ampliar radio">+</button>
 <button id="cancelAim" aria-label="Cancelar lanzamiento">×</button>
 </div>
 <section hidden id="codex" aria-label="Grimorio">
 <div class="arow"><strong>GRIMORIO</strong><button id="dismiss" aria-label="Cerrar">×</button></div>
 <div id="elements" aria-label="Bolas elementales"></div>
 <select id="recipes" aria-label="Elegir hechizo"></select>
 <small>Traza un símbolo en el mapa. Dibuja otro para fusionarlos.</small><br><small id="ingredients"></small><div id="runes"></div>
 <div class="arow" id="power">Forma <button>I</button><button>II</button><button>III</button></div>
 <p id="desc"></p>
 <div class="arow"><label><input id="punch" type="checkbox"> Impacto y cámara</label><button id="renew">Restaurar</button></div>
 <div class="arow gear"><button id="equip">Equipar</button><button id="unequip" hidden>Guardar</button></div>
 </section><output id="spellnote" hidden></output>`;
 document.body.append(el);
 const panel=$('codex'),select=$('recipes'),pick=$('grimoire'),aim=$('aim'),fire=$('throw');
 for(const [id,fn] of [['narrow',()=>adjustArea(-1)],['widen',()=>adjustArea(1)],['cancelAim',cancelLaunch]]){
   const b=$(id);
   b.onpointerdown=e=>{e.preventDefault();fn()};
   b.onclick=e=>{if(!e.detail)fn()};
 }
 function measure(aim){
   const bar=$('targeting');
   if(bar.hidden===!!aim)bar.hidden=!aim;
   if(!aim)return;
   const label=aim.target.wall&&!aim.target.interior?
     'Pared '+aim.distance.toFixed(1)+' m · R '+aim.radius.toFixed(1)+' m':
     (aim.self?'Sobre ti':aim.distance.toFixed(1)+' m · '+Math.round(aim.pitch*180/Math.PI)+'°')+' · Radio '+aim.radius.toFixed(1)+' m';
   if($('measurement').textContent!==label)$('measurement').textContent=label;
 }
 let holding=false,spell=balls[0],level=2,first=null,armed=false,targeting=false,timer;
 const notify=msg=>{const n=$('spellnote');n.textContent=msg;n.hidden=false;clearTimeout(timer);timer=setTimeout(()=>n.hidden=true,2400)};
 $('punch').checked=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const opts=[...balls,...book.slice(0,16),...book.slice(16).sort((a,b)=>a.name.localeCompare(b.name,'es'))];
 for(const p of opts)select.add(new Option(p.name,p.id));
 function update(){
   el.style.setProperty('--orb',spell.color);
   select.value=spell.id;
   const inspect=$('inspect');
   if(inspect){
     inspect.dataset.magic=armed?spell.id:'';
     inspect.dataset.level=level;
   }
   [...$('elements').children].forEach((b,i)=>b.setAttribute('aria-pressed',spell===balls[i]));
   $('ingredients').textContent=spell.ball?'Proyectil · '+['Fuego','Agua','Tierra','Viento'][-spell.id-1]:glyphs[spell.a]+(spell.a===spell.b?' · elige otro para fusionar':' + '+glyphs[spell.b]);
   const tip={
     solar:['Un haz de calor','Tres haces en abanico','Tres haces azules que funden el suelo'],
     ash:['Vendaval de ceniza','Ceniza y brasas','Tres tornados de fuego'],
     ridge:['Una cresta de roca','Dos crestas paralelas','Tres crestas con fuego en las grietas'],
     ice:['Congela el suelo y el agua','Extiende el hielo','Dispara cristales de hielo'],
     lava:['Funde la superficie','Deja una poza ardiente','Levanta un cono volcánico']
   }[spell.op]?.[level-1]||spell.hint;
   $('desc').textContent=tip+'. '+(!spell.ball&&['solar','water','current','healray'].includes(spell.op)?'Mantén Lanzar para canalizar.':'');
   [...$('runes').children].forEach((b,i)=>b.setAttribute('aria-pressed',!spell.ball&&(i===spell.a||i===spell.b)));
   [...$('power').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===level-1));
   $('equip').textContent='Equipar '+spell.name;
   pick.innerHTML=armed?'<span>✦</span> '+spell.name+' '+['I','II','III'][level-1]:'<span>✦</span> Magia';
   fire.hidden=$('unequip').hidden=!armed;
   aim.setAttribute('aria-pressed',targeting);
   aim.textContent=targeting?'Caminar':'Dibujar';
   document.body.classList.toggle('aiming',targeting);
 }
 balls.forEach((p,i)=>{
   const b=document.createElement('button');
   b.style.setProperty('--element',p.color);
   b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+shapes[p.a]+'"/></svg>'+['Fuego','Agua','Tierra','Viento'][i];
   b.onclick=()=>{spell=p;first=null;update()};
   $('elements').append(b);
 });
 select.onchange=()=>{spell=opts.find(p=>p.id===+select.value);first=null;update()};
 glyphs.forEach((name,i)=>{
   const b=document.createElement('button');b.title=name;
   const points=S[i].f[0].map(([x,y])=>[2+20*x,2+20*y].join(',')).join(' ');
   b.innerHTML='<svg viewBox="0 0 24 24"><polyline points="'+points+'"/></svg>'+name;
   b.style.color=['#ff906b','#80d8ff','#8cecc5','#ffcd82'][i%4];
   b.onclick=()=>{spell=recipe(first??i,i);first=first===null?i:null;update()};
   $('runes').append(b);
 });
 [...$('power').children].forEach((b,i)=>b.onclick=()=>{level=i+1;update()});
 function show(on){panel.hidden=!on;pick.setAttribute('aria-expanded',on);$('castbar').hidden=on;first=null;update()}
 let saved,drawn=false;
 pick.onclick=()=>{saved={spell,level};show(true)};
 function close(){
   if(saved)({spell,level}=saved);
   show(false);
 }
 $('dismiss').onclick=close;
 $('equip').onclick=()=>{drawn=false;armed=targeting=true;activate();prepare(spell,level);show(false);notify('Inclina la cámara para ajustar la altura · Desliza para lanzar')};
 $('unequip').onclick=()=>{armed=targeting=holding=false;cancel();show(false)};
 $('renew').onclick=()=>{if(!reset())return;close();notify('Relieve y clima restaurados')};
 aim.onclick=()=>{
   targeting=!targeting;
   if(targeting){
     activate(true);
     notify(armed?'Desliza o mantén para apuntar':'Dibuja ∧ fuego · ∿ agua · ○ aire · V tierra');
   }else cancel(true);
   update();
 };
 fire.style.touchAction='none';
 fire.onpointerdown=e=>{
   if(e.button!==0)return;
   fire.setPointerCapture(e.pointerId);holding=true;start();
 };
 fire.onpointerup=fire.onpointercancel=fire.onlostpointercapture=()=>{holding=false};
 fire.onclick=e=>{if(e.detail===0)start()};
 window.addEventListener('blur',()=>holding=false);
 window.addEventListener('keyup',e=>{if(e.key.toLowerCase()==='r')holding=false});
 update();
 return {measure,drawn(p){spell=p;drawn=armed=true;first=null;update()},
   consume(){if(drawn){drawn=armed=false;update();return true}},
   get holding(){return holding},get spell(){return spell},get level(){return level},get shake(){return $('punch').checked},
   get aim(){return targeting&&panel.hidden},get open(){return !panel.hidden},notify,
   key(e){
     if(e.repeat)return false;
     if(/^[1-4]$/.test(e.key)){spell=balls[+e.key-1];first=null;update();$('equip').click();return true}
     if(e.key==='Escape'&&(!panel.hidden||targeting)){if(!panel.hidden)close();else aim.click();return true}
     if(e.key.toLowerCase()==='m'){if(panel.hidden)pick.click();else close();return true}
     if(e.key.toLowerCase()==='r'&&panel.hidden&&armed){holding=true;start();return true}
     return false;
   }};
}
