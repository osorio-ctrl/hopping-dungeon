import {clamp} from '../world.js';
import {bodies,day,rad,bearing,heavens,periodYear,ephemeris} from './solar.js';
import {types} from './weather.js';
import {bytes} from '../assets.js';

const $=id=>document.getElementById(id),channels=['zenith','horizon','toward','away','light','shade','rim'];
const neutral=()=>Array.from({length:channels.length},()=>[1,1,1]);
const clockDate=ms=>new Date(ms).toISOString().slice(0,10);
const timeLabel=m=>[Math.floor(m/60),Math.floor(m%60)].map(x=>String(x).padStart(2,'0')).join(':');
export function tintAt(keys,m){
  const list=Object.keys(keys).map(Number).sort((a,b)=>a-b);
  if(!list.length)return neutral();
  const hi=list.find(x=>x>m)??list[0],lo=list.findLast(x=>x<=m)??list.at(-1);
  const f=((m-lo+1440)%1440)/((hi-lo+1440)%1440||1440);
  return keys[lo].map((color,i)=>color.map((c,j)=>c+(keys[hi][i][j]-c)*f));
}
export async function controls(C,scene,state,query,mobile,setSpin){
  const observer=()=>state.free??state.map??state;
  const panel=$('skyPanel'),picker=$('cloudKind');
  const num=(key,def,a,b)=>query.has(key)&&Number.isFinite(+query.get(key))?clamp(+query.get(key),a,b):def;
  const from=Date.UTC(2000,0,2),to=Date.UTC(2050,11,30,23,59);
  const requested=Date.parse(query.get('date')||'');
  const date=Number.isFinite(requested)?requested:Date.now();
  let utc=clamp(Date.parse(clockDate(date))+(num('hour',16,0,23.99)-observer().lon/15)*3600000,from,to);
  let year=periodYear(utc),sample=ephemeris(await bytes('sky/'+year+'.bin')),loading=false;
  let angle=num('sky',10,-15,85),framed=query.has('sky'),track=false,zoom=false;
  let keys={},manual,refresh=0,astro,retryAt=0;
  try{
    const stored=JSON.parse(localStorage.getItem('hd-sky-v1')||'{}');
    for(const [minute,palette] of Object.entries(stored)){
      if(+minute>=0&&+minute<1440&&palette.length===channels.length&&
        palette.every(c=>c.length===3&&c.every(Number.isFinite)))keys[minute]=palette;
    }
  }catch{}
  const local=()=>utc+observer().lon*240000;
  const minute=()=>Math.floor(local()%day/60000);
  const target=()=>+$('target').value;
  for(const [id,name] of types)picker.add(new Option(name,id));
  for(let i=0;i<bodies.length;i++)if(i!==3)$('target').add(new Option(bodies[i].name,i));
  $('target').value=String(num('body',9,0,bodies.length-1));
  if($('target').selectedIndex<0)$('target').value='9';
  picker.value=types.find(v=>v[0]===query.get('cloud'))?.[0]??'auto';
  $('cloudAmount').value=num('cover',53,0,100);
  $('skySpeed').value=String(num('speed',query.has('hour')?0:60,0,1800));
  $('skyQuality').value=String(num('quality',mobile?22:36,12,36));
  $('skyAngle').value=angle;
  function paint(){
    const tint=manual??tintAt(keys,minute());
    channels.forEach((id,i)=>$(id).value='#'+tint[i].map(c=>Math.min(255,Math.round(c*192)).toString(16).padStart(2,'0')).join(''));
    const times=Object.keys(keys).map(Number).sort((a,b)=>a-b);
    $('keyStatus').textContent=times.length?'Horas guardadas · '+times.map(timeLabel).join(' · '):'Ajustes locales sobre la luz natural';
  }
  function save(){
    manual=null;paint();
    try{localStorage.setItem('hd-sky-v1',JSON.stringify(keys));}
    catch{$('keyStatus').textContent='Colores activos solo en esta sesión.';}
  }
  for(const id of channels)$(id).oninput=()=>{
    $('skySpeed').value='0';
    manual=channels.map(key=>$(key).value.slice(1).match(/../g).map(x=>parseInt(x,16)/192));
  };
  $('savePalette').onclick=()=>{keys[minute()]=manual??tintAt(keys,minute());save();};
  $('resetPalette').onclick=()=>{keys={};save();};
  function show(open){
    panel.hidden=!open;$('cloud').setAttribute('aria-expanded',String(open));
    if(open){paint();refresh=0;if(!$('climate').hidden)$('weather').click();}
  }
  $('cloud').onclick=()=>show(panel.hidden);
  $('closeSky').onclick=()=>show(false);
  $('weather').addEventListener('click',()=>show(false));
  $('cleanSky').onclick=()=>{show(false);document.body.classList.add('clean');$('restoreSky').hidden=false;};
  $('restoreSky').onclick=()=>{document.body.classList.remove('clean');$('restoreSky').hidden=true;};
  function cancel(){track=zoom=false;$('lens').setAttribute('aria-pressed','false');$('track').setAttribute('aria-pressed','false');}
  function frame(on){
    framed=on;cancel();$('frameSky').textContent=on?'Volver al Errante':'Mirar arriba';
  }
  frame(framed);
  $('frameSky').onclick=()=>{
    if(framed&&state.free)$('freeCamera').click();
    else frame(!framed);
  };
  $('skyAngle').oninput=()=>{angle=+$('skyAngle').value;frame(true);};
  function change(ms){
    utc=clamp(ms,from,to);$('skySpeed').value='0';manual=null;refresh=0;paint();
  }
  $('hour').oninput=()=>change(utc-local()%day + +$('hour').value*60000);
  $('skyDate').onchange=()=>{const d=Date.parse($('skyDate').value);if(Number.isFinite(d))change(d+local()%day-observer().lon*240000);};
  $('realTime').onclick=()=>{change(Date.now());$('skySpeed').value='1';};
  const eye=()=>C.Cartesian3.pack(scene.camera.positionWC,[]);
  const direction=(idx,ms,point)=>bearing(heavens(sample,ms,point).apparent[idx].direction,observer().lon,observer().lat);
  function moment(id){
    if(periodYear(utc)!==year)return;
    const zero=utc-local()%day;
    let m=id==='night'?0:720;
    const point=C.Cartesian3.pack(C.Cartesian3.fromDegrees(observer().lon,observer().lat),[]);
    if(id==='rise'||id==='set'){
      let diff=Infinity;
      for(let i=id==='rise'?0:720;i<(id==='rise'?720:1440);i+=3){
        const error=Math.abs(direction(0,zero+i*60000,point).alt-.012);
        if(error<diff){diff=error;m=i;}
      }
    }
    change(zero+m*60000);
    observer().heading=direction(id==='night'?9:0,utc,point).heading;
    angle=id==='noon'?23:10;$('skyAngle').value=angle;frame(true);setSpin(false);
  }
  $('skyTimes').onclick=e=>{if(e.target.dataset.moment)moment(e.target.dataset.moment);};
  $('target').onchange=()=>{cancel();refresh=0;};
  function pointAt(enlarge){
    if(track&&zoom===enlarge){cancel();return;}
    frame(true);setSpin(false);track=true;zoom=enlarge;
    $('track').setAttribute('aria-pressed',String(!zoom));$('lens').setAttribute('aria-pressed',String(zoom));
    refresh=0;
  }
  $('track').onclick=()=>pointAt(false);
  $('lens').onclick=()=>pointAt(true);
  if(query.has('body'))pointAt(query.has('lens'));
  if(query.has('panel'))show(true);
  function update(t,delta){
    const speed=+$('skySpeed').value;
    utc=clamp(utc+speed*delta*1000,from,to);
    const next=periodYear(utc);
    if(next!==year&&!loading&&t>=retryAt){
      loading=true;
      bytes('sky/'+next+'.bin').then(buffer=>{sample=ephemeris(buffer);year=next;})
        .catch(()=>{retryAt=t+5000;})
        .finally(()=>{loading=false;});
    }
    if(next===year||!astro)astro=heavens(sample,utc,eye());
    const a=astro.apparent[target()],aim=bearing(a.direction,observer().lon,observer().lat);
    if(track)observer().heading=aim.heading;
    if(!panel.hidden&&t>=refresh){
      refresh=t+140;
      const m=minute();
      $('skyTime').value=timeLabel(m);
      if(document.activeElement!==$('hour'))$('hour').value=m;
      if(document.activeElement!==$('skyDate'))$('skyDate').value=clockDate(local());
      $('tempLabel').value=(+$('tempBias').value>0?'+':'')+$('tempBias').value+'°';
      $('astroRead').textContent=(aim.alt/rad).toFixed(1)+'° de altura · '+(a.distance<.01?Math.round(a.distance*149597870.7).toLocaleString('es')+' km':a.distance.toFixed(3)+' UA');
      $('astroNote').textContent=next!==year?'Cargando efemérides…':aim.alt<0?'Bajo el horizonte. Cambia la hora para verlo.':zoom?'Tamaño ampliado para observación.':'Rumbo '+Math.round((aim.heading/rad+360)%360)+'°';
      if(!manual&&speed)paint();
    }
    return {astro,tint:manual??tintAt(keys,minute()),mode:picker.selectedIndex,
      amount:+$('cloudAmount').value/100,bias:+$('tempBias').value,rate:+$('skyDrift').value,
      detail:+$('skyQuality').value||22,lens:zoom&&aim.alt>0?target():-1,
      elevation:framed?(track?Math.max(0,aim.alt):angle*rad):undefined,utc};
  }
  return {update,cancel,reset(){if(framed)frame(false);},rotate(dy){
    if(!framed)return false;
    cancel();angle=clamp(angle+dy*.23,-15,85);$('skyAngle').value=angle;return true;
  }};
}
