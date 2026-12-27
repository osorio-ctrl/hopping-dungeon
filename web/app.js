import {renderer} from './render.js';

import {createField} from './field.js';
import {pick,sample,fromDegrees} from './world.js';
const $=id=>document.getElementById(id);
const canvas=document.querySelector('canvas'), help=document.querySelector('dialog');
const home={lon:-43.25,lat:-22.93,zoom:1,flat:false,spin:false};
const state={...home,cloud:true,block:innerWidth<650?2:3};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const wrap=x=>((x+180)%360+360)%360-180;
const params=new URLSearchParams(location.search);
for(const key of ['lon','lat','zoom','block']){
  if(params.has(key)&&Number.isFinite(+params.get(key)))state[key]=+params.get(key);
}
state.block=clamp(Math.round(state.block),1,6);
state.flat=params.has('map');
state.cloud=params.get('cloud')!=='0';
document.body.classList.toggle('clean',params.has('hide'));

async function start(){
  const images=await Promise.all(['surface','terrain'].map(async name=>{
    const r=await fetch('./maps/'+name+'.png');
    if(!r.ok)throw Error('Falta la textura '+name);
    return createImageBitmap(await r.blob(),{colorSpaceConversion:'none'});
  }));
  const terrain=document.createElement('canvas');
  terrain.width=images[1].width;terrain.height=images[1].height;
  const ctx=terrain.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(images[1],0,0);
  const pixels=ctx.getImageData(0,0,terrain.width,terrain.height).data;
  terrain.width=terrain.height=1;
  const field=createField($('field'),pixels);
  const draw=renderer(canvas,images);
  let walking=false;
  function explore(place=state){
    walking=!walking;
    state.spin=false;
    if(walking){
      Object.assign(state,{lon:place.lon,lat:place.lat});
      field.enter(state.lon,state.lat);
    }else field.leave();
    document.body.classList.toggle('walking',walking);
    $('field').hidden=!walking;
    $('enter').textContent=walking?'Volver al globo':'Explorar aquí';
    (walking?$('field'):canvas).focus();
    request();
  }
  $('enter').disabled=false;
  $('enter').onclick=()=>explore();
  images.forEach(i=>i.close());
  const labels=['Agua','Bosque','Pradera','Arena','Montaña','Hielo','Sabana'];
  const format=(x,pos,neg)=>Math.abs(x).toFixed(1)+'° '+(x<0?neg:pos);
  let queued=false,last=0;
  function request(){
    if(!queued){queued=true;requestAnimationFrame(frame);}
  }
  function frame(t){
    queued=false;
    if(state.spin){state.lon+=Math.min(50,t-last)*.004/state.zoom;request();}
    if(walking){
      const {lon,lat,count}=field.tick(t,Math.min(.05,(t-last)/1000));
      state.lon=lon;state.lat=lat;
      if($('gems').value!==String(count))$('gems').value=String(count);
      request();
    }
    last=t;
    state.lon=wrap(state.lon);
    state.lat=clamp(state.lat,-90,90);
    state.zoom=clamp(state.zoom,1,96);
    const {lon,lat,block}=state;
    if(!walking)draw(state);
    const {x,y}=fromDegrees(lon,lat);
    const {height:h,id}=sample(pixels,x,y);
    const label=labels[id].toUpperCase()+' · '+h.toLocaleString('es')+' m';
    const coordinates=format(lat,'N','S')+'  '+format(lon,'E','O');
    if($('location').value!==coordinates)$('location').value=coordinates;
    if($('elevation').textContent!==label)$('elevation').textContent=label;
    if(walking)return;
    for(const key of ['cloud','flat','spin'])$(key).setAttribute('aria-pressed',String(state[key]));
    $('spin').querySelector('path').setAttribute('d',state.spin?'M5 4h4v16H5zM15 4h4v16h-4z':'M6 3v18l14-9z');
    $('grid').textContent=block+'×';
    $('message').hidden=true;
    canvas.dataset.ready='true';
  }
  const actions={
    plus:()=>state.zoom*=1.5,minus:()=>state.zoom/=1.5,
    spin:()=>state.spin=!state.spin,cloud:()=>state.cloud=!state.cloud,
    flat:()=>{state.flat=!state.flat;if(state.flat&&state.zoom===1)state.lat=0;},
    grid:()=>state.block=state.block%6+1,
    home:()=>Object.assign(state,home),
    help:()=>{field.stop();help.showModal();}
  };
  for(const [id,fn] of Object.entries(actions))$(id).onclick=()=>{fn();request();};
  for(const [name,lon,lat,zoom] of [
    ['Sudamérica',-62,-14,1.82],['Caribe',-70,16,6],['Himalaya',86,30,8],
    ['Sáhara',11,22,4],['Japón',137,36,9],['Antártida',0,-90,2.1]
  ]){
    const btn=document.createElement('button');
    btn.textContent=name;
    btn.onclick=()=>{if(walking)explore();Object.assign(state,{lon,lat,zoom,spin:false,flat:false});help.close();request();};
    $('places').append(btn);
  }
  const pointers=new Map();
  function gesture(){
    const [[x,y],[u,v]=[x,y]]=pointers.values();
    return [(x+u)/2,(y+v)/2,Math.hypot(x-u,y-v)];
  }
  function move(dx,dy){
    const factor=(state.flat?360/Math.min(innerWidth,2*innerHeight):137/Math.min(innerWidth,innerHeight))/state.zoom;
    state.lon-=dx*factor/(state.flat?1:Math.max(.25,Math.cos(state.lat*Math.PI/180)));
    state.lat+=dy*factor;
    state.spin=false; request();
  }
  let tap;
  canvas.onpointerdown=e=>{
    tap=pointers.size===0?[e.clientX,e.clientY]:null;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
  };
  canvas.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    if(tap&&Math.hypot(tap[0]-e.clientX,tap[1]-e.clientY)>6)tap=null;
    const [x,y,d]=gesture();
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
    const [u,v,l]=gesture();
    if(d>0&&l>0)state.zoom=clamp(state.zoom*l/d,1,96);
    move(u-x,v-y);
  };
  canvas.onpointerup=e=>{
    if(tap&&pointers.size===1&&Math.hypot(tap[0]-e.clientX,tap[1]-e.clientY)<=6){
      const place=pick(state,e.clientX,e.clientY,canvas.clientWidth,canvas.clientHeight);
      if(place)explore(place);
    }
    pointers.delete(e.pointerId);tap=null;
  };
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId);tap=null;};
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    state.zoom=clamp(state.zoom*Math.exp(-clamp(e.deltaY,-200,200)*.002),1,96);
    request();
  },{passive:false});
  window.addEventListener('keydown',e=>{
    if(help.open||e.ctrlKey||e.metaKey||e.altKey)return;
    const key=e.key.toLowerCase();
    if((key===' '||key==='enter')&&e.target.tagName==='BUTTON')return;
    if(key==='enter'||(key==='escape'&&walking)){
      if(!e.repeat)explore();
      return;
    }
    if(walking&&key!=='?'&&key!=='h')return;
    const action={'+':'plus','=':'plus','-':'minus',m:'flat',n:'cloud',p:'grid',r:'home',' ':'spin','?':'help'}[key];
    if(action)actions[action]();
    else if(key==='h')document.body.classList.toggle('clean');
    else if(key.startsWith('arrow'))move(key==='arrowleft'?30:key==='arrowright'?-30:0,key==='arrowup'?30:key==='arrowdown'?-30:0);
    else return;
    e.preventDefault();request();
  });
  window.addEventListener('resize',request);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();state.spin=false;});
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  request();
}
start().catch(error=>{
  console.error(error);
  $('message').textContent='No se pudo iniciar el atlas. '+error.message;
});
