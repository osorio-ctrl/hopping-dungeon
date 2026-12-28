import {book,glyphs,recipe,balls} from './book.js';
const shapes=[
'M13 2C9 9 14 11 8 14L7 8Q-2 21 12 22C22 22 23 12 13 2Z',
'M12 2Q-3 21 12 22Q27 21 12 2ZM8 15L10 18',
'M2 8H16C23 8 21 1 17 4M2 12H20M5 16H15Q21 17 16 21',
'M2 20L9 6L13 12L16 8L22 20ZM6 13L10 15L13 12',
'M20 11A8 8 0 1 1 9 4L14 4L10 1M12 8L9 15L15 14Z',
'M4 6Q18 1 22 7L5 12L18 14L8 18L13 21',
'M1 7L7 4L17 4L22 7L14 10L6 10M4 14H18L9 18L12 21',
'M2 14L6 10L10 18L14 5L18 13L22 11M3 21H21',
'M7 9L19 2L16 8L22 6L15 18A7 7 0 1 1 7 9ZM7 15L10 17',
'M12 21C-7 8 6 0 12 7C18 0 31 8 12 21ZM12 10V16M9 13H15',
'M14 2L4 14H11L9 22L20 9H13Z',
'M3 5L12 2L21 5Q22 16 12 22Q2 16 3 5ZM12 3V21',
'M3 5L12 2L21 5Q22 16 12 22Q2 16 3 5ZM12 7L9 14H15Z',
'M3 5L12 2L21 5Q22 16 12 22Q2 16 3 5ZM7 12Q10 10 12 12T17 12',
'M3 5L12 2L21 5Q22 16 12 22Q2 16 3 5ZM7 9H17M9 13H15',
'M6 20L3 10L6 8V4H10V10V3H14V10V5H18V11V7H21L18 20ZM4 10H12L10 14'
];
export function menu(start,reset,activate){
 const $=id=>document.getElementById(id);
 const el=document.createElement('section');el.id='arcana';
 el.innerHTML=`<div id="castbar"><button id="grimoire" aria-expanded="false"><span>✦</span> Magia</button><button id="aim" hidden>Apuntar</button><button id="throw" hidden>Lanzar</button></div>
 <section hidden id="codex" aria-label="Grimorio">
 <div class="arow"><strong>GRIMORIO</strong><button id="dismiss" aria-label="Cerrar">×</button></div>
 <div id="elements" aria-label="Bolas elementales"></div>
 <select id="recipes" aria-label="Elegir hechizo"></select>
 <small id="ingredients"></small><div id="runes"></div>
 <div class="arow" id="power">Forma <button>I</button><button>II</button><button>III</button></div>
 <p id="desc"></p>
 <div class="arow"><label><input id="punch" type="checkbox"> Impacto y cámara</label><button id="renew">Restaurar</button></div>
 <div class="arow gear"><button id="equip">Equipar</button><button id="unequip" hidden>Guardar</button></div>
 </section><output id="spellnote" hidden></output>`;
 document.body.append(el);
 const panel=$('codex'),select=$('recipes'),pick=$('grimoire'),aim=$('aim'),fire=$('throw');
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
   aim.hidden=fire.hidden=$('unequip').hidden=!armed;
   aim.setAttribute('aria-pressed',targeting);
   aim.textContent=targeting?'Caminar':'Apuntar';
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
   b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+shapes[i]+'"/></svg>'+name;
   b.style.color=['#ff906b','#80d8ff','#8cecc5','#ffcd82'][i%4];
   b.onclick=()=>{spell=recipe(first??i,i);first=first===null?i:null;update()};
   $('runes').append(b);
 });
 [...$('power').children].forEach((b,i)=>b.onclick=()=>{level=i+1;update()});
 function show(on){panel.hidden=!on;pick.setAttribute('aria-expanded',on);$('castbar').hidden=on;first=null;update()}
 pick.onclick=()=>show(true);
 $('dismiss').onclick=()=>show(false);
 $('equip').onclick=()=>{armed=targeting=true;activate();show(false);notify('Toca el terreno o pulsa Lanzar')};
 $('unequip').onclick=()=>{armed=targeting=holding=false;show(false)};
 $('renew').onclick=()=>{if(!reset())return;show(false);notify('Relieve y clima restaurados')};
 aim.onclick=()=>{targeting=!targeting;update()};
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
 return {get holding(){return holding},get spell(){return spell},get level(){return level},get shake(){return $('punch').checked},
   get aim(){return targeting&&panel.hidden},get open(){return !panel.hidden},notify,
   key(e){
     if(e.repeat)return false;
     if(/^[1-4]$/.test(e.key)){spell=balls[+e.key-1];first=null;update();$('equip').click();return true}
     if(e.key==='Escape'&&(!panel.hidden||targeting)){targeting=false;show(false);return true}
     if(e.key.toLowerCase()==='m'){show(panel.hidden);return true}
     if(e.key.toLowerCase()==='r'&&panel.hidden&&armed){holding=true;start();return true}
     return false;
   }};
}
