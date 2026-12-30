import {lightModel} from './islandView.js';
import {software} from './software.js';
import {arsenal} from './battle.js';
import {preview} from '../audio/bank.js';
import {animal as playSpecies,attackSound} from '../audio/fauna.js';
import {beginAttack,attackStep,techniques} from '../fauna/attacks.js';
import {patrol} from './residents.js';
import {streetMap} from './footing.js';
import {escort,orbit,wound,lifeCycle} from './escort.js';
import {species} from '../fauna/species.js';
import {fleet} from './vehicles.js';
import {worldScale} from '../fauna/species.js';
import {leviatham} from './motion.js';
import {renderer} from './render.js';
import {islandEnabled} from './island.js';
import {bodyOnly,build,add,sub,unit,cross,mul} from './geometry.js';
import {deck} from './body.js';
import {loadDorsal} from './dorsal.js';
// Station, transverse offset, radius, elevation, yaw and chart altitude.
const landmarks=[
 ['Londres · AccuCities',4380,0,5290,.89,-.30,1160],
 ['The Shard',5350,970,1720,.42,-.57,1490],
 ['Tate Modern',3190,-35,1380,.56,.48,1190],
 ['London Bridge',5092,0,1020,.42,.93,1214],
 ['Támesis y lago',5790,-50,7630,.93,-.41,1120],
 ['Lago de los ecos',7370,-65,2980,.88,-.33,965],
 ['Bosque de luto',8850,420,1100,.59,.43,1025],
 ['Cabecera del río',1440,-63,2020,.81,.14,1320],
 ['Cascada · salto',12340,0,570,.53,1.05,417],
 ['Cascada · desembocadura',12220,0,1140,.77,-.2,480],
 ['Fuente del lago',6910,-120,299,.34,-.77,991],
 ['Orilla del lago',7240,855,283,.49,-.14,1038],
 ['Pradera alpina',9520,450,461,.33,-.34,950],
 ['Paseo del Támesis',5305,-274,147,.35,-.52,1149],
 ['Calle de las tiendas',5285,-280,57,.17,.28,1138],
 ['Reloj del puente',5062,156,172,.17,2.93,1228],
 ['Autobús de dos pisos',5095,42,60,.18,-.59,1157],
 ['Torre en espiral',4587,-983,590,.26,-.76,1390]
];
const trackTypes=[0,1,2,3,5,6,7,8];
const vehicleViews=new Map([[16,4]]);
for(const type of trackTypes){
 vehicleViews.set(landmarks.length,type);
 landmarks.push([fleet[type].name,5092,0,31,.26,-.72,1153]);
}
landmarks.push(['Tráfico · London Bridge',5092,0,151,.78,-.38,1154]);
let floor,obstacle,traffic,tracked,followType;
// Pivot toward the direction of travel if a facade or bridge portal would
// occlude the vehicle. Return to the chosen orbit once the street opens up.
function clearYaw(car,r){
 const length=r*cos(elev),h=car.y+car.spec.h*.53;
 for(let i=0;i<=12;i++){
   const a=yaw-(yaw-Math.round(yaw/Math.PI)*Math.PI)*i/12;
   const u=sin(car.yaw+a),v=cos(car.yaw+a);
   let clear=true;
   for(let t=2;t<=Math.min(240,length)+2;t+=2){
     if(obstacle(car.x+t*u,h+t*Math.tan(elev),car.z+t*v)){clear=false;break}
   }
   if(clear)return a;
 }
 return yaw;
}
function targetCar(){
 if(followType==null)return;
 if(tracked&&traffic.cars.includes(tracked))return tracked;
 tracked=traffic.cars.filter(c=>c.type===followType&&c.state==='road').sort((a,b)=>{
   const rank=c=>Math.hypot(c.x-5092,c.z);
   return rank(a)-rank(b);
 })[0];
 return tracked;
}
const width=x=>Math.min(1930,Math.max(180,(13100-x)*.25));

