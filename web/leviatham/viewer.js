import {londonDeck} from './londonDeck.js';
import {dorsal,meadowPitch} from './voxelHull.js';
import {townEnabled,setTown,watchTown} from './townSwitch.js';
import {arsenal} from './battle.js';
import {preview} from '../audio/bank.js';
import {animal as playSpecies,attackSound} from '../audio/fauna.js';
import {beginAttack,attackStep,techniques} from '../fauna/attacks.js';
import {escort,orbit,wound,lifeCycle} from './escort.js';
import {species} from '../fauna/species.js';
import {leviatham} from './motion.js';
import {renderer} from './render.js';
import {build,add,sub,unit,cross,mul} from './geometry.js';
import {deck} from './body.js';
import {loadDorsal} from './wild.js';
// Station, transverse offset, radius, elevation, yaw and chart altitude.
const london=['Londres · calle mayor'];
const landmarks=[
 ['Valle del río',4380,0,5290,.89,-.30,1160],
 ['Cumbres del oeste',3810,735,1580,.54,-.57,1340],
 ['Río y lago',5790,-50,7630,.93,-.41,1120],
 ['Lago de los ecos',7370,-65,2980,.88,-.33,965],
 ['Laderas del este',8850,420,1100,.59,.43,1025],
 ['Cabecera del río',1440,-63,2020,.81,.14,1320],
 ['Cascada · salto',12340,0,570,.53,1.05,417],
 ['Cascada · desembocadura',12220,0,1140,.77,-.2,480],
 ['Surtidor del lago',6910,-120,299,.34,-.77,991],
 ['Orilla del lago',7240,855,283,.49,-.14,1038],
 ['Cresta alpina',9520,450,461,.33,-.34,950],
 london,
 ['Pradera del lomo',4256,886,23,.44,-.26,1297.6],
 ['Panorámica de las laderas',4256,886,283,.51,-.26,1325],
];
let floor,terrain;
const width=x=>Math.min(1930,Math.max(180,(13100-x)*.25));

const $=id=>document.getElementById(id),canvas=document.querySelector('canvas');
if(parent!==window)$('live').onclick=e=>{e.preventDefault();parent.postMessage({trackLeviatham:true},'*')};
else if(location.protocol==='file:')$('live').hidden=true;
const sim=leviatham(),{cos,sin}=Math,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
sim.escort=escort(false);
let spirit;
const listenCreature=preview(),hear=document.createElement('button');
 hear.textContent='Escuchar';$('speed').before(hear);
 hear.onclick=()=>{
   const b=listenCreature();
   if(b?.ready('demo',.7))playSpecies(b,spirit?species[spirit.kind]:{id:'leviatham',size:1000},1,0,!!spirit);
 };
 const strikes=document.createElement('select');
