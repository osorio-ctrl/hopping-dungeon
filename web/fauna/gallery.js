import {beginAttack,attackStep,techniques} from './attacks.js';
import {errantGlb} from '../mage/errant.js';
import {canFloat,gait} from './birds.js';
import {anatomy,ghostSize} from './anatomy.js';
import {atlas,coatCount,coatLabel} from './coats.js';
import {rangeLabel} from './ranges.js';
import {reefNames} from './soft.js';
import {bytes} from '../assets.js';
import {tusk,mageHeight} from './marine.js';
import {preview} from '../audio/bank.js';
import {animal,attackSound,inWater,profile as audioProfile} from '../audio/fauna.js';
import {catalog,species,hasGhost} from './species.js';
import {decode,pose,bones} from './rig.js';
import {decode as readMage} from '../mage/skin.js';
import {aquarium} from './aquarium.js';
import {wingTips,airborne,windStream} from './wing-wind.js';
const wind=windStream();

const $=id=>document.getElementById(id),canvas=document.querySelector('canvas');
const group=document.documentElement.dataset.fauna||new URLSearchParams(location.search).get('grupo');
const section=group==='aves'?'Aves':group==='mar'?'Fauna marina':'Fauna marina y aves';
const ids=catalog.filter(s=>group==='aves'?['bird','penguin'].includes(s.body):group==='mar'?s.body!=='bird'||!s.habit:true).map(s=>s.id);
const latin=['Balaenoptera musculus','Orcinus orca','Physeter macrocephalus','Tursiops truncatus','Monodon monoceros','Odobenus rosmarus','Trichechus manatus','Rhincodon typus','Carcharodon carcharias','Sphyrna lewini'];
const matrices=new Float32Array(bones*12),identity=matrices.slice();
identity[0]=identity[5]=identity[10]=1;
let variant=0,gpu,model,actor,s,body,human,loading=false,request=0;
let focus=null,previous=null,yaw,pitch,k,mode='swim',playing=true,showBones=false,compare=false,land=0,time=0,dirty=true;
let spectral=new URLSearchParams(location.search).get('ghost')==='1',inside,description,scaleText;
function ghostLabel(){
 $('ghost').setAttribute('aria-pressed',String(spectral));
 $('habitat').textContent=spectral?description:rangeLabel(s);
 $('scale').textContent=spectral?'Ánima · '+String(ghostSize(s)).replace('.',',')+' m'+(s.size<2?' · ampliada':''):scaleText;
 if(location.protocol.startsWith('http'))history.replaceState(null,'','?animal='+s.id+(group?'&grupo='+encodeURIComponent(group):'')+(spectral?'&ghost=1':''));
 dirty=true;
}
$('ghost').onclick=()=>{if(s&&inside){spectral=!spectral;ghostLabel()}};
function error(e){$('notice').hidden=false;$('notice').textContent=e.message;console.error(e)}
function framing(s){
 switch(s.body){
   case 'crab':return [-1.21,.54,1.07];
   case 'siphon':return [-.16,.39,1.23];
   case 'vampire':return [-.84,.24,1];
   case 'bird':return s.id==='toco'?[-.64,.22,1.13]:s.grounded?[-.34,.14,1.36]:[-1.09,.32,1.12];
   case 'penguin':return [-.58,.12,1];
   case 'turtle':return [-.79,.86,1.06];
   case 'slug':return [-.5,.91,1.03];
   case 'snake':return [-.21,1.06,1.25];
   case 'angler':return [-.38,.12,.94];
 }
}
function reset(){focus=previous=null;yaw=s?.id==='hammerhead-shark'?.56:s?.id==='walrus'?.46:s?.id==='giant-manta-ray'?-1.15:s?.id==='common-octopus'?-.75:.28;pitch=({'hammerhead-shark':.59,'sea-star':1.14,'common-octopus':1.03,'giant-manta-ray':.61})[s.id]??.155;k=s.id==='giant-manta-ray'?1.22:1;if(s.procedural)[yaw,pitch,k]=framing(s);dirty=true}
function resize(){
 const d=Math.min(Math.max(devicePixelRatio,1.5),1.95,1550/Math.max(canvas.clientWidth,canvas.clientHeight));
 canvas.width=Math.round(canvas.clientWidth*d);canvas.height=Math.round(canvas.clientHeight*d);dirty=true;
}
new ResizeObserver(resize).observe(canvas);
const strikes=[0,1].map(index=>{
 const b=document.createElement('button');
 b.onclick=()=>{
   if(!actor)return;
   listen();beginAttack(actor,s,index);dirty=true;
   if(!playing)$('play').click();
 };
 const box=document.querySelector('.tools');
 let attacks=document.getElementById('strikes');
 if(!attacks){
   attacks=document.createElement('div');attacks.className='modes';attacks.id='strikes';
   box.style.flexWrap='wrap';attacks.style.flex='0 1 auto';box.append(attacks);
 }
 b.style.fontSize='12px';attacks.append(b);return b;
});
function motion(value){
 mode=value;
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(mode===b.dataset.mode));
 actor.afloat=mode==='afloat';
 $('afloat').setAttribute('aria-pressed',String(actor.afloat));
 if(s.body==='bird'&&!focus){
   [yaw,pitch,k]=mode==='land'||actor.afloat?[s.owl?-1.46:-.32,.13,s.id==='forktail'?1.06:s.habit?1.3:1.77]:framing(s);
 }
 actor.dry=mode==='land'||s.landOnly;
 if(s.body==='penguin'&&!s.chick)$('land').textContent=actor.dry?'Al agua':'Tierra';
 if(!playing)$('play').click();
 $('land').setAttribute('aria-pressed',String(actor.dry));dirty=true;
}
async function readModel(id){
 let source=null;
 if(!species[id].procedural){
   const src=await bytes('fauna/models/'+id+'.bin');
   const stream=new Blob([src]).stream().pipeThrough(new DecompressionStream('gzip'));
   source=await new Response(stream).arrayBuffer();
 }
 const m=decode(source,species[id]),img=await atlas(m,id);
 return {m,img};
}
const listen=preview();
$('hear').onclick=()=>{
 if(!s||loading)return;
 const b=listen();
 if(b?.ready('demo',.4))animal(b,s,1,0,$('ghost').getAttribute('aria-pressed')==='true');
};
async function select(id){
 const ticket=++request;
 $('notice').hidden=false;$('notice').textContent='Cargando…';
 try{
   const {m,img}=await readModel(id);
   if(ticket!==request){img.close();return}
   const organs=hasGhost(species[id])?anatomy(species[id],m):null,next=gpu.mesh(m.levels[0],img);
   inside?.destroy();inside=organs?gpu.mesh(organs):null;description=organs?.label;img.close();body?.destroy();body=next;
   $('ghost').hidden=!inside;
   if(!inside)spectral=false;
   model=m;s=species[id];const i=ids.indexOf(id);
   for(const b of $('entries').children)b.setAttribute('aria-current',String(b.value===id));
   $('hear').title=audioProfile(s).label;
   $('name').textContent=s.name;$('latin').textContent=species[id].latin??reefNames[id]??latin[catalog.indexOf(species[id])];
   $('number').textContent=String(i+1).padStart(2,'0')+' / '+ids.length;$('animal').value=id;
   $('name').classList.toggle('long',s.name.length>17);
   $('habitat').textContent=rangeLabel(s);
   scaleText=(s.size<.2?Number((s.size*100).toFixed(1)).toLocaleString('es')+' cm ':String(s.size).replace('.',',')+' m ')+(s.measure??(id==='giant-manta-ray'?'de envergadura':id==='seahorse'||id==='sea-nettle'?'de alto':id==='sea-star'?'de diámetro':'de largo'))+(id==='narwhal'?'  +  1,95 m de colmillo':'');
   actor={phase:1.4,turn:0,pitch:0,speed:0,variation:.37,action:'explorar'};
   $('mouth').setAttribute('aria-pressed','false');
   $('land').textContent='Tierra';
   const walking=s.body==='penguin'||s.body==='crab'||s.landOnly,air=s.body==='bird',crawl=s.bottom;
   variant=0;$('coat').hidden=coatCount(id)===1;$('coat').textContent=coatLabel(id,0);
   $('afloat').hidden=!canFloat(s);
   $('land').hidden=!air&&id!=='walrus'&&!(s.body==='penguin'&&!s.chick);
   strikes.forEach((b,i)=>{b.textContent=techniques(s)?.[i]||'';b.hidden=!b.textContent});
   const modes=document.querySelectorAll('[data-mode]');
   modes[0].textContent=s.body==='siphon'?'Deriva':air?'Aleteo':s.landOnly?'Marcha':crawl?'Avance':id==='fanfin'?'Acecho':id==='blue-dragon'?'Deriva':'Nado';
   modes[2].textContent=s.body==='vampire'?'Defensa':s.body==='siphon'?'Captura':s.habit==='hover'?'Libar':air?'Planeo':'Inmersión';
   for(const b of modes)b.hidden=!!s.grounded;
   modes[2].hidden=s.grounded||s.landOnly||crawl||id==='blue-dragon';
   land=+(walking||air);reset();motion(s.grounded||walking&&!s.landOnly?'land':'swim');$('notice').hidden=true;
   ghostLabel();
 }catch(e){if(ticket===request)error(e)}
}
// Rest mesh of the actual mage. Convert glTF Y-up to the fauna's Z-up basis.
async function getMage(){
 if(human||loading)return;
 loading=true;
 try{
   const binary=errantGlb(new Uint8Array(await bytes('mage/maga.glb')),true);
   const {data,offset}=readMage(binary),m=data.meshes.find(m=>m.name==='Errante').primitives[0];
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
// Focus the oral joint itself, including underside mouths. Keep the
// regular framing available with Reset or when comparing to the mage.
const oralViews={
 'giant-siphonophore':[-.44,-.32,9],'vampire-squid':[-1.54,-.08,2.45],
 'blue-whale':[-.54,-.21,2.15],orca:[-.72,-.15,2.8],
 'sperm-whale':[-.58,-.37,2.1],'bottlenose-dolphin':[-.68,-.12,2.85],
 narwhal:[-.67,-.35,3.2],walrus:[-1.14,-.41,2.4],manatee:[-.98,-.32,2.7],
 'whale-shark':[-1.18,-.17,2.55],'great-white-shark':[-.9,-.44,3.1],
 'hammerhead-shark':[-.9,-.82,3.25],'giant-manta-ray':[-1.31,-.29,2.55],
 'sea-star':[0,-1.47,1.65],'common-octopus':[-.5,-1.38,3.35],
 'sea-nettle':[0,-.85,1.65],cuttlefish:[-1.56,-.04,2.45],
 'longfin-squid':[-1.56,-.03,2.45],seahorse:[-.61,-.06,2.7],
 'leafy-seadragon':[-.55,-.19,2.85],clownfish:[-.78,-.15,1.9],
 'yellowfin-tuna':[-.68,-.19,2.4]
};
// Draw the actual meshes with the inspection shader. Reuse one small
// context and release each GPU buffer immediately after taking its view.
const previews=document.createElement('canvas'),dialog=$('catalogue');
previews.width=320;previews.height=180;
let previewGPU,loadingCards=false;
let again=false;
function filters(){
 if(group!=='aves')return;
 const family=$('family');
 const type=s=>s.family??(s.body==='penguin'?'Pingüinos':s.habit==='duck'?'Patos':
   ['crest','macaw'].includes(s.habit)?'Loros':canFloat(s)?'Aves marinas':'Aves de campo');
 family.hidden=false;
 family.add(new Option('Todas las aves',''));
 family.add(new Option('Con variantes','variants'));
 for(const name of [...new Set(ids.map(id=>type(species[id])))].sort())family.add(new Option(name,name));
 family.onchange=()=>{
   let n=0;
   for(const b of $('entries').children){
     b.hidden=family.value==='variants'?coatCount(b.value)<2:!!family.value&&type(species[b.value])!==family.value;
     if(!b.hidden)n++;
   }
   $('collection').textContent=section+' · '+n;
   $('entries').scrollTop=dialog.scrollTop=0;
   if(loadingCards)again=true;else drawCards().catch(console.warn);
 };
}
async function drawCards(){
 if(loadingCards)return;
 loadingCards=true;
 try{
   previewGPU??=aquarium(previews);
   const within=b=>!b.hidden&&b.getBoundingClientRect().bottom>0&&b.getBoundingClientRect().top<innerHeight;
   const queue=[...$('entries').children].map(b=>({b,shown:within(b)}));
   queue.sort((a,b)=>b.shown-a.shown);
   for(const {b} of queue){
     if(!dialog.open||again)break;
     if(b.hidden||b.querySelector('canvas'))continue;
     const id=b.value;
     try{
       const {m,img}=await readModel(id);
       const mesh=previewGPU.mesh(m.levels[0],img);img.close();
       try{
         const out=new Float32Array(bones*12);
         pose(species[id],m.rig,{dry:species[id].grounded||species[id].body==='penguin'||species[id].landOnly,phase:0,variation:.3,turn:0,speed:0},0,out,0,.016);
         const pitch=({'sea-star':1.4,'giant-manta-ray':1.15,'common-octopus':1.06,'hammerhead-shark':.59})[id]??.15;
         const extra=id==='narwhal'?tusk/species[id].size:0;
         const zoom=id==='giant-manta-ray'?2.28:Math.min(3.03/(1+extra),1.53/Math.max(.44,m.height,pitch>.85?1:0));
         const frame=framing(species[id]);
         const paint=previewGPU.draw({time:1,yaw:frame?.[0]??(id==='giant-manta-ray'?-1.14:.24),pitch:frame?.[1]??pitch,zoom:frame?Math.min(2.7,1.52/Math.max(m.height,.52,frame[1]>.6?.9:.56)):zoom,aspect:16/9,ground:.08,land:+(species[id].body==='bird'),habitat:species[id].grounded?4:2});
         paint(mesh,out,1,[0,-extra/2,-m.height*.5],0,null,0,coatCount(id));
         const card=document.createElement('canvas');card.width=320;card.height=180;
         card.getContext('2d').drawImage(previews,0,0);
         b.prepend(card);
       }finally{mesh.destroy()}
     }catch(e){console.warn('Miniatura',id,e)}
     if(!b.hidden)await new Promise(resolve=>setTimeout(resolve,0));
   }
 }finally{
   loadingCards=false;
   if(again&&dialog.open){again=false;drawCards().catch(console.warn)}
 }
}
$('browse').onclick=()=>{
 again=false;
 dialog.showModal();
 $('entries').querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'});
 drawCards().catch(console.warn);
};
let last=0,advance=false;
function tick(now){
 const dt=playing?Math.min(.1,(now-last)*.001):advance?1/60:0;last=now;advance=false;
 if(model&&!dialog.open&&(dirty||playing)){
   dirty=false;time+=dt;
   const {sin,cos,min,max}=Math,v=Number($('pace').value)/100;
   const resting=s.body==='bird'&&(actor.dry||actor.afloat);
   const speed=resting?gait(s):actor.dry&&s.body==='penguin'&&!s.chick?.42:s.pace??(actor.dry?1.2:min(4,s.size*1.26));
   actor.speed=v*speed;
   if(resting)actor.speed*=max(0,min(1,.7+1.5*sin(time*1.15)));
   actor.action=actor.openMouth||resting&&v>0&&sin(time*1.15)<-.84?'alimentación':'explorar';
   actor.turn=mode==='turn'?.98*sin(time*1.55):.074*sin(.74*time);
   actor.defend=s.body==='vampire'&&mode==='dive';
   if(s.body==='siphon'&&mode==='dive')actor.action='alimentación';
   if(s.body==='bird')actor.flight=resting?'folded':mode==='dive'?'glide':'flap';
   if(s.habit==='hover'&&mode==='dive'){actor.flight='flap';actor.speed=0;actor.action='libando'}
   actor.pitch=mode==='dive'&&!['bird','siphon','vampire'].includes(s.body)&&!compare?-.55*cos(time*1.35):0;
   // Supply local current to the same procedural solver as the open sea.
   actor.flowX=.38*sin(.73*time+.4);actor.flowY=.26*cos(.51*time);
   if(s.body==='bird'&&!resting){
     // Inspection camera tracks the bird, with the horizon moving past it.
     actor.turn+=.12*actor.flowX;
     actor.pitch=.061*sin(time*.92)+.042*actor.flowY;
   }
   land+=(Number(actor.dry||s.body==='bird')-land)*(1-Math.exp(-dt*6));
   // Only the bird's turn drives the tail. Dragging the camera is independent.
   if(model.rig.tail)actor.heading=-actor.turn*.84;
   if(s.body==='crab')actor.legScale=s.size;
   if(attackStep(actor,dt))attackSound(listen(),s,inWater(actor,s));
   strikes.forEach((b,i)=>b.setAttribute('aria-pressed',String(actor.attack?.index===i)));
   pose(s,model.rig,actor,time,matrices,0,dt);
   const aspect=canvas.width/canvas.height,L=spectral?ghostSize(s):s.size,extra=s.id==='narwhal'?tusk:0;
   const width=L*(model.dimensions?max(1,model.dimensions[0]):1)+extra+(compare?1.87:0),h=max(L*(s.procedural?max(.81,model.height*1.1):mode==='dive'?1.12:reefNames[s.id]?max(.8,model.height*1.14):s.id==='walrus'?.72:.61),compare?2.12:0);
   const spread=s.body==='vampire'?max(0,actor.coast?.defence||0):0;
   const zoom=(compare?1:k)*min(1.68*aspect/width,1.06/max(h,spread*L*1.11));
   const center=compare&&actor.dry?max(mageHeight,model.height*L)*.5:model.height*L*.5;
   const surface=actor.afloat&&!compare&&!focus&&!spectral?(model.rig.joints[0].z-.027)*L-center:null;
   const habitat=spectral?3:resting&&actor.dry?4:s.body==='bird'?2:['siphon','vampire','angler'].includes(s.body)?3:['humboldt','rockhopper','coconut-crab'].includes(s.id)?1:0;
   const paint=gpu.draw({time,speed:Math.abs(actor.speed||0),habitat,yaw:compare?0:yaw+actor.turn*.84,land,pitch:compare?0:pitch,zoom,aspect,surface,ground:.522+(surface??-center)*zoom*.5});
   if(compare&&human)paint(human,identity,1,[0,width*.5-.83,-mageHeight*.5*(1-land)-center*land]);
   let offset=[0,-(extra+(compare?1.87:0))*.5,-center];
   if(focus&&!compare){
     const {x,y,z}=model.rig.joints[focus.index],idx=12*focus.index;
     offset=[0,4,8].map(r=>{
       const p=idx+r;
       return -L*(matrices[p]*x+matrices[p+1]*y+matrices[p+2]*z+matrices[p+3]);
     });
   }
   const angle=compare&&['crab','bird'].includes(s.body)?-Math.PI/2:0;
   if(spectral)paint(inside,matrices,L,offset,actor.pitch,null,0,1,angle);
   paint(body,matrices,L,offset,actor.pitch,showBones?model.rig:null,variant,coatCount(s.id),angle,spectral);
   wind.begin(dt);
   if(s.body==='bird'&&!showBones){
     // The inspection camera follows the bird. Carry the air back through
     // model space independently of orbit, zoom and the comparison scale.
     wind.pair(actor,wingTips(model.rig,matrices),[0,1,0],1,airborne(actor)?1:0,
       max(1.4,min(4,actor.speed/s.size)));
     paint.wind(wind.array());
   }
   paint.finish();
 }
 requestAnimationFrame(tick);
}
function step(i){const j=ids.indexOf($('animal').value);select(ids[(j+i+ids.length)%ids.length])}
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
$('animal').onchange=e=>select(e.target.value);
$('skeleton').onclick=()=>{$('skeleton').setAttribute('aria-pressed',String(showBones=!showBones));dirty=true};
$('human').onclick=()=>{$('human').setAttribute('aria-pressed',String(compare=!compare));if(compare){reset();getMage()}dirty=true};
$('reset').onclick=reset;
$('coat').onclick=()=>{
 variant=(variant+1)%coatCount(s.id);$('coat').textContent=coatLabel(s.id,variant);dirty=true;
};
$('mouth').onclick=()=>{
 if(!actor)return;
 actor.openMouth=!actor.openMouth;
 $('mouth').setAttribute('aria-pressed',String(actor.openMouth));
 if(actor.openMouth&&!compare){
   previous=[yaw,pitch,k];
   [yaw,pitch,k]=oralViews[s.id]??(s.body==='crab'?[-1.28,-.18,3.7]:s.body==='slug'?[-1.05,-.23,2.8]:[-.59,-.13,s.body==='snake'||s.body==='bird'?5:2.5]);
   const index=model.rig.joints.findIndex(j=>['mandible','jaw','stomach','beak','oral','tube'].includes(j.name));
   if(index>=0)focus={index};
 }else if(previous){
   [yaw,pitch,k]=previous;previous=focus=null;
 }
 if(!playing)$('play').click();
 dirty=true;
};
$('frame').onclick=()=>{advance=true;dirty=true};
$('play').onclick=()=>{
 playing=!playing;$('frame').hidden=playing;$('play').setAttribute('aria-label',playing?'Pausar':'Reproducir');
 $('play').querySelector('path').setAttribute('d',playing?'M9 5v14m6-14v14':'M7 5l11 7-11 7Z');
};
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{if(actor)motion(b.dataset.mode)};
$('land').onclick=()=>motion(mode==='land'&&!s.grounded?'swim':'land');
$('afloat').onclick=()=>motion(mode==='afloat'?s.grounded?'land':'swim':'afloat');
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
 if(dialog.open||e.target.matches('select,input,button'))return;
 if(e.key==='ArrowLeft')step(-1);
 if(e.key==='ArrowRight')step(1);
 if(e.key===' ')$('play').click();
};
try{
 gpu=aquarium(canvas);resize();
 document.title=section+' · Hopping Dungeon';
 $('sectionName').textContent=section.toUpperCase();
 $('collection').textContent=section+' · '+ids.length;
 ids.forEach((id,i)=>{
   const name=species[id].name,b=document.createElement('button');
   $('animal').add(new Option(name,id));
   b.value=id;b.textContent=name;b.title=species[id].latin??reefNames[id]??latin[catalog.indexOf(species[id])];
   b.onclick=()=>{dialog.close();select(id)};
   $('entries').append(b);
 });
 filters();
 const start=new URLSearchParams(location.search).get('animal');
 select(ids.includes(start)?start:group==='aves'?'australian-pelican':'orca');requestAnimationFrame(tick);
}catch(e){error(e)}