const $=id=>document.getElementById(id),canvas=document.querySelector('canvas');
if(parent!==window)$('live').onclick=e=>{e.preventDefault();parent.postMessage({trackLeviatham:true},'*')};
else if(location.protocol==='file:')$('live').hidden=true;
const sim=leviatham(),{cos,sin}=Math,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
sim.escort=escort().filter(a=>islandEnabled||!a.resident);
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
let lift, tissueY=95,playing=true,yaw=-.56,elev=.47,distance=1,station=6870,across=0,city=false,eyeView=false,dirty=true;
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
 const car=targetCar();
 if(car){
   station=car.x;across=car.z;
   const free=car.state!=='road';
   const vertical=free?[0,1,0]:car.up;
   const right=unit(cross(vertical,car.forward)),forward=cross(right,vertical);
   const r=distance*Math.max(1,1.1/aspect)*(free?1.55:1);
   const aim=add(car.pos,vertical,car.spec.h*.53-r*.027);
   const a=free?yaw:clearYaw(car,r);
   const dir=add(mul(add(mul(right,sin(a)),forward,cos(a)),cos(elev)),vertical,sin(elev));
   $('along').value=station;
   return {eye:add(aim,dir,r),aim,vertical,zoom,station,opacity:Math.max(0,+$('skin').value),cut:0};
 }
 const {X,Y,Z,p}=sim.at(station);
 let vertical=[0,1,0],a=unit(sub(sim.at(14400).p,sim.at(0).p)),b=unit(cross(a,vertical));
 let aim=sim.at(6800).p;
 a=unit(cross(vertical,b));
 const scale=Math.min(2.12,Math.max(.96,1.12/aspect));
 let radius=distance*scale;
 if(followType!=null){
   radius=340*scale;
   aim=add(add(p,Y,1150),Z,across);vertical=Y;
 }else if(city||eyeView){
   a=X;b=Z;vertical=Y;
   aim=add(add(p,Y,eyeView?tissueY:(lift??((floor(station,across)??deck(station))+Math.min(347,distance*.145)))),Z,across);
 }else radius=distance*Math.max(17600+Math.abs(sim.at(14400).p[1]-sim.at(0).p[1])*.77,20300/aspect);
 const dir=add(mul(add(mul(a,sin(yaw)),b,cos(yaw)),cos(elev)),vertical,sin(elev));
 // Lift the subject slightly in portrait to clear the controls.
 aim=add(aim,vertical,-radius*zoom*(aspect<.85?.124:.096));
 const skin=Number($('skin').value);
 return {opacity:Math.max(0,skin),cut:skin<0?-skin:0,eye:add(aim,dir,radius),aim,vertical,zoom,station};
}
function focus(i){
 spirit=i<=-10?sim.escort.find(a=>a.index===-10-i):null;listAttacks();
 $('disperse').hidden=!spirit;$('skin').hidden=!!spirit;
 followType=vehicleViews.get(i);tracked=null;
 city=i>=0;eyeView=i===-2||i<=-4;
 $('skin').value=(i===-4||i===-5)?'-1':eyeView?'.84':'.46';
 tissueY=95;lift=undefined;
 if(spirit){distance=spirit.size*1.98;yaw=.43;elev=.24;station=orbit(spirit,sim.spine,sim.time).x}
 else if(city){
   [,station,across,distance,elev,yaw,lift]=landmarks[i];
   if(followType!=null){distance=fleet[followType].l*1.91;yaw=-.73;elev=.24}
 }else if(i===-4){station=4560;tissueY=-36;distance=3640;across=0;yaw=-.23;elev=-.19}
 else if(i===-5){station=7670;tissueY=-36;distance=4130;across=0;yaw=.16;elev=-.27}
 else if(i===-6){station=2920;tissueY=-107;distance=7420;across=0;yaw=-.61;elev=-.72}
 else if(eyeView){station=2580;distance=1590;across=1450;yaw=-.55;elev=.02}
 else{station=6870;yaw=-.56;elev=.47;distance=1;across=0}
 $('along').value=station;$('place').value=i;dirty=true;
}
$('skin').onchange=()=>{
 const value=$('skin').value;
 if(Number(value)<0&&(city||eyeView&&station===2580)){focus(-1);$('skin').value=value}
 dirty=true;
};
if(islandEnabled)landmarks.forEach(([name],i)=>$('place').add(new Option(name,i)));
$('place').add(new Option(islandEnabled?'Recorrido por Londres':'Recorrer el lomo',-3));
if(!islandEnabled){
 $('along').setAttribute('aria-label','Recorrer el lomo');
 for(const a of document.querySelectorAll('.title .source'))a.hidden=true;
}
const shoal=document.createElement('optgroup');shoal.label='Escolta fantasmal';
for(const a of sim.escort)shoal.append(new Option('Ánima · '+species[a.kind].name,-10-a.index));
$('place').append(shoal);
$('place').onchange=()=>{const i=+$('place').value;if(i===-3)$('along').oninput();else focus(i)};
$('along').oninput=()=>{
 spirit=null;listAttacks();$('disperse').hidden=true;$('skin').hidden=false;followType=tracked=null;
 if(!city){$('skin').value='.84';elev=.58;yaw=.32;distance=1500}
 lift=undefined;station=+$('along').value;across=0;city=true;eyeView=false;dirty=true;$('place').value=-3;
};
function zoom(k){distance=clamp(distance*k,spirit?spirit.size*.64:followType!=null?fleet[followType].l*.87:city||eyeView?12:.22,city||eyeView?9700:2.3);dirty=true}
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
 if(mode==='Dive'&&!city){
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
 spirit=null;listAttacks();followType=tracked=null;
 lift=undefined;const k=distance*.0015;
 station=clamp(station-k*(dx*cos(yaw)+dy*sin(yaw)),550,12350);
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
if(parent!==window)$('switchMoth').onclick=e=>{e.preventDefault();parent.postMessage({bossPage:'moth'},'*')};
if(parent!==window)$('exit').onclick=e=>{e.preventDefault();parent.postMessage({closeMage:true},'*')};
if(location.protocol==='file:'&&parent===window)$('exit').hidden=true;
new ResizeObserver(()=>dirty=true).observe(canvas);
const options=new URLSearchParams(location.search);
const soft=options.get('cpu')==='1'||!canvas.getContext('webgl2',{alpha:false,antialias:false});
let restarting=false;
function recover(){
 if(restarting)return;
 restarting=true;
 const u=new URL(location.href);
 u.searchParams.set('cpu','1');
 location.replace(u.href);
}
if(!soft&&location.protocol.startsWith('http'))canvas.addEventListener('webglcontextlost',recover,{once:true});
async function start(){
 try{
 let model,draw,streets;
 if(soft){
   model=await lightModel();
   sim.escort=[];shoal.remove();
   for(const opt of [...$('place').options])if(+opt.value>=0)opt.remove();
   floor=deck;traffic={cars:[]};
   draw=software(canvas,model);
 }else{
   if(!islandEnabled){
     model=bodyOnly();floor=deck;traffic={cars:[]};
   }else{
     model=build(await loadDorsal());
     streets=streetMap(model);
     for(const a of sim.escort)if(a.resident)patrol(a,streets,0,0);
     floor=model.floor;obstacle=model.city.obstacle;
   }
   draw=renderer(canvas,model);
   if(islandEnabled)traffic=model.traffic;
 }
 let last=0,active;
 function frame(t){
   if(soft&&playing&&!dirty&&t-last<40){requestAnimationFrame(frame);return}
   const dt=last?Math.min(.105,(t-last)/1000):0;last=t;
   if(playing){
     const h=dt*Number($('speed').value);sim.step(h);
     if(spirit&&attackStep(spirit,h)){
       const wet=!spirit.resident&&sim.height+orbit(spirit,sim.spine,sim.time).pos[1]<0;
       attackSound(listenCreature(),species[spirit.kind],wet);
     }
   }
   if(playing||dirty){
     for(const a of sim.escort)if(a.resident&&playing)patrol(a,streets,sim.time,dt*Number($('speed').value));
     model.advance?.(playing?dt*Number($('speed').value):0,sim.spine);
     for(const a of sim.escort)if(!a.hp&&playing)lifeCycle(a,dt*Number($('speed').value),{});
     if(spirit){
       $('disperse').disabled=!spirit.hp;
       $('disperse').textContent=spirit.hp?'Disipar':spirit.mode==='forming'?'Renaciendo…':spirit.mode==='burst'?'Espuma…':'Retorno · '+Math.ceil(6+spirit.variation*3-spirit.age)+' s';
     }
     draw(sim,camera());dirty=false;
     $('altura').textContent=(sim.height/1000).toFixed(1).replace('.',',')+' km';
     const car=targetCar();
     const detail=spirit?(spirit.resident?'Londres · Guardia fantasmal':'Escolta fantasmal'):car?(car.state==='road'?Math.round(Math.max(0,car.speed)*3.6/worldScale)+' km/h':car.state==='fall'?'En caída':'Flotando'):
       followType!=null?'Esperando vía libre':$('place').value==='26'?traffic.cars.filter(c=>c.state==='road').length+' en circulación':'';
     $('stage').textContent=[names[sim.stage||sim.mode],detail,soft?'Vista ligera':''].filter(Boolean).join(' · ');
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
 }catch(e){
   if(!soft&&location.protocol.startsWith('http')){console.warn(e);recover();return}
   $('error').textContent=e.message||'No se pudo preparar la ballena.';
   console.error(e);
 }
}
start();
