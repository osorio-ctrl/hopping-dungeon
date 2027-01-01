import {atlasData} from '../leviatham/v7/read.js';
import {crownPlan} from '../leviatham/v7/crownPlan.js';
import {census,agenda} from './program.js';
import {actor} from './actor.js';
import {studio} from './render.js';
import {software} from '../mage/software.js';
import {W,H} from '../mage/face.js';
function fallback(){
  const ink=new Uint8Array(W*H*4);
  let render,c;
  return {load(bytes,m){
    c=m.c;render=software(canvas,bytes,m.rig.data,m.rig.offset,ink);
  },draw(p,angle,pitch,unit,center){
    ink.set(p.pixels);
    render(p.skin,center.map(v=>v/c.height),Math.cos(angle),Math.sin(angle),Math.cos(pitch),Math.sin(pitch),
      unit*c.height,n=>n==='Errante'||n==='Atuendo');
  }};
}

const $=id=>document.getElementById(id),canvas=document.querySelector('canvas');
const status=$('status'),act=$('activity'),day=$('day'),pick=$('pick');
const fail=e=>{status.hidden=false;status.textContent=e.message||String(e);console.error(e)};
$('back').onclick=()=>parent!==window?parent.postMessage({closeMage:true},location.origin):location.assign('./');
window.onkeydown=e=>{if(e.key==='Escape')$('back').click()};
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const options=(el,list)=>el.replaceChildren(...list.map(s=>new Option(s,s)));
options(day,['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado']);
day.selectedIndex=1;
let people,places,filtered,c,model,gpu,worker,waiting=false,queued,paused=false,portrait=false;
let angle=-.27,pitch=.065,zoom=1,goal=0,wind=2,frame;
async function start(){
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:true});
  gpu=gl?studio(gl):fallback();
  const res=await fetch('./leviatham/v7/atlas.html');
  if(!res.ok)throw Error('No se pudo leer el atlas V7');
  const plots=await atlasData(await res.text(),true);
  const cities=[plots,crownPlan().plots];
  worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
  worker.onerror=fail;
  worker.onmessage=({data})=>{
    waiting=false;
    if(queued){const next=queued;queued=null;request(next);return}
    if(data.error){fail(data.error);return}
    try{
      model=actor(data.bytes,c);gpu.load(data.bytes,model);frame=null;
      status.hidden=true;
    }catch(e){fail(e)}
  };
  $('area').onchange=()=>{
    const plots=cities[$('area').selectedIndex];
    people=census(plots);places=new Map(plots.map(p=>[p.id,p.use]));
    options($('group'),['Todos',...new Set(people.map(p=>p.kind)),'Con gafas','Infancia','Mayores']);
    $('find').value='';
    for(const p of people)p.search=norm([p.name,p.role,p.home,p.job,p.visit,p.parish,p.guest,places.get(p.job),places.get(p.home),places.get(p.visit),p.parish?'creyente':''].join(' '));
    filter(people.find(p=>p.role==='Panadero')??people[0]);
  };
  $('area').onchange();requestAnimationFrame(draw);
}
function request(p){
  model=null;status.hidden=false;status.textContent='Generando vóxeles…';
  if(waiting){queued=p;return}
  waiting=true;worker.postMessage(p);
}
function filter(preferred){
  const q=norm($('find').value),g=$('group').value;
  filtered=people.filter(p=>p.search.includes(q)&&(g==='Todos'||p.kind===g||g==='Con gafas'&&p.glasses||g==='Infancia'&&p.age<18||g==='Mayores'&&p.age>=65));
  pick.replaceChildren(...filtered.map(p=>new Option(p.name+' · '+p.role,p.id)));
  for(const el of [pick,$('prev'),$('next')])el.disabled=!filtered.length;
  if(!filtered.length){$('count').textContent='Sin coincidencias · Última ficha abierta';return}
  pick.selectedIndex=Math.max(0,filtered.indexOf(preferred));choose();
}
function choose(){
  c=filtered[pick.selectedIndex];goal=0;portrait=false;zoom=1;angle=-.27;pitch=.065;
  $('face').setAttribute('aria-pressed','false');
  $('count').textContent=(pick.selectedIndex+1)+' de '+filtered.length+' · Ficha '+c.id;
  $('name').textContent=c.name;
  $('job').textContent=[c.role,c.guest,c.parish?'Creyente':''].filter(Boolean).join(' · ');
  $('facts').textContent=[c.kind,c.age+' años',c.glasses?'Miopía':'', 'Estatura '+Math.round(c.height*100)+'% de la Errante','Fuerza '+c.strength+'/10'].filter(Boolean).join(' · ');
  $('kin').replaceChildren(...people.filter(p=>p!==c&&p.family===c.family).map(p=>{
    const b=document.createElement('button');b.textContent=p.name.split(' ')[0]+' · '+p.age;
    b.onclick=()=>{$('find').value='';$('group').selectedIndex=0;filter(p)};return b;
  }));
  schedule();request(c);
}
function schedule(){
  const rows=agenda(c,day.selectedIndex);
  options(act,[...new Set(['Reposo','Caminar',c.role,'Conversar',...rows.map(r=>r[1])])]);
  $('plan').replaceChildren(...rows.map(([t,a,id])=>{
    const b=document.createElement('button');
    for(const label of [String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0'),a,places.get(id)+' · '+id]){
      const span=document.createElement('span');span.textContent=label;b.append(span);
    }
    b.onclick=()=>{act.value=a;pause(false)};return b;
  }));
}
day.onchange=schedule;pick.onchange=choose;
$('find').oninput=$('group').onchange=()=>filter(c);
for(const [id,dir] of [['prev',-1],['next',1]])$(id).onclick=()=>{
  pick.selectedIndex=(pick.selectedIndex+dir+filtered.length)%filtered.length;choose();
};
function pause(b){paused=b;$('pause').textContent=b?'Seguir':'Pausa'}
$('pause').onclick=()=>pause(!paused);
act.onchange=()=>pause(false);
$('turn').onclick=()=>{goal+=Math.PI*.65;pause(false)};
$('face').onclick=()=>{portrait=!portrait;zoom=1;$('face').setAttribute('aria-pressed',portrait)};
const points=new Map(),dist=()=>Math.hypot(...[0,1].map(i=>[...points.values()][0][i]-[...points.values()][1][i]));
const scale=f=>zoom=Math.min(4,Math.max(.48,zoom*f));
canvas.onpointerdown=e=>{points.set(e.pointerId,[e.clientX,e.clientY]);canvas.setPointerCapture(e.pointerId)};
canvas.onlostpointercapture=e=>points.delete(e.pointerId);
canvas.onpointermove=e=>{
  const last=points.get(e.pointerId);if(!last)return;
  const d=points.size===2&&dist();
  points.set(e.pointerId,[e.clientX,e.clientY]);
  if(d)scale(dist()/d);
  else{angle+=(e.clientX-last[0])*.012;pitch=Math.max(-1.3,Math.min(1.3,pitch+(e.clientY-last[1])*.01))}
};
canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.0015))};
let last=0;
function draw(now){
  const dt=Math.min(.055,(now-last)*.001);last=now;
  if(model){
    const dpr=Math.min(2,devicePixelRatio),w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    if(!paused||!frame)frame=model.tick(dt,act.value,goal,act.value==='Caminar'?c.pace:0,wind);
    const bone=model.rig.bones[4].global;
    const center=portrait?[0,1,2].map(i=>(bone[12+i]*40+bone[4+i]*10)*c.height):[0,(34-frame.sleep*22)*c.height,0];
    const unit=Math.min(w/(portrait?38:68),h/(portrait?38:94))*zoom/(portrait?c.height:1);
    gpu.draw(frame,angle+frame.yaw,pitch,unit,center);
  }
  requestAnimationFrame(draw);
}
start().catch(fail);
