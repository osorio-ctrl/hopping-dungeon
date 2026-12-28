import {bytes} from '../assets.js';
import {marine,tusk,mageHeight} from './marine.js';
import {species} from './species.js';
import {decode,pose,bones} from './rig.js';
import {decode as readMage} from '../mage/skin.js';
import {aquarium} from './aquarium.js';

const $=id=>document.getElementById(id),canvas=document.querySelector('canvas');
const ids=Object.keys(marine),latin=['Balaenoptera musculus','Orcinus orca','Physeter macrocephalus','Tursiops truncatus','Monodon monoceros','Odobenus rosmarus','Trichechus manatus','Rhincodon typus','Carcharodon carcharias','Sphyrna lewini'];
const matrices=new Float32Array(bones*12),identity=matrices.slice();
identity[0]=identity[5]=identity[10]=1;
let gpu,model,actor,s,body,human,loading=false,request=0;
let yaw,pitch,k,mode='swim',playing=true,showBones=false,compare=false,land=0,time=0,dirty=true;
function error(e){$('notice').hidden=false;$('notice').textContent=e.message;console.error(e)}
function reset(){yaw=s?.id==='hammerhead-shark'?.56:s?.id==='walrus'?.46:.28;pitch=s?.id==='hammerhead-shark'?.59:.155;k=1;dirty=true}
function resize(){
 const d=Math.min(Math.max(devicePixelRatio,1.5),1.95,1550/Math.max(canvas.clientWidth,canvas.clientHeight));
 canvas.width=Math.round(canvas.clientWidth*d);canvas.height=Math.round(canvas.clientHeight*d);dirty=true;
}
new ResizeObserver(resize).observe(canvas);
function motion(value){
 mode=value;
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(mode===b.dataset.mode));
 actor.dry=mode==='land';
 if(!playing)$('play').click();
 $('land').setAttribute('aria-pressed',String(actor.dry));dirty=true;
}
async function select(id){
 const ticket=++request;
 $('notice').hidden=false;$('notice').textContent='Cargando…';
 try{
   const src=await bytes('fauna/models/'+id+'.bin');
   const data=await new Response(new Blob([src]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   const m=decode(data,species[id]),img=await createImageBitmap(new Blob([m.texture],{type:'image/webp'}));
   if(ticket!==request){img.close();return}
   const next=gpu.mesh(m.levels[0],img);img.close();body?.destroy();body=next;
   model=m;s=species[id];const i=ids.indexOf(id);
   $('name').textContent=s.name;$('latin').textContent=latin[i];
   $('number').textContent=String(i+1).padStart(2,'0')+' / 10';$('animal').value=id;
   $('scale').textContent=String(s.size).replace('.',',')+' m de largo'+(id==='narwhal'?'  +  1,95 m de colmillo':'');
   actor={phase:1.4,turn:0,pitch:0,speed:0,variation:.37,action:'explorar'};
   $('land').hidden=id!=='walrus';
   land=0;reset();motion('swim');$('notice').hidden=true;
   if(location.protocol.startsWith('http'))history.replaceState(null,'','?animal='+id);
 }catch(e){if(ticket===request)error(e)}
}
// Rest mesh of the actual mage. Convert glTF Y-up to the fauna's Z-up basis.
async function getMage(){
 if(human||loading)return;
 loading=true;
 try{
   const binary=new Uint8Array(await bytes('mage/maga.glb'));
   const {data,offset}=readMage(binary),m=data.meshes.find(m=>m.name==='Maga').primitives[0];
   function array(id){
     const a=data.accessors[id],b=data.bufferViews[a.bufferView];
     const Type=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array})[a.componentType];
     return new Type(binary.buffer,offset+b.byteOffset,b.byteLength/Type.BYTES_PER_ELEMENT);
   }
   const pos=array(m.attributes.POSITION),norm=array(m.attributes.NORMAL),color=array(m.attributes.COLOR_0);
   const v=new Float32Array(pos.length/3*11),atlas=new ImageData(256,256),palette=new Map();
   for(let i=0;i<pos.length/3;i++){
     const p=i*3,c=i*4,id=color[c]*4294967296+color[c+1]*65536+color[c+2];
     if(!palette.has(id)){
       const n=palette.size;palette.set(id,n);
       for(let j=0;j<3;j++)atlas.data[4*n+j]=255*Math.pow(color[c+j]/65535,1/2.2);
       atlas.data[4*n+3]=255;
     }
     const slot=palette.get(id);
     v.set([pos[p+2],pos[p],pos[p+1],norm[p+2],norm[p],norm[p+1],(slot%256+.5)/256,(Math.floor(slot/256)+.5)/256],i*11);
   }
   human=gpu.mesh({vertices:v,indices:array(m.indices)},atlas);dirty=true;
 }catch(e){error(e)}finally{loading=false}
}
let last=0;
function tick(now){
 const dt=playing?Math.min(.1,(now-last)*.001):0;last=now;
 if(model&&(dirty||playing)){
   dirty=false;time+=dt;
   const {sin,cos,min,max}=Math,v=Number($('pace').value)/100;
   const speed=actor.dry?1.2:min(4,s.size*1.26);
   actor.speed=v*speed;
   actor.turn=mode==='turn'?.98*sin(time*1.55):.074*sin(.74*time);
   actor.pitch=mode==='dive'?-.55*cos(time*1.35):0;
   land+=(Number(actor.dry)-land)*(1-Math.exp(-dt*6));
   pose(s,model.rig,actor,time,matrices,0,dt);
   const aspect=canvas.width/canvas.height,L=s.size,extra=s.id==='narwhal'?tusk:0;
   const width=L+extra+(compare?1.87:0),h=max(L*(mode==='dive'?.86:s.id==='walrus'?.66:.57),compare?2.12:0);
   const zoom=k*min(1.68*aspect/width,1.06/h);
   const center=model.height*L*.5;
   const paint=gpu.draw({time,yaw:yaw+actor.turn*.84,land,pitch,zoom,aspect,ground:.522-center*zoom*.5});
   if(compare&&human)paint(human,identity,1,[0,width*.5-.83,-mageHeight*.5*(1-land)-center*land]);
   paint(body,matrices,L,[0,-(extra+(compare?1.87:0))*.5,-center],actor.pitch,showBones?model.rig:null);
 }
 requestAnimationFrame(tick);
}
function step(i){const j=ids.indexOf($('animal').value);select(ids[(j+i+ids.length)%ids.length])}
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
$('animal').onchange=e=>select(e.target.value);
$('skeleton').onclick=()=>{$('skeleton').setAttribute('aria-pressed',String(showBones=!showBones));dirty=true};
$('human').onclick=()=>{$('human').setAttribute('aria-pressed',String(compare=!compare));if(compare)getMage();dirty=true};
$('reset').onclick=reset;
$('play').onclick=()=>{
 playing=!playing;$('play').setAttribute('aria-label',playing?'Pausar':'Reproducir');
 $('play').querySelector('path').setAttribute('d',playing?'M9 5v14m6-14v14':'M7 5l11 7-11 7Z');
};
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{if(actor)motion(b.dataset.mode)};
$('land').onclick=()=>motion(mode==='land'?'swim':'land');
if(parent!==window)$('exit').onclick=e=>{e.preventDefault();parent.postMessage({closeMage:true},'*')};
else if(location.protocol==='file:')$('exit').hidden=true;
function zoom(f){k=Math.max(.33,Math.min(7,k*f));dirty=true}
const pointers=new Map();
const span=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)};
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)};
canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
canvas.onpointermove=e=>{
 const p=pointers.get(e.pointerId);if(!p)return;
 const old=pointers.size>1?span():0;
 pointers.set(e.pointerId,e);
 if(old)zoom(span()/old);
 else{yaw-=(e.x-p.x)*.007;pitch=Math.max(-1.55,Math.min(1.55,pitch+(e.y-p.y)*.007));dirty=true}
};
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-.0012*e.deltaY))};
window.onkeydown=e=>{
 if(e.target.matches('select,input,button'))return;
 if(e.key==='ArrowLeft')step(-1);
 if(e.key==='ArrowRight')step(1);
 if(e.key===' ')$('play').click();
};
try{
 gpu=aquarium(canvas);resize();
 ids.forEach(id=>$('animal').add(new Option(species[id].name,id)));
 const start=new URLSearchParams(location.search).get('animal');
 select(ids.includes(start)?start:'orca');requestAnimationFrame(tick);
}catch(e){error(e)}
