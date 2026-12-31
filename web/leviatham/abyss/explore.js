import {zones,edges,names} from './plan.js';
import {atlas} from './atlas.js';
import {chamber,wanderer,width,path,height,block} from './halls.js';
import {engine} from './engine.js';

const $=id=>document.getElementById(id),canvas=$('world'),panel=$('panel'),door=$('door');
const {sin,cos,hypot,min,max,abs,atan2,exp}=Math,clamp=(x,a,b)=>max(a,min(b,x));
const args=new URLSearchParams(location.search);
const embedded=parent!==window,offline=location.protocol==='file:'||document.body.hasAttribute('data-offline');
let render;
try{render=engine(canvas)}catch(e){console.error(e)}
const map=atlas(panel,i=>{if(i!==id)load(i);closeMap()});
const bindings=new Set(),touch=new Map();
const saveKey='hd.leviathan.bells.1';
let flags={};try{flags=JSON.parse(localStorage.getItem(saveKey))||{}}catch{}
function save(){try{localStorage.setItem(saveKey,JSON.stringify(flags))}catch{}}
let id,room,x,y,z,az,pitch,distance,face,t=0,velocity,jump=0,gait=0,motion=0,jx=0,jy=0,torch=true,stick,callback;
let last=performance.now(),timer,wasDark=0;
// A single resonant impact for the clock, a low double thump for the heart.
let sound,beat=-1;
function enableAudio(){
 if(!window.AudioContext)return;
 sound??=new AudioContext();
 if(sound.state==='suspended')sound.resume().catch(()=>{});
}
function strike(hz,duration,gain,delay=0){
 if(sound?.state!=='running')return;
 const at=sound.currentTime+delay,src=sound.createOscillator(),amp=sound.createGain();
 src.frequency.setValueAtTime(hz,at);
 src.frequency.exponentialRampToValueAtTime(hz<110?hz*.51:hz*.995,at+duration);
 amp.gain.setValueAtTime(0,at);amp.gain.linearRampToValueAtTime(gain,at+.018);
 amp.gain.exponentialRampToValueAtTime(.0001,at+duration);
 src.connect(amp).connect(sound.destination);src.start(at);src.stop(at+duration+.02);
}
window.addEventListener('pointerdown',enableAudio);
window.addEventListener('keydown',enableAudio);
function say(s){
 $('notice').textContent=s;$('notice').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('notice').hidden=true,3700);
}
function reset(){bindings.clear();touch.clear();stick=null;jx=jy=0;$('knob').style.transform=''}
function load(i){
 reset();id=i;room=chamber(i,flags);render?.load(room);
 z=-13;x=path(i,z);y=height(i,x,z);az=id===3?-.109:id===11?-.15:0;pitch=({3:.134,5:.153,11:.041,13:.16})[id]??.105;
 distance=id===11?5.9:7.3;face=0;jump=velocity=gait=motion=0;wasDark=0;
 $('region').textContent=String(i).padStart(2,'0')+' / 13　'+zones[i-1][1].split(' · ')[0];
 $('name').textContent=zones[i-1][0];$('use').hidden=true;$('notice').hidden=true;callback=null;
 update();
}
function update(){
 $('items').textContent=(flags.minute?'◆':'◇')+' Minutero　'+(flags.hour?'◆':'◇')+' Horaria';
 $('lamp').setAttribute('aria-pressed',String(torch));
 $('goal').textContent=({
 1:'Cruza el muelle para elegir la bajada al lago.',
 2:'Atraviesa el agua hasta el arco de latón.',
 3:flags.clock?'El andén costal conduce al corazón.':flags.minute&&flags.hour?'Coloca las agujas al pie del reloj.':'Busca las dos agujas en el mercado y en el tren.',
 4:'Cruza las membranas cuando se abran.',
 5:flags.minute?'Regresa por la garganta.':'Apaga el farol y busca la cabina roja a la derecha.',
 6:'El órgano conserva un mensaje. Escucha junto al atril.',
 7:flags.clock?'El puente del coro está abierto.':'El arco permite volver a la garganta o a los fuelles.',
 8:'Avanza entre las ráfagas de los pulmones.',
 9:'Los muelles cruzan el ácido. Evita los bordes.',
 10:'Sigue las lámparas hasta el respiradero.',
 11:flags.hour?'El tren de vuelta al reloj está disponible.':'Busca la aguja junto al primer vagón, a la izquierda.',
 12:flags.beacon?'El faro guía a los náufragos.':'Enciende el faro al final de la pasarela.',
 13:flags.won?'Las almas han encontrado la salida.':flags.clock?'Silencia el coro debajo del corazón.':'Vista de bestiario · Repara el reloj para completar el rito.'
 })[id];
}
function openMap(){reset();map(id)}
function closeMap(){if(!render){$('maphelp').style.display='block';$('maphelp').textContent='El recorrido requiere WebGL 2. El mapa 3D sigue disponible.';return}panel.hidden=true;last=performance.now()}
function leave(){
 if(offline){openMap();return}
 if(embedded)parent.postMessage({closeMage:true},location.origin);
 else location.href='./leviatham.html'
}
$('map').onclick=openMap;$('closeMap').onclick=()=>{if(render)closeMap();else if(!offline)leave()};
$('leave').onclick=leave;
$('lamp').onclick=()=>{torch=!torch;update();say(torch?'Farol encendido':'Farol apagado')};
$('back').onclick=()=>door.close();
door.onclick=e=>{if(e.target===door){let b=door.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)door.close()}};
function junction(){
 reset();$('gate').textContent=zones[id-1][0];$('story').textContent=zones[id-1][3];$('choices').replaceChildren();
 for(const {a,b,k} of edges){
  if(a!==id&&b!==id)continue;
  let j=id===a?b:a,lock=j===13&&!flags.clock?'Repara el reloj':a===11&&k===2&&!flags.hour?'Falta la aguja horaria':'';
  let btn=document.createElement('button');
  btn.textContent=zones[j-1][0]+' · '+(lock||names[k]);btn.disabled=!!lock;btn.style.opacity=lock?.55:1;
  btn.onclick=()=>{door.close();load(j);say(zones[j-1][1])};$('choices').append(btn)
 }
 if(id===5||id===12&&flags.beacon){
  let b=document.createElement('button');b.textContent='Salir al bestiario';b.onclick=()=>{door.close();leave()};$('choices').append(b)
 }
 if(flags.won&&id===13){
  let b=document.createElement('button');b.textContent='Repetir la travesía';b.onclick=()=>{door.close();flags={};save();load(3)};$('choices').append(b)
 }
 door.showModal();
}
function hint(label,act){
 callback=act;$('use').hidden=!label;
 if(label&&$('use').textContent!==label)$('use').textContent=label;
}
function interact(p){
 const obj={3:[-3.12,9,'Reparar el reloj','clock','Trece campanadas. La reja del andén está abierta.'],5:[4.25,-3,'Tomar el minutero','minute','La viuda ha perdido tu rastro.'],6:[0,10,'Escuchar el cilindro','message','Cuando cese la contracción, avanza por la garganta.'],11:[-2.12,-4,'Tomar la aguja horaria','hour','Las puertas del tren se abren hacia el reloj.'],12:[0,24,'Encender el faro','beacon','La luz revela una abertura entre las aletas.'],13:[path(13,18),18,'Silenciar el coro','won','El coro calla. La ballena vuelve a respirar.']}[id];
 let show=false;
 if(obj&&!flags[obj[3]]){
  const [a,b,label,key,note]=obj,h=height(id,a,b),d=hypot(a-x,b-z);
  for(let i=0;i<8;i++){
    let m=t*1.7+i*.7854;block(p,a+.39*cos(m),h+.62+.3*sin(m+t),b+.39*sin(m),.066,.065,.064,0xffdb7f,1.8);
  }
  block(p,a,h+1.18+.1*sin(t*2),b,.081,.76,.08,0xffdc83,1.67);
  if(d<2.65){
   show=true;hint(label,()=>{
    if(key==='minute'&&torch)return say('La viuda te ve. Apaga el farol.');
    if(key==='clock'&&!(flags.minute&&flags.hour))return say('Faltan agujas. Mira el mapa del mercado y del tren.');
    if(key==='won'&&!flags.clock)return say('El mecanismo duerme. Vuelve al reloj.');
    if(key==='clock')for(let i=0;i<13;i++){
      strike(396,1.4,.052,i*.62);strike(824,.88,.026,i*.62);strike(1177,.65,.018,i*.62)
    }
    if(key==='message')for(let i=0;i<3;i++)strike(94,.18,.12,i*.33);
    flags[key]=true;save();update();say(note);
    if(key==='beacon'||key==='won'||key==='clock'){room=chamber(id,flags);render?.load(room)}
   })
  }
 }
 if(!show){
   if(z>25||z< -15.5)hint('Elegir pasaje',junction);else hint('',null)
 }
}
$('use').onclick=()=>callback?.();
const stickEl=$('stick');
function drag(e){
 if(stick!==e.pointerId)return;
 const r=stickEl.getBoundingClientRect(),d=e.clientX-r.left-r.width/2,f=e.clientY-r.top-r.height/2,k=max(36,hypot(d,f));
 jx=d/k;jy=-f/k;$('knob').style.transform='translate('+jx*36+'px,'+-jy*36+'px)'
}
stickEl.onpointerdown=e=>{stick=e.pointerId;stickEl.setPointerCapture(stick);drag(e)};
stickEl.onpointermove=drag;stickEl.onpointercancel=stickEl.onlostpointercapture=stickEl.onpointerup=e=>{if(stick===e.pointerId){stick=null;jx=jy=0;$('knob').style.transform=''}};
const leap=()=>{if(!jump)velocity=5.55};
$('jump').onpointerdown=leap;
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);touch.set(e.pointerId,[e.clientX,e.clientY])};
canvas.onpointermove=e=>{
 const a=touch.get(e.pointerId);if(!a)return;
 const b=[...touch.values()].find(q=>q!==a);
 if(b)distance=clamp(distance*Math.max(14,hypot(b[0]-a[0],b[1]-a[1]))/max(14,hypot(b[0]-e.clientX,b[1]-e.clientY)),2.8,10);
 const f=.005/touch.size;
 az+=(e.clientX-a[0])*f;pitch=clamp(pitch-(e.clientY-a[1])*f,-.72,1.1);
 touch.set(e.pointerId,[e.clientX,e.clientY]);
};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>touch.delete(e.pointerId);
canvas.onwheel=e=>{distance=clamp(distance*exp(e.deltaY*.001),2.8,10)};
window.addEventListener('blur',reset);
window.addEventListener('keydown',e=>{
 if(door.open)return;
 if(e.code==='Escape'){if(!panel.hidden)closeMap();else leave();return}
 if(e.code==='KeyM'){panel.hidden?openMap():closeMap();return}
 if(!panel.hidden)return;
 bindings.add(e.code);if(e.repeat)return;
 if(e.code==='KeyE')callback?.();if(e.code==='KeyF')$('lamp').click();
 if(e.code==='Space'){e.preventDefault();leap()}
});
window.addEventListener('keyup',e=>bindings.delete(e.code));
function walk(dt){
 const key=(a,b)=>+bindings.has('Key'+a)||+bindings.has('Arrow'+b);
 let a=jx+key('D','Right')-key('A','Left'),b=jy+key('W','Up')-key('S','Down');
 const speed=(bindings.has('ShiftLeft')?8.9:5.35)/max(1,hypot(a,b));
 let mx=a*cos(az)+b*sin(az),mz=b*cos(az)-a*sin(az);
 if(a||b)face+=atan2(sin(atan2(mx,mz)-face),cos(atan2(mx,mz)-face))*(1-exp(-dt*16));
 motion+=(min(1,hypot(a,b))-motion)*(1-exp(-dt*12));
 gait+=dt*motion*speed*2.23;
 let nz=clamp(z+mz*speed*dt,-16.55,30),nx=x+mx*speed*dt;
 if(id===8)nz+=max(0,sin(t*1.7))*dt*1.7;
 if(id===4&&sin(t*1.7)>.54&&nz>z&&Math.floor((z+16)/7)!==Math.floor((nz+16)/7)){nz=z;say('La garganta se cierra. Espera el silencio.')}
 if(id===5&&torch&&nz>5&&z<=5){nz=4.99;if(t>wasDark){say('La viuda ve tu farol.');wasDark=t+2}}
 nz=clamp(nz,-16.55,30);
 const middle=path(id,nz),w=width(id)-.24;
 if(id===9&&abs(nx-middle)>w+.04&&jump<.22){nz=-13;nx=path(id,nz);say('El ácido te devuelve al muelle.')}
 else nx=clamp(nx,middle-w,middle+w);
 const free=(u,v)=>abs(u-path(id,v))<=w+.001&&!room.obstacles.some(([a,b,r])=>hypot(a-u,b-v)<r+.24);
 if(free(nx,nz)){x=nx;z=nz}
 else if(free(x,nz))z=nz;
 else if(free(nx,z))x=nx;
 velocity-=dt*14;jump=max(0,jump+velocity*dt);if(jump===0)velocity=0;
 y+=(height(id,x,z)-y)*(1-exp(-dt*18));
}
function frame(now){
 const dt=min(.05,max(0,(now-last)*.001));last=now;
 if(!panel.hidden||!render||door.open||document.hidden)return;
 t+=dt;walk(dt);
 if(id===13&&!flags.won&&beat!==Math.floor(t*.69-.18)){
  beat=Math.floor(t*.69-.18);strike(88,.31,.12);strike(73,.37,.096,.27)
 }
 const swim=y<room.level-.55;
 const hero=[x,y+jump,z],body=wanderer(x,y+jump,z,face,gait,motion,torch,swim);
 interact(body);
 const d=distance*(innerWidth<innerHeight?1.28:1);
 let l=d;
 const f=[sin(az)*cos(pitch),sin(pitch),cos(az)*cos(pitch)],r=[cos(az),0,-sin(az)],u=[-sin(az)*sin(pitch),cos(pitch),-cos(az)*sin(pitch)];
 for(let j=.9;j<=d;j+=.23){
  let a=x-j*f[0],b=z-j*f[2];
  if(abs(a)>({5:8,11:3.45,6:6,8:6,10:6,4:5.4}[id]||14)||id===11&&b>-3.3&&a< -2.6||id===5&&hypot(5.7-a,-3-b)<1.26){l=j-.1;break}
 }
 const eye=[x-l*f[0],max(y+1.16+min(l*.204,1.47)+jump*.7-l*f[1],y+1.26,room.level+.62),z-l*f[2]];
 render.frame({eye,f,r,u},hero,t,body,torch);
}
function animate(now){frame(now);requestAnimationFrame(animate)}
function resize(){
 const d=min(1.45,devicePixelRatio||1,Math.sqrt(1700000/(innerWidth*innerHeight)));
 canvas.width=round(innerWidth*d);canvas.height=round(innerHeight*d)
}
const round=Math.round;
resize();window.addEventListener('resize',resize);
load(clamp(parseInt(args.get('zona'),10)||3,1,13));
if(offline||args.has('mapa')||!render)openMap();
if(!render)closeMap();
requestAnimationFrame(animate);
