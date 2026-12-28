import {biomes} from './catalog.js';
import {models} from './habitat.js';
import {specimen} from './preview.js';
import {clamp} from '../world.js';

const skin=`
:host{position:fixed;inset:0;z-index:140;display:grid;grid-template-rows:auto 1fr auto;background:radial-gradient(ellipse at 48% 41%,#fffef1,#e8ecda 72%,#d8e2d2);color:#143d34;color-scheme:light;font:15px system-ui;overflow:hidden}
:host([hidden]){display:none}
*{box-sizing:border-box}
button,select,input{font:inherit;color:inherit;cursor:pointer;accent-color:#c2df83}
button,select{border:1px solid #22483844;border-radius:9px;background:#fffef77a;padding:0 13px;height:42px;min-width:0;font-size:14px;font-weight:620}
button:hover,select:hover{border-color:currentColor}
button:focus-visible,select:focus-visible{outline:3px solid #b98428}
header,nav,.group,.controls,label{display:flex;align-items:center;gap:9px}
header{padding:18px 3vw;justify-content:space-between;border-bottom:1px solid #234e3721}
strong,small{font:bold 12px monospace;letter-spacing:2px}
strong{display:flex;align-items:center;gap:10px}
svg{height:35px;width:35px}
nav{max-width:62vw}
select{width:min(260px,24vw);text-overflow:ellipsis}
#close{background:#143d34;color:#fff}
section{position:relative;min-height:0;overflow:hidden}
canvas{position:absolute;inset:0;width:100%;height:100%;cursor:grab;touch-action:none}
canvas:active{cursor:grabbing}
aside{position:absolute;top:6%;left:4%;max-width:29%;pointer-events:none;text-shadow:0 1px 6px #f8faed}
small{color:#51705d;font-size:11px}
h1{font:normal clamp(30px,4.5vw,67px)/1 Georgia,serif;letter-spacing:-.035em;margin:12px 0}
i{font:italic 18px Georgia,serif;color:#476154}
p{font:600 13px monospace}
.group{position:absolute;bottom:6%;left:4%;gap:7px}
.group button{width:46px;font-size:21px}
#count{font:600 14px monospace;padding:0 6px}
#reset{position:absolute;bottom:6%;right:4%}
#hint{position:absolute;bottom:2%;width:100%;text-align:center;font:12px system-ui;pointer-events:none;color:#466754}
.controls{background:#12372f;color:#f2f3da;padding:18px 3vw max(18px,env(safe-area-inset-bottom));justify-content:space-between;gap:14px}
.controls button{background:transparent;border:1px solid #f1fff350;font-size:13px}
button[aria-pressed=true]{background:#c6e480;color:#153829}
label{flex:1;max-width:230px;font:13px monospace}
input{min-width:0;width:100%;margin:0;height:28px}
output{font-size:12px;white-space:nowrap;color:#d6eba5;min-width:44px}
#notice{position:absolute;top:45%;left:50%;transform:translate(-50%,-50%);background:#fff8d9;border-radius:8px;padding:12px}
@media(max-width:820px){header{flex-wrap:wrap;gap:10px;padding:10px 14px}nav{order:3;max-width:none;width:100%}select{width:50%;padding:0 3px!important;font-size:12px!important}
.controls{display:grid;grid-template-columns:1fr 1fr;gap:8px 18px;padding:12px 16px max(12px,env(safe-area-inset-bottom))}label{max-width:none}
aside{top:3%;max-width:92%}h1{font-size:29px;margin:5px 0}i{font-size:15px}p{margin:6px 0;font-size:12px}
#hint{display:none}.group,#reset{bottom:3%}canvas{inset:21% 0 11%;height:68%}
button,select{height:37px;font-size:13px;padding:0 8px}#spinTree{grid-column:1/2}#detail{grid-column:2/3;grid-row:1}
}
@media(max-height:700px) and (orientation:portrait){aside{top:1%}canvas{inset:26% 0 12%;height:62%}h1{font-size:23px}i{font-size:13px}}
@media(max-height:560px) and (orientation:landscape){header{flex-wrap:nowrap;padding:5px 12px}nav{order:0;max-width:54%}canvas{inset:0;height:100%}aside{max-width:32%}h1{font-size:23px}.controls{display:flex;padding:7px;gap:10px}label{gap:2px}#hint{display:none}}
@media(max-height:560px) and (max-width:650px){:host{overflow:auto}section{min-height:305px}.controls{display:grid}}
`;
export function inspector(host,close,start=1){
  const root=host.attachShadow({mode:'open'}),el=id=>root.getElementById(id);
  root.innerHTML=`<style>${skin}</style>
  <header><strong><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="#163d35"/>
  <path d="M10 27Q7 11 31 8Q30 30 14 29L25 14Z" fill="#c9e790"/></svg>FOLLAJE 3D</strong>
  <nav><select aria-label="Bioma" id="zone"></select><select aria-label="Especie" id="species"></select></nav>
  <button id="close">Volver al mapa</button></header>
  <section><canvas aria-label="Modelo en 3D. Arrastra para girar y pellizca para acercarte"></canvas>
  <aside aria-live="polite"><small id="kind"></small><h1></h1><i id="latin"></i><p id="height"></p></aside>
  <div class="group"><button id="prev" aria-label="Anterior">←</button><span id="count"></span><button id="next" aria-label="Siguiente">→</button></div>
  <span id="hint">Arrastra para girar · Pellizca o usa la rueda para acercar</span>
  <button id="reset">Centrar</button><span id="notice" hidden></span></section>
  <div class="controls"><button id="spinTree" aria-pressed="false">Giro auto.</button>
  <label>Zoom<input type="range" id="zoom" min=".65" max="6" step=".01"></label>
  <label>Altura<input type="range" id="center" min="0" max="1.18" step=".01"></label>
  <label>Viento<input type="range" id="wind" min="0" max="24" value="6"><output></output></label>
  <label>Luz<input type="range" id="sun" min="0" max="360" value="320"></label>
  <button id="detail" aria-pressed="false">Detalle alto</button></div>`;
  const canvas=root.querySelector('canvas'),zone=el('zone'),species=el('species');
  const notice=el('notice'),query=new URLSearchParams(location.search);
  const pose={speed:6,light:320*Math.PI/180};
  let renderer,generation=0,spin=false,reduced=false,playing=false;
  function message(text){notice.textContent=text;notice.hidden=!text;}
  function reset(){
    Object.assign(pose,{yaw:.35,pitch:.13,center:.5,zoom:1});
    el('zoom').value=1;el('center').value=.5;
  }
  async function load(){
    const id=+zone.value,i=+species.value,spec=biomes[id].species[i],ticket=++generation;
    el('kind').textContent=i<5?'ÁRBOL':'SOTOBOSQUE Y PLANTAS';
    root.querySelector('h1').textContent=spec.name;
    el('latin').textContent=spec.latin;
    el('height').textContent=spec.height.toLocaleString('es')+' m · altura de referencia';
    el('count').textContent=String((id-1)*10+i+1).padStart(3,'0')+' / 140';
    message('Cargando…');
    try{
      renderer??=specimen(canvas);
      const meshes=await models(id);
      if(ticket!==generation)return;
      renderer.load(meshes[i+(reduced?10:0)],spec,id*10+i,reduced);
      message('');
    }catch(e){if(ticket===generation)message(e.message);}
  }
  function choose(id,index=0){
    zone.value=id;species.replaceChildren();
    biomes[id].species.forEach((s,i)=>species.add(new Option(s.name,i)));
    species.value=index;reset();load();
  }
  function step(delta){
    const k=((zone.value-1)*10+Number(species.value)+delta+140)%140;
    choose(Math.floor(k/10)+1,k%10);
  }
  for(let i=1;i<biomes.length;i++)zone.add(new Option(biomes[i].name,i));
  zone.onchange=()=>choose(+zone.value);
  species.onchange=()=>{reset();load();};
  el('next').onclick=()=>step(1);el('prev').onclick=()=>step(-1);
  el('detail').onclick=()=>{
    reduced=!reduced;el('detail').setAttribute('aria-pressed',String(reduced));
    el('detail').textContent=reduced?'Detalle lejano':'Detalle alto';load();
  };
  el('spinTree').onclick=()=>{spin=!spin;el('spinTree').setAttribute('aria-pressed',String(spin));};
  el('reset').onclick=reset;
  el('close').onclick=()=>{playing=false;close();};
  el('wind').oninput=()=>{
    pose.speed=+el('wind').value;root.querySelector('output').value=pose.speed+' m/s';
  };
  el('wind').oninput();
  el('sun').oninput=()=>pose.light=+el('sun').value*Math.PI/180;
  for(const id of ['zoom','center'])el(id).oninput=()=>pose[id]=+el(id).value;
  const points=new Map();
  const gap=()=>{const [a,b]=points.values();return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));};
  function magnify(r){el('zoom').value=pose.zoom=clamp(pose.zoom*r,.65,6);}
  canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0016));};
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,e);};
  canvas.onpointermove=e=>{
    const old=points.get(e.pointerId);
    if(!old)return;
    const span=points.size===2?gap():0;
    points.set(e.pointerId,e);
    if(span)magnify(gap()/span);
    else{
      pose.yaw-=(e.x-old.x)*.012;
      pose.pitch=clamp(pose.pitch+(e.y-old.y)*.009,-1.56,1.56);
    }
  };
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>points.delete(e.pointerId);
  let last=0;
  function frame(ms){
    if(!playing)return;
    if(spin)pose.yaw+=Math.min(60,ms-last)*.00042;
    last=ms;renderer?.draw(pose,ms*.001);
    requestAnimationFrame(frame);
  }
  function show(){
    if(playing)return;
    playing=true;el('close').focus();requestAnimationFrame(frame);
  }
  const initial=clamp(parseInt(query.get('bioma'))||start,1,14);
  choose(initial,clamp((parseInt(query.get('especie'))||1)-1,0,9));show();
  return {show,close:()=>el('close').click()};
}
