import {plus,times,normal,cross,dot} from './steps.js';
import {Pilot,tricks,night,limit,mix,unit} from './pilot.js';
import {pick,Climber} from './grip.js';
import {skinRenderer} from './rider.js';

const $=id=>document.getElementById(id);
const {sin,cos}=Math;
export function studio(canvas,action,orbit,scale){
 const keys=new Set(),climber=new Climber(),sky=night($('mist'));
 let pilot,manual=false,actor,loading,last,near=false,choosing=false,notice='',expiry=0;
 let chase,previous,view;
 function tip(text,duration=2800){notice=text;expiry=performance.now()+duration}
 function loadMage(){
   if(actor||loading)return;
   loading=true;
   let file=window.HD_FILES?.['mage/maga.glb'];
   if(!file&&parent!==window)try{file=parent.HD_FILES?.['mage/maga.glb']}catch{}
   fetch(file||'./mage/maga.glb').then(r=>{
     if(!r.ok)throw Error('Maga '+r.status);
     return r.arrayBuffer();
   }).then(bytes=>{
     actor=skinRenderer(canvas.getContext('webgl2'),new Uint8Array(bytes));
   }).catch(err=>{console.error(err);tip('No se pudo cargar la maga. Pulsa ⌂ para reintentar.',10000)}).finally(()=>loading=false);
 }
 function setView(close){
   near=close;choosing=false;orbit();chase=null;
   $('follow').textContent=near?'Ver polilla':'Ver maga';
   $('relocate').setAttribute('aria-pressed','false');
 }
 function enter(mode){
   manual=mode===5;
   keys.clear();pilot=manual||mode===1?new Pilot(!manual):null;
   $('mist').hidden=!manual;$('flightDeck').hidden=!manual;
   $('autoMove').hidden=mode!==1;
   document.body.classList.toggle('manual',manual);
   if(manual){
     setView(false);actor?.reset();loadMage();climber.attach(null);
     previous=null;last=null;
     tip('Toca cualquier parte de la polilla para sujetarte. Arrastra para girar.',5200);
   }
 }
 function launch(){
   if($('pause').textContent==='▶')$('pause').click();
   pilot.toggle();
   if(!pilot.takeoff)tip('Descendiendo · La maga conserva el agarre');
 }
 function command(name){
   pilot.command(name);
   if($('pause').textContent==='▶')$('pause').click();
 }
 for(const id of ['move','autoMove']){
   const menu=$(id);
   menu.add(new Option('Maniobras…',''));
   for(const [key,label] of Object.entries(tricks))menu.add(new Option(label,key));
   menu.onchange=()=>{if(menu.value)command(menu.value);menu.selectedIndex=0;menu.blur()};
 }
 $('go').onclick=()=>{if($('pause').textContent==='▶')$('pause').click();action(5)};
 $('take').onclick=launch;
 $('loop').onclick=()=>command('loop');$('flip').onclick=()=>command('invert');
 $('follow').onclick=()=>setView(!near);
 $('quit').onclick=()=>action(4);
 $('hold').onclick=()=>$('pause').click();
 $('more').onclick=()=>scale(.8);$('less').onclick=()=>scale(1.25);
 $('home').onclick=()=>{climber.attach(null);actor?.reset();setView(true);loadMage()};
 $('relocate').onclick=()=>{
   if(choosing){setView(false);return}
   if(near)setView(false);
   choosing=true;$('relocate').setAttribute('aria-pressed','true');
   tip('Toca un mechón, un ala, una pata o una antena.',7000);
 };
 for(const b of document.querySelectorAll('[data-key]')){
   const code=b.dataset.key;
   b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(code);b.classList.add('held')};
   b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{keys.delete(code);b.classList.remove('held')};
 }
 const clear=()=>{keys.clear();for(const b of document.querySelectorAll('.held'))b.classList.remove('held')};
 window.addEventListener('blur',clear);
 window.addEventListener('keyup',e=>keys.delete(e.code));
 function key(e){
   if(!manual)return false;
   if(e.target.tagName==='SELECT'&&e.code!=='Escape')return true;
   if(e.code==='Escape'){action(4);return true}
   const toggles={Space:launch,KeyC:()=>$('follow').click(),KeyL:()=>$('loop').click(),KeyI:()=>$('flip').click(),KeyP:()=>$('hold').click()};
   if(toggles[e.code]){e.preventDefault();if(!e.repeat)toggles[e.code]();return true}
   if(/^(Arrow|Key[WASDQE]|Shift)/.test(e.code)){e.preventDefault();keys.add(e.code)}
   return true;
 }
 const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
 function advance(dt){
   if(!pilot)return;
   const input={turn:axis('KeyA','KeyD'),pitch:axis('KeyW','KeyS')*.89,bank:axis('KeyQ','KeyE'),boost:keys.has('ShiftLeft')||keys.has('ShiftRight')};
   for(let left=dt;left>0;){
     const step=Math.min(1/90,left);pilot.step(step,input);left-=step;
   }
   if(pilot.air==null)pilot.step(0,input);
 }
 function tap(e){
   if(!manual||!last)return;
   const r=canvas.getBoundingClientRect();
   const g=pick(last,view,2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
   if(!g){tip('Toca directamente la superficie de la polilla.');return}
   climber.attach(g);actor?.reset();setView(true);tip('Agarre fijado · Arrastra para girar la cámara');
 }
 function camera(cam,scene,dt,yaw,elev,zoom,paused){
   if(!pilot)return;
   const B=pilot.basis;
   const angle=pilot.cameraYaw+(manual?1.04+pilot.air*1.79:.47)+yaw;
   const pitch=limit((manual?.33:.54)+elev,-1.52,1.52);
   let eye=B.local([sin(angle)*cos(pitch),sin(pitch),cos(angle)*cos(pitch)]);
   let right=B.local([cos(angle),0,-sin(angle)]);
   let up=normal(cross(eye,right));
   if(!manual){
     Object.assign(cam,{eye,right,up});return;
   }
   const air=pilot.air;
   cam.radius=zoom*Math.max(48+18*air,(59+42*air)/cam.aspect);
   cam.focus=[0,8*(1-air),-13+10*air];
   last=scene;
   const grab=climber.step(scene,dt,axis('ArrowRight','ArrowLeft'),axis('ArrowUp','ArrowDown'),previous||{right,up});
   const rider=actor?.pose(grab,pilot,dt,scene.clock);
   if(near){
     const N=grab.n;
     // Keep the close camera on the exposed side of the attachment.
     const target=unit(plus(N,[0,.14,.21]),N);
     chase=chase?unit(mix(chase,target,1-Math.exp(-dt*6)),target):target;
     const a=Math.atan2(chase[0],chase[2])+yaw,b=limit(Math.asin(limit(chase[1],-1,1))+elev,-1.54,1.54);
     eye=[sin(a)*cos(b),sin(b),cos(a)*cos(b)];
     right=[cos(a),0,-sin(a)];up=normal(cross(eye,right));
     cam.radius=zoom*Math.max(10.8,12.5/cam.aspect);
     const grip=grab.other?mix(grab.p,grab.other,grab.k):grab.p;
     cam.focus=rider?mix(grip,rider.center,.85):grip;
   }
   Object.assign(cam,{eye,right,up});
   previous={right,up};view=cam;sky(pilot,cam,near);
   const flight=pilot.maneuver?.name;
   const label=flight?tricks[flight]:air===0?'Posada':air<1?(pilot.takeoff?'Despegando':'Aterrizando'):pilot.inverted?'Boca arriba':'Vuelo libre';
   const part=['Cuerpo','Ala anterior','Ala posterior','Pelaje','Cabeza','Antena','Cabeza','Pelaje','Pata'][grab.id];
   $('instruments').textContent=label+'  ·  '+(pilot.position[1]*.1).toFixed(1).replace('.',',')+' km  ·  '+(pilot.speed*.1).toFixed(1).replace('.',',')+' km/s';
   $('status').textContent=(rider?part+' · '+(grab.other?'Trepando':grab.side<0?'Mano derecha':'Mano izquierda'):'Cargando maga…');
   $('take').textContent=pilot.takeoff?'Aterrizar':'Despegar';
   $('hold').textContent=paused?'Seguir':'Pausa';
   $('flip').textContent=pilot.inverted?'Enderezar':'Invertir';
   $('tips').textContent=performance.now()<expiry?notice:climber.blocked?'Sin pelo al alcance · Toca otro punto o pulsa ⌂':climber.to?'Cambiando de mano · '+climber.count+' pasos':
     'WASD volar · Q/E inclinar · Mayús acelerar · Flechas trepar · C cámara';
   return rider;
 }
 return {enter,advance,key,tap,camera,get pilot(){return pilot},paint:(cam,pose)=>{if(pose)actor.draw(cam,pose.matrices)}};
}
