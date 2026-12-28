import {build,add,sub,unit,cross,mul} from './geometry.js';
import {deck} from './body.js';
import {landmarks,width} from './london.js';
import {leviatham} from './motion.js';
import {renderer} from './render.js';

const $=id=>document.getElementById(id),canvas=document.querySelector('canvas');
const sim=leviatham(),{cos,sin}=Math,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let playing=true,yaw=-.56,elev=.215,distance=1,station=6870,across=0,city=false,eyeView=false,dirty=true;
const names={Drift:'Vuelo libre',Left:'Viraje a la izquierda',Right:'Viraje a la derecha',Side:'De lado',Back:'Boca arriba',Space:'Ascenso orbital',Peaks:'Entre cumbres',dive:'Inmersión',rise:'Salto entre nubes',invert:'Giro dorsal',plunge:'Descenso invertido',right:'Recuperación'};
function camera(){
 const aspect=canvas.width/canvas.height,zoom=.39;
 const {X,Y,Z,p}=sim.at(station);
 let vertical=[0,1,0],a=unit(sub(sim.at(14400).p,sim.at(0).p)),b=unit(cross(a,vertical));
 let aim=sim.at(6800).p;
 a=unit(cross(vertical,b));
 const scale=Math.min(2.12,Math.max(.96,1.12/aspect));
 let radius=distance*scale;
 if(city||eyeView){
   a=X;b=Z;vertical=Y;
   aim=add(add(p,Y,eyeView?95:deck(station)+Math.min(347,distance*.145)),Z,across);
 }else radius=distance*Math.max(17600+Math.abs(sim.at(14400).p[1]-sim.at(0).p[1])*.77,20300/aspect);
 const dir=add(mul(add(mul(a,sin(yaw)),b,cos(yaw)),cos(elev)),vertical,sin(elev));
 // Lift the subject slightly in portrait to clear the controls.
 aim=add(aim,vertical,-radius*zoom*(aspect<.85?.124:.096));
 return {eye:add(aim,dir,radius),aim,vertical,zoom,station};
}
function focus(i){
 city=i>=0;eyeView=i===-2;
 if(city){
   [,station,across,distance]=landmarks[i];yaw=i===3?-.98:.28;elev=i===2?.19:i===1?.29:.46;
 }else if(eyeView){station=2150;distance=1770;across=1550;yaw=-.55;elev=.02}
 else{station=6870;yaw=-.56;elev=.215;distance=1;across=0}
 $('along').value=station;$('place').value=i;dirty=true;
}
landmarks.forEach(([name],i)=>$('place').add(new Option(name,i)));
$('place').add(new Option('Recorrido por Londres',-3));
$('place').onchange=()=>{const i=+$('place').value;if(i===-3)$('along').oninput();else focus(i)};
$('along').oninput=()=>{
 if(!city){elev=.58;yaw=.32;distance=1500}
 station=+$('along').value;across=0;city=true;eyeView=false;dirty=true;$('place').value=-3;
};
function zoom(k){distance=clamp(distance*k,city||eyeView?55:.22,city||eyeView?6500:2.3);dirty=true}
$('near').onclick=()=>zoom(.73);$('away').onclick=()=>zoom(1.37);
function play(on){
 playing=on;
 $('play').querySelector('path').setAttribute('d',on?'M9 5v14m6-14v14':'M7 5l11 7-11 7Z');
 $('play').ariaLabel=$('play').title=on?'Pausar':'Continuar';
}
$('play').onclick=()=>play(!playing);
function hide(on){document.querySelector('header').hidden=document.querySelector('footer').hidden=on;$('restore').hidden=!on;dirty=true}
$('hide').onclick=()=>hide(true);$('restore').onclick=()=>hide(false);
const buttons=[...document.querySelectorAll('nav button')];
for(const b of buttons)b.onclick=()=>{sim.command(b.dataset.mode);play(true)};
const points=new Map();
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,e)};
canvas.onlostpointercapture=e=>points.delete(e.pointerId);
canvas.oncontextmenu=e=>e.preventDefault();
const span=()=>{const [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y)};
function pan(dx,dy){
 const k=distance*.0015;
 station=clamp(station-k*(dx*cos(yaw)+dy*sin(yaw)),550,12100);
 across=clamp(across+k*(dx*sin(yaw)-dy*cos(yaw)),-width(station),width(station));
 $('along').value=station;$('place').value=-3;dirty=true;
}
canvas.onpointermove=e=>{
 const prev=points.get(e.pointerId);if(!prev)return;
 const dx=e.x-prev.x,dy=e.y-prev.y,old=points.size>1?span():0;
 points.set(e.pointerId,e);
 if(old){zoom(old/Math.max(1,span()));if(city)pan(dx*.5,dy*.5)}
 else if(city&&(e.buttons===2||e.shiftKey))pan(dx,dy);
 else{yaw-=dx*.008;elev=clamp(elev+dy*.008,city?.04:-1.54,1.54)}
 dirty=true;
};
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.0012))};
window.onkeydown=e=>{
 if(e.target.matches('input,select'))return;
 if(e.code==='Space'){e.preventDefault();play(!playing)}
 if(e.code==='KeyH')hide($('restore').hidden);
 if(e.key==='Escape'){hide(false);focus(-1)}
 if(city)pan((e.key==='a'?1:e.key==='d'?-1:0)*32,(e.key==='s'?1:e.key==='w'?-1:0)*32);
};
if(parent!==window)$('exit').onclick=e=>{e.preventDefault();parent.postMessage({closeMage:true},'*')};
if(location.protocol==='file:'&&parent===window)$('exit').hidden=true;
new ResizeObserver(()=>dirty=true).observe(canvas);
try{
 const model=build(),draw=renderer(canvas,model);
 let last=0,active;
 function frame(t){
   const dt=last?Math.min(.105,(t-last)/1000):0;last=t;
   if(playing)sim.step(dt*Number($('speed').value));
   if(playing||dirty){
     draw(sim,camera());dirty=false;
     $('altura').textContent=(sim.height/1000).toFixed(1).replace('.',',')+' km';
     $('stage').textContent=names[sim.stage||sim.mode];
     if(active!==sim.mode){
       active=sim.mode;
       for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.mode===active));
     }
   }
   requestAnimationFrame(frame);
 }
 frame(0);$('error').hidden=true;
}catch(e){$('error').textContent=e.message;console.error(e)}
