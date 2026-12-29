import {build} from '../leviatham/geometry.js';
import {loadDorsal} from '../leviatham/dorsal.js';
import {Ink,chart} from './fluid.js';
import {SPH} from './sph.js';
import {initGPU} from './gpu.js';
import {makeRenderer} from './render.js';
const $=id=>document.getElementById(id),world=$('world');
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
async function run(){
 const scene=build(await loadDorsal());
 const map=chart(scene),render=makeRenderer(world,scene);
 let sim=new SPH(map),gpu=null;
 const engine=()=>$('engine').textContent=sim.sph?(gpu?'SPH · GPU':'SPH · CPU'):'INK';
 engine();
 // Verify a nontrivial step against the CPU solver on the user's adapter.
 // Keep the CPU live during compilation and only switch after a match.
 initGPU().then(async device=>{
   if(!device)return;
   const probe=new SPH({seed:map.seed.slice(0,3*384)});
   const values=await device.solve(probe,1/60);
   probe.solve(1/60);
   const fields=[probe.u,probe.v,probe.w,probe.turb];
   for(let k=0;k<values.length;k++){
     const ref=fields[k%4][k>>2];
     if(Math.abs(values[k]-ref)>.05+.002*Math.abs(ref))throw Error('WebGPU difiere de la referencia SPH');
   }
   gpu=device;engine();
 }).catch(error=>console.warn('SPH por CPU',error));
 const cam={grains:false};
 const presets=[
  [7030,0,0,-.47,.41,11000,16600],
  [5910,660,0,-.64,.78,7300,12300],
  [7390,965,-55,-.24,.54,2120,3190],
  [4300,1040,-50,-.28,.97,3650,4450],
  [11940,400,0,.76,.47,1930,2750]
 ];
 const views=[...document.querySelectorAll('nav button')];
 let nextWave=1.3;
 let paused=false,dirty=true,speed=1,current=1,focus=7330;
 function view(idx){
   current=idx;
   const [x,y,z,yaw,pitch,span,w]=presets[idx],portrait=innerWidth<innerHeight;
   Object.assign(cam,{x,y,z,yaw,pitch,span:Math.max(span,w*innerHeight/innerWidth)});
   if(portrait&&idx<2){
     cam.yaw=-1.18;cam.pitch=1.04;
     cam.span=Math.max(idx===0?22900:16100,(idx===0?9400:7000)*innerHeight/innerWidth);
   }
   focus=[7380,7240,7300,4880,11700][idx];
   views.forEach((b,i)=>b.setAttribute('aria-pressed',idx===i));dirty=true;
 }
 views.forEach((b,i)=>b.onclick=()=>view(i));view(1);
 function play(p){
   paused=!p;
   $('pause').setAttribute('aria-label',paused?'Continuar':'Pausar');
   $('pause').innerHTML=paused?'<svg viewBox="0 0 24 24"><path d="M6 4v16l14-8z" fill="currentColor"/></svg>':'<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" stroke-width="4"/></svg>';
 }
 function tilt(deg){
   sim.goal=deg*Math.PI/180;$('tilt').value=deg;
   $('flip').lastElementChild.textContent=Math.abs(deg)>100?'Volver':'Invertir';
   play(true);
 }
 $('pause').onclick=()=>play(paused);
 $('flip').onclick=()=>tilt(Math.abs(sim.goal)>1.75?0:sim.goal<0?-180:180);
 $('auto').onchange=()=>{nextWave=sim.time+.35};
 $('tilt').oninput=e=>tilt(+e.target.value);
 $('wave').onclick=()=>{
   if(!sim.n)return;
   if(sim.sph)sim.generation++;
   sim.wave(focus);nextWave=sim.time+7;play(true);dirty=true;
 };
 $('pour').onclick=()=>{if(sim.sph)sim.generation++;sim.pour(focus,current===3?10:0,current===4?165:310);play(true)};
 $('reset').onclick=()=>{nextWave=1.3;pending=0;sim.reset();tilt(0);dirty=true};
 for(const id of ['sph','ink'])$(id).onclick=()=>{
   if(!!sim.sph===(id==='sph'))return;
   if(sim.sph)sim.generation++;
   sim=id==='sph'?new SPH(map):new Ink(map);
   for(const key of ['wind','cohesion','energy'])sim[key]=+$(key).value/100;
   for(const option of ['sph','ink'])$(option).setAttribute('aria-pressed',option===id);
   $('extraStat').hidden=!sim.sph;
   nextWave=1.3;pending=0;tilt(0);dirty=true;engine();
 };
 for(let i of ['liquid','dots'])$(i).onclick=()=>{
   cam.grains=i==='dots';dirty=true;
   for(const b of ['liquid','dots'])$(b).setAttribute('aria-pressed',i===b);
 };
 const settings=document.querySelector('aside');
 function panel(open){settings.hidden=!open;$('config').setAttribute('aria-expanded',open)}
 $('config').onclick=()=>panel(settings.hidden);
 $('hide').onclick=()=>{panel(false);document.body.classList.toggle('clean')};
 for(const [k,id] of [['wind','wv'],['clarity','av'],['cohesion','cv'],['energy','tv'],['speed','sv']]){
   $(k).oninput=()=>{const v=+$(k).value;
     if(k==='clarity'){cam.clarity=v/100;dirty=true}
     else if(k==='speed')speed=v/100;
     else sim[k]=v/100;
     $(id).textContent=k==='speed'?speed.toLocaleString('es')+'×':v+' %';
   };$(k).oninput();
 }
 const zoom=f=>{cam.span=clamp(cam.span*f,450,39000);dirty=true};
 $('plus').onclick=()=>zoom(.77);$('minus').onclick=()=>zoom(1.3);
 world.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.0012))};
 const fingers=new Map(),gap=()=>{const [a,b]=fingers.values();return Math.hypot(a[0]-b[0],a[1]-b[1])};
 world.onpointerdown=e=>{world.setPointerCapture(e.pointerId);panel(false);fingers.set(e.pointerId,[e.clientX,e.clientY])};
 world.onpointermove=e=>{
   const old=fingers.get(e.pointerId);if(!old)return;
   const d=fingers.size===2?gap():0;
   fingers.set(e.pointerId,[e.clientX,e.clientY]);
   if(d>0){zoom(d/gap());return}
   cam.yaw-=(e.clientX-old[0])*.005;
   cam.pitch=clamp(cam.pitch+(e.clientY-old[1])*.005,-1.52,1.54);dirty=true;
 };
 world.onpointerup=world.onpointercancel=world.onlostpointercapture=e=>fingers.delete(e.pointerId);
 window.onresize=()=>view(current);
 window.onkeydown=e=>{
   if(e.target.matches('input,button'))return;
   const key=e.key.toLowerCase();
   if(key===' ')play(paused);
   if(key==='r')$('reset').click();if(key==='h')$('hide').click();if(key==='i')$('flip').click();
 };
 $('load').hidden=true;
 let then=performance.now(),pending=0,lastInfo=-1000;
 async function frame(now){
   if(!paused&&!document.hidden&&(sim.n||sim.whiteN||sim.goal!==sim.angle))pending+=Math.min(.16,(now-then)/1000)*speed;
   then=now;
   let steps=0;
   while(!paused&&pending>=1/60&&steps++<10){
     pending-=1/60;
     if(sim.time>=nextWave){
       if($('auto').checked&&Math.abs(sim.angle)<.17&&!sim.goal)sim.wave(focus);
       nextWave=sim.time+7;
     }
     if(sim.sph&&gpu){
       try{await sim.advance(1/60,gpu)}
       catch(error){console.warn('SPH por CPU',error);gpu=null;engine();sim.step(1/60)}
     }else sim.step(1/60);
     dirty=true;
   }
   pending=Math.min(.08,pending);
   if(dirty){render(sim,cam);dirty=false}
   if(now-lastInfo>90){
     lastInfo=now;
     for(const [k,n] of [['rest',sim.n-sim.air],['air',sim.air],['gone',sim.lost],['white',sim.whiteN||0]])$(k).textContent=n.toLocaleString('es-ES',{useGrouping:'always'});
     $('degrees').textContent=Math.round(sim.angle*180/Math.PI)+'°';
   }
   requestAnimationFrame(frame);
 }
 frame(then);
}
run().catch(e=>{$('load').hidden=false;$('load').textContent=e.message;console.error(e)});