strikes.setAttribute('aria-label','Ataques');$('speed').before(strikes);
function listAttacks(){
 const names=spirit?techniques(species[spirit.kind]):arsenal.map(a=>a[1]);
 strikes.hidden=!spirit&&location.protocol==='file:'&&parent===window;
 strikes.replaceChildren(new Option('Ataques…'),...names.map(s=>new Option(s)));
}
listAttacks();
strikes.onchange=()=>{
 if(!strikes.selectedIndex)return;
 if(!spirit){
   const id=arsenal[strikes.selectedIndex-1][0];strikes.selectedIndex=0;
   if(parent!==window)parent.postMessage({leviathanPreview:id},location.origin==='null'?'*':location.origin);
   else location.assign('./?leviatham=1&ataque='+id);
   return;
 }
 beginAttack(spirit,species[spirit.kind],strikes.selectedIndex-1);listenCreature();
 strikes.selectedIndex=0;play(true);
};
let lift, tissueY=95,playing=true,yaw=-.56,elev=.47,distance=1,station=6870,across=0,overland=false,eyeView=false,dirty=true;
const names={runup:'Preparando el salto',takeoff:'Salto desde el agua',roll:'Giro dorsal',reentry:'Regreso al agua',splash:'Reinmersión',submerge:'Inmersión',surface:'Emergiendo',Dive:'Océano',Drift:'Vuelo libre',Left:'Viraje a la izquierda',Right:'Viraje a la derecha',Side:'De lado',Back:'Boca arriba',Space:'Ascenso orbital',Peaks:'Entre cumbres',dive:'Inmersión',rise:'Salto entre nubes',invert:'Giro dorsal',plunge:'Descenso invertido',right:'Recuperación'};
function camera(){
 const aspect=canvas.width/canvas.height,zoom=.39;
 if(spirit){
   const {pos,x}=orbit(spirit,sim.spine,sim.time);
   const {X,Y,Z}=sim.at(x);
   const radius=distance*Math.max(1,1.38/aspect);
   const dir=add(mul(add(mul(X,sin(yaw)),Z,cos(yaw)),cos(elev)),Y,sin(elev));
   const aim=add(pos,Y,spirit.resident?spirit.size*.25:-radius*.035);
   return {eye:add(aim,dir,radius),aim,vertical:Y,zoom,station:x,opacity:.46,cut:0};
 }

 const {X,Y,Z,p}=sim.at(station);
 let vertical=[0,1,0],a=unit(sub(sim.at(14400).p,sim.at(0).p)),b=unit(cross(a,vertical));
 let aim=sim.at(6800).p;
 a=unit(cross(vertical,b));
 const scale=Math.min(2.12,Math.max(.96,1.12/aspect));
 let radius=distance*scale,tilt=elev;
 if(overland||eyeView){
   a=X;b=Z;vertical=Y;
   const ground=terrain.elevation(station,across)||floor(station,across) || deck(station);
   const target=eyeView?tissueY:lift??(ground+Math.min(347,distance*.145));
   aim=add(add(p,Y,target),Z,across);
   if(overland)tilt=meadowPitch(terrain,station,target,across,yaw,elev,radius);
 }else radius=distance*Math.max(17600+Math.abs(sim.at(14400).p[1]-sim.at(0).p[1])*.77,20300/aspect);
 const dir=add(mul(add(mul(a,sin(yaw)),b,cos(yaw)),cos(tilt)),vertical,sin(tilt));
 // Lift the subject slightly in portrait to clear the controls.
 aim=add(aim,vertical,-radius*zoom*(aspect<.85?.124:.096));
 const skin=Number($('skin').value);
 return {opacity:Math.max(0,skin),cut:skin<0?-skin:0,eye:add(aim,dir,radius),aim,vertical,zoom,station,across};
}
function focus(i){
 spirit=i<=-10?sim.escort[-10-i]:null;listAttacks();
 $('town').hidden=!!spirit;$('disperse').hidden=!spirit;$('skin').hidden=!!spirit;

 overland=i>=0;eyeView=i===-2||i<=-4;
 $('skin').value=(i===-4||i===-5)?'-1':eyeView?'.84':'.46';
 tissueY=95;lift=undefined;
 if(spirit){distance=spirit.size*1.98;yaw=.43;elev=.24;station=orbit(spirit,sim.spine,sim.time).x}
 else if(overland){
   [,station,across,distance,elev,yaw,lift]=landmarks[i];

 }else if(i===-4){station=4560;tissueY=-36;distance=3640;across=0;yaw=-.23;elev=-.19}
 else if(i===-5){station=7670;tissueY=-36;distance=4130;across=0;yaw=.16;elev=-.27}
 else if(i===-6){station=2920;tissueY=-107;distance=7420;across=0;yaw=-.61;elev=-.72}
 else if(eyeView){station=2580;distance=1590;across=1450;yaw=-.55;elev=.02}
 else{station=6870;yaw=-.56;elev=.47;distance=1;across=0}
 $('along').value=station;$('place').value=i;dirty=true;
}
$('town').onclick=()=>setTown(!townEnabled);
watchTown(on=>{
 $('town').setAttribute('aria-pressed',String(on));
 $('town').textContent=on?'Edificios ✓':'Edificios ✕';
 $('town').title=(on?'Desactivar':'Activar')+' Londres también en el mundo';
 dirty=true;
});
$('skin').onchange=()=>{
 const value=$('skin').value;
 if(Number(value)<0&&(overland||eyeView&&station===2580)){focus(-1);$('skin').value=value}
 dirty=true;
};
landmarks.forEach(([name],i)=>$('place').add(new Option(name,i)));
$('place').add(new Option('Recorrido por el lomo',-3));
const shoal=document.createElement('optgroup');shoal.label='Escolta fantasmal';
for(const a of sim.escort)shoal.append(new Option('Ánima · '+species[a.kind].name,-10-a.index));
$('place').append(shoal);
$('place').onchange=()=>{const i=+$('place').value;if(i===-3)$('along').oninput();else focus(i)};
$('along').oninput=()=>{
 spirit=null;listAttacks();$('town').hidden=false;$('disperse').hidden=true;$('skin').hidden=false;
 if(!overland){$('skin').value='.84';elev=.58;yaw=.32;distance=1500}
 lift=undefined;station=+$('along').value;across=0;overland=true;eyeView=false;dirty=true;$('place').value=-3;
};
function zoom(k){distance=clamp(distance*k,spirit?spirit.size*.64:overland||eyeView?12:.22,overland||eyeView?9700:2.3);dirty=true}
$('near').onclick=()=>zoom(.73);$('away').onclick=()=>zoom(1.37);
function play(on){
 playing=on;
 $('play').querySelector('path').setAttribute('d',on?'M9 5v14m6-14v14':'M7 5l11 7-11 7Z');
 $('play').ariaLabel=$('play').title=on?'Pausar':'Continuar';
}
$('play').onclick=()=>play(!playing);
$('disperse').onclick=()=>{if(spirit&&wound(spirit,1))play(true)};
function hide(on){document.querySelector('header').hidden=document.querySelector('footer').hidden=on;$('restore').hidden=!on;dirty=true}
$('hide').onclick=()=>hide(true);$('restore').onclick=()=>hide(false);
const buttons=[...document.querySelectorAll('nav button')];
function maneuver(mode){
 if(mode==='Dive'&&!overland){
   focus(-1);yaw=-.19;elev=.32;
 }
 sim.command(mode);play(true);
}
for(const b of buttons)b.onclick=()=>maneuver(b.dataset.mode);
const points=new Map();
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,e)};
canvas.onlostpointercapture=e=>points.delete(e.pointerId);
canvas.oncontextmenu=e=>e.preventDefault();
const span=()=>{const [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y)};
function pan(dx,dy){
 spirit=null;listAttacks();
 lift=undefined;const k=distance*.0015;
 station=clamp(station-k*(dx*cos(yaw)+dy*sin(yaw)),550,12350);
 across=clamp(across+k*(dx*sin(yaw)-dy*cos(yaw)),-width(station),width(station));
 $('along').value=station;$('place').value=-3;dirty=true;
}
canvas.onpointermove=e=>{
 const prev=points.get(e.pointerId);if(!prev)return;
 const dx=e.x-prev.x,dy=e.y-prev.y,old=points.size>1?span():0;
 points.set(e.pointerId,e);
 if(old){zoom(old/Math.max(1,span()));if(overland)pan(dx*.5,dy*.5)}
 else if(overland&&(e.buttons===2||e.shiftKey))pan(dx,dy);
 else{yaw-=dx*.008;elev=clamp(elev+dy*.008,overland?.04:-1.54,1.54)}
 dirty=true;
};
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.0012))};
window.onkeydown=e=>{
 if(e.target.matches('input,select'))return;
 if(e.code==='Space'){e.preventDefault();play(!playing)}
 if(e.code==='KeyH')hide($('restore').hidden);
 if(e.key==='Escape'){hide(false);focus(-1)}
 if(overland)pan((e.key==='a'?1:e.key==='d'?-1:0)*32,(e.key==='s'?1:e.key==='w'?-1:0)*32);
};
if(parent!==window)$('switchMoth').onclick=e=>{e.preventDefault();parent.postMessage({bossPage:'moth'},'*')};
if(parent!==window)$('exit').onclick=e=>{e.preventDefault();parent.postMessage({closeMage:true},'*')};
if(location.protocol==='file:'&&parent===window)$('exit').hidden=true;
new ResizeObserver(()=>dirty=true).observe(canvas);
async function start(){
 try{
 const model=build(await loadDorsal());
 terrain=dorsal(model);
 const {towns,spawn,portals}=londonDeck(terrain);
 const {x,y,z}=spawn;
 london.push(x,z,115,.44,-1.39,y+9);
 const visit=(label,...coords)=>{
   const i=landmarks.push([label,...coords])-1;
   $('place').add(new Option(label,i));
 };
 const west=towns.find(t=>t.icon==='westminster');
 if(west)visit('Westminster · Big Ben',west.x,west.z-15,334,.25,.45,west.y+107);
 visit('Londres · a pie',x,z,13,.015,-1.51,y+3.05);
 const plaza=spawn.squares[0];
 if(plaza)visit('Londres · plaza',plaza.x,plaza.z,36,.19,plaza.side>0?Math.PI:0,y+6);
 visit('Londres · vista del barrio',x,z,394,1.12,-.2,y+6);
 floor=model.floor;
 const wheel=towns.find(t=>t.wheel);
 if(wheel)visit('South Bank · London Eye',wheel.x,wheel.z+96,358,.18,.45,wheel.y+120);
 if(portals.length===2){
   const [a]=portals;
   visit('Tower Bridge',a.x,a.z-22,49,.078,0,a.y+9);
 }
 const draw=renderer(canvas,model);
 let last=0,active;
 function frame(t){
   const dt=last?Math.min(.105,(t-last)/1000):0;last=t;
   if(playing){
     const h=dt*Number($('speed').value);sim.step(h);
     if(spirit&&attackStep(spirit,h)){
       const wet=!spirit.resident&&sim.height+orbit(spirit,sim.spine,sim.time).pos[1]<0;
       attackSound(listenCreature(),species[spirit.kind],wet);
     }
   }
   if(playing||dirty){

     model.advance(playing?dt*Number($('speed').value):0,sim.spine);
     for(const a of sim.escort)if(!a.hp&&playing)lifeCycle(a,dt*Number($('speed').value),{});
     if(spirit){
       $('disperse').disabled=!spirit.hp;
       $('disperse').textContent=spirit.hp?'Disipar':spirit.mode==='forming'?'Renaciendo…':spirit.mode==='burst'?'Espuma…':'Retorno · '+Math.ceil(6+spirit.variation*3-spirit.age)+' s';
     }
     dirty=draw(sim,camera(),dt);
     $('altura').textContent=(sim.height/1000).toFixed(1).replace('.',',')+' km';
     const detail=spirit?'Escolta fantasmal':'';
     $('stage').textContent=[names[sim.stage||sim.mode],detail].filter(Boolean).join(' · ');
     if(active!==sim.mode){
       active=sim.mode;
       const leap=buttons.find(b=>b.dataset.mode==='Breach');
       leap.textContent=sim.mode==='Dive'?'Salto marino':'Salto';
       for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.mode===active));
     }
   }
   requestAnimationFrame(frame);
 }
 const view=new URLSearchParams(location.search).get('view');
 if(view&&[...$('place').options].some(o=>o.value===view)&&view!=='-3')focus(Number(view));
 if(new URLSearchParams(location.search).has('dive'))maneuver('Dive');
 frame(0);$('error').hidden=true;
}catch(e){$('error').textContent=e.message;console.error(e)}
}
start();
