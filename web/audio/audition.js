import {motors} from './bank.js';
import {fleet} from '../leviatham/vehicles.js';
import {catalog} from '../fauna/species.js';
import {foley,swimSound} from './world.js';
import {animal,attackSound,profile} from './fauna.js';
const $=id=>document.getElementById(id);
let ctx,master,noise,session;
function silence(){
 if(master){
   master.gain.setTargetAtTime(0,ctx.currentTime,.012);
   const m=master;setTimeout(()=>m.disconnect(),85);
 }
 clearTimeout(session);
 document.querySelector('.active')?.classList.remove('active');
 $('status').textContent='En pausa';
}
function start(label,button){
 silence();
 if(!ctx){
   ctx=new AudioContext();
   noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
   const a=noise.getChannelData(0);
   for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
 }
 ctx.resume();
 master=ctx.createGain();master.gain.value=.47;
 master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
 $('status').textContent='▶  '+label;
 button.classList.add('active');
 session=setTimeout(silence,5200);
 return foley(ctx,master,noise,window.hdSamples);
}
$('stop').onclick=silence;
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()});
const entries=[...catalog].sort((a,b)=>a.name.localeCompare(b.name,'es'));
$('count').textContent='Fauna · '+entries.length+' perfiles';
for(const [i,s] of entries.entries())$('list').add(new Option(s.name,i));
const selected=()=>entries[$('list').selectedIndex];
$('list').onchange=()=>{$('source').textContent=profile(selected()).label};
$('list').onchange();
for(const name of ['play','ghost'])$(name).onclick=()=>{
 const s=selected();animal(start(s.name,$(name)).bank,s,1,0,name==='ghost');
};
const groups=[
 ['Ataques del animal seleccionado',{wet:'Ataque en agua',dry:'Ataque en tierra'}],
 ['Compañeros y gigantes',{flute:'Flauta',pet:'Giyerno',wings:'Despegue',leviatham:'Leviatham','giant-moth':'Polilla gigante','giant-rabbit':'Conejo gigante'}],
 ['El Errante',{anger:'Rabia',pain:'Dolor',joy:'Alegría',sad:'Tristeza'}],
 ['Armas y materiales',{drawDemo:'Tensar arco',bow:'Disparar flecha',arrowWood:'Flecha en madera',arrowRock:'Flecha en roca',swing:'Espada',shield:'Bloqueo',stone:'Picar piedra',skin:'Cortar piel',chop:'Cortar tronco',leaf:'Cortar hojas',fallWood:'Árbol al caer',rollDemo:'Roca rodando',dropDemo:'Caída de roca',timber:'Tronco rodando'}],
 ['Pasos y agua',{grass:'Césped',sand:'Arena',hard:'Roca',wood:'Madera',snow:'Nieve',water:'Agua',splash:'Salpicadura',swim:'Nadar'}],
 ['Motores',Object.fromEntries(fleet.map(({name,type})=>[motors[type],name]))],
 ['Londres y ambiente',{open:'Abrir puerta',close:'Cerrar puerta',tyres:'Neumáticos',crash:'Choque',horn:'Bocina',gust:'Ráfaga',leaves:'Viento en hojas',crickets:'Grillos',window:'Alta velocidad'}]
];
for(const [title,sounds] of groups){
 const box=document.createElement('section'),heading=document.createElement('h2'),grid=document.createElement('div');
 heading.textContent=title;grid.className='grid';box.append(heading,grid);$('sounds').append(box);
 for(const [key,label] of Object.entries(sounds)){
   const b=document.createElement('button');b.textContent=label;grid.append(b);
   b.onclick=()=>{
     const {cue,bank}=start(label,b);
     if(key==='wet'||key==='dry')attackSound(bank,selected(),key==='wet');
     else if(['leviatham','giant-rabbit','giant-moth'].includes(key))animal(bank,{id:key,size:300});
     else if(motors.includes(key)||key==='window'){
       bank.clip(key,.82,1,0,0,0,4.9,.04);
     }else if(key==='swim'){
       for(let i=0;i<5;i++){
         swimSound(bank,'entry',.8,i*.55);
         swimSound(bank,'exit',.65,i*.55+.28);
       }
     }else cue(key);
   };
 }
}
if(window.hdCredits)$('credits').textContent=window.hdCredits;
else Promise.all(['CREDITOS.txt','Animalworld-LICENSE.txt'].map(p=>fetch(new URL(p,import.meta.url)).then(r=>r.text())))
 .then(data=>$('credits').textContent=data.join('\n\n'));
