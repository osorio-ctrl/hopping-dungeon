import {hairDynamics,airborne} from './hair.js';
import {actionGlb} from "./export.js";
import {pose as controller,twist} from './procedural.js';
import {gestureName,styleOf} from './gestures.js';
import {book,recipe,balls,ballDuration} from '../magic/book.js';
import {point} from '../magic/field.js';
import {software} from './software.js';
import {decode} from './skin.js';
import {actions as labels,actionDuration,sampleAction} from './handling.js';
import {bytes} from '../assets.js';
const $=id=>document.getElementById(id);
async function start(){
const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2',{alpha:true,antialias:true});

const binary=new Uint8Array(await bytes('mage/maga.glb'));
const rig=decode(binary);
const download=$('download');
let exportUrl;
download.onclick=()=>{
 exportUrl??=URL.createObjectURL(new Blob([actionGlb(binary)],{type:'model/gltf-binary'}));
 download.href=exportUrl;
};
const {data,offset,bones,palette}=rig;
const joints=bones.map(b=>b.local);
let staff=false;
function gpu(){
function shader(type,source){let s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
const pr=gl.createProgram();
gl.attachShader(pr,shader(gl.VERTEX_SHADER,`#version 300 es
layout(location=0) in vec3 pos;
layout(location=1) in vec3 nor;
layout(location=2) in vec4 color;
layout(location=3) in vec4 joints;
layout(location=4) in vec4 weights;
uniform mat4 skin[48];
uniform vec3 center;
uniform vec4 cam;
uniform vec2 ratio;
out vec3 col,n,p,v;
vec3 turn(vec3 a){
 vec3 b=vec3(cam.x*a.x+cam.y*a.z,a.y,-cam.y*a.x+cam.x*a.z);
 return vec3(b.x,cam.z*b.y-cam.w*b.z,cam.w*b.y+cam.z*b.z);
}
void main(){
 p=pos*40.;
 mat4 bone=skin[int(joints.x)]*weights.x;
 if(weights.y>0.)bone+=skin[int(joints.y)]*weights.y;
 v=turn((bone*vec4(pos,1.)).xyz*40.-center);
 gl_Position=vec4(v.xy*ratio+vec2(0.,.032),-v.z/130.,1.);
 col=mix(12.92*color.rgb,1.055*pow(color.rgb,vec3(1./2.4))-.055,greaterThan(color.rgb,vec3(.0031308)));
 n=turn(normalize(mat3(bone)*nor));
}`))
gl.attachShader(pr,shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
in vec3 col,n,p,v;
uniform int kind;
out vec4 frag;
void main(){
 vec3 rgb=col;
 if(kind==2)rgb=col*1.32+.07;
 if(kind==1)rgb+=vec3(.06,.005,.015);
 frag=vec4(rgb,1.);
}`))
gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);
const loc=name=>gl.getUniformLocation(pr,name),cam=loc("cam"),ratio=loc("ratio"),kind=loc("kind")
const mesh=data.meshes.map(m=>{
 const q=m.primitives[0],vao=gl.createVertexArray();gl.bindVertexArray(vao);
 function buffer(i,target){
 const a=data.accessors[i],b=data.bufferViews[a.bufferView],h=gl.createBuffer();gl.bindBuffer(target,h);gl.bufferData(target,binary.subarray(offset+b.byteOffset,offset+b.byteOffset+b.byteLength),gl.STATIC_DRAW);return a}
 ;['POSITION','NORMAL','COLOR_0','JOINTS_0','WEIGHTS_0'].forEach((name,i)=>{const a=buffer(q.attributes[name],gl.ARRAY_BUFFER);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i>=2?4:3,a.componentType,!!a.normalized,0,0)});
 let a=buffer(q.indices,gl.ELEMENT_ARRAY_BUFFER);return {vao,a,k:q.material,name:m.name}
})
gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE)
const palette=loc('skin[0]'),centerLoc=loc('center');
return (pose,center,cx,sx,cy,sy,unit,visible)=>{
 const w=canvas.width,h=canvas.height;
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.uniform4f(cam,cx,sx,cy,sy);
 gl.uniform3fv(centerLoc,center);
 gl.uniformMatrix4fv(palette,false,pose);
 gl.uniform2f(ratio,2*unit/w,2*unit/h);
 for(const m of mesh){
   if(!visible(m.name))continue;
   gl.uniform1i(kind,m.k);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.a.count,m.a.componentType,0);
 }
};
}
const render=gl?gpu():software(canvas,binary,data,offset);
function visible(name){
 if(name==='Vara'||name==='Gema')return staff;
 if(magic)return name!=='Asiento'&&name!=='Efectos';
 if(name==='Asiento')return action==='Sit';
 if(name==='Efectos')return ['Attack','Charge','Spell','Shield','Swim'].includes(action);
 return true;
}
const query=new URLSearchParams(document.body.dataset.preview||location.search);
if(document.body.dataset.initial)query.set('action',document.body.dataset.initial);
const angle={Draw:1.17,Idle:.39,Sit:.83,Run:1.23,Jump:.86,Dodge:1.06,Spell:.53,Shield:1.13,Fly:1.19,Swim:1.04,Charge:.76};
let portrait=false;
let manual=false,yaw=.52,pitch=.14,zoom=1,spin=false,showBones=false;
let magic=false,spell=recipe(10),simulate,preview,previewTime=-1,report;
const focus={lon:0,lat:0,range:8};
const secondsFor=()=>magic?preview.duration:actionDuration(rig,action);
function previewPose(){
 const targetTime=phase*preview.duration;
 // Rewind and replay the same matcher on seek. A paused camera orbit must
 // not add time to any of the springs.
 if(previewTime<0||targetTime<previewTime){
   simulate=controller(null,null,rig,hair);previewTime=0;
   simulate('Idle',0,0,focus,0,0,()=>0,{u:0,v:0},null);
   report=null;
 }
 const yaw=+$('direction').value*Math.PI/180,alt=+$('altitude').value*Math.PI/180;
 preview.target=point(focus,12*Math.cos(yaw),-12*Math.sin(yaw));
 const surface=(x,y)=>Math.abs(x)+Math.abs(y)>.00004?2+12*Math.tan(alt):0;
 while(!report||targetTime>previewTime+1e-7){
   const dt=Math.min(1/48,targetTime-previewTime);
   previewTime+=dt;preview.progress=previewTime/preview.duration;
   report=simulate('Spell',preview.progress,dt,focus,0,0,surface,{u:1.5,v:-.65},preview);
 }
 staff=report.staff;
 const info=report.motion;
 $('source').textContent=info.handling?(info.handling==='draw'?'Sacando el bastón':'Guardando el bastón'):gestureName(spell)+' · Base '+labels[info.source]+' · f'+(info.frame+1);
 return palette();
}
let action='Idle',phase=0,playing=true,last=0,dirty=true;
let hair=hairDynamics(),actionTime=0;
function previewAction(dt){
 // The action clock can wrap or change without resetting the physical clock.
 const duration=secondsFor(),target=phase*duration;
 if(dt>0&&target<actionTime)actionTime-=duration;
 const wind=Number($('crosswind').value);
 do{
   const h=Math.min(1/60,Math.max(0,target-actionTime));
   actionTime+=h;
   const t=actionTime/duration;
   staff=sampleAction(rig,joints,action,t<0?t+1:t,twist);
   hair(joints,bones[4].global,h,action,wind,0);
 }while(target-actionTime>1e-7);
}
// A deliberate time seek replays the physics from the start of the take.
// Changes to wind, camera, playback rate or action keep the current state.
function seek(t){
 play(false);phase=t;
 if(!magic){hair=hairDynamics();actionTime=0}
 dirty=true;
}
$('crosswind').oninput=()=>{
 const wind=Number($('crosswind').value);
 $('windSpeed').value=(wind<0?'← ':wind>0?'→ ':'')+Math.abs(wind)+' m/s';
 dirty=true;
};
const centers={Jump:46,Sit:28,Swim:17,Fly:37,Fall:42,Dodge:28,Charge:39};
const radius={Draw:106,Jump:120,Attack:114,Spell:144,Fly:102,Swim:111,Fall:104,Dodge:107,Charge:110,Shield:102};
const lines=bones.filter(b=>b.parent&&!['Hips','Eyes','Skirt','Staff'].includes(b.name)&&bones.indexOf(b)<=bones.findIndex(k=>k.name==='Ruby')).map(b=>{
  const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
  dot.setAttribute('fill','#fff1bb');dot.setAttribute('stroke','#422153');dot.setAttribute('r','3.6');
  const el=document.createElementNS('http://www.w3.org/2000/svg','path');
  el.setAttribute('stroke','#72fffc');el.setAttribute('stroke-width','3');el.setAttribute('stroke-linecap','round');
  $('skeleton').append(el,dot);
  return {b,el,dot};
});
function draw(dt=0){
 const w=canvas.width,h=canvas.height;
 const unit=portrait?Math.min(w/65,h/43)*zoom:magic?Math.min(w/109,h/101)*zoom:Math.min(w/(radius[action]||88),h/(radius[action]||83))*zoom;
 const cx=Math.cos(yaw),sx=Math.sin(yaw),cy=Math.cos(pitch),sy=Math.sin(pitch);
 const center=magic?[0,37,4]:[0,centers[action]||33,action==='Spell'?18:0];
 if(!magic)previewAction(dt);
 const pose=magic?previewPose():palette();
 if(portrait){const head=bones.find(b=>b.name==='Head').global;for(let i=0;i<3;i++)center[i]=40*head[12+i]+11.5*head[4+i];}
 render(pose,center,cx,sx,cy,sy,unit,visible);
 if(showBones){
   const point=b=>{
     const [x,y,z]=center.map((v,i)=>40*b.global[12+i]-v);
     return [w/2+unit*(cx*x+sx*z),h*.484-unit*(cy*y-sy*(-sx*x+cx*z))].join(' ');
   };
   for(const {b,el,dot} of lines){
     const [x,y]=point(b).split(' ');
     dot.setAttribute('cx',x);dot.setAttribute('cy',y);
     dot.style.display=el.style.display=b.name==='Ruby'&&!staff?'none':'';
     el.setAttribute('d',b.global[0]**2+b.global[1]**2+b.global[2]**2<.001?'':'M'+point(b.parent)+' L'+point(b));
   }
 }
 const seconds=secondsFor();
 $('time').textContent=(phase*seconds).toFixed(2)+' / '+seconds.toFixed(2)+' s';
 $('seek').value=String(Math.round(phase*1000));
 dirty=false;
}
function resize(){
 const s=Math.min(devicePixelRatio,2,gl?2:1080/Math.max(canvas.clientWidth,canvas.clientHeight));
 canvas.width=Math.round(canvas.clientWidth*s);
 canvas.height=Math.round(canvas.clientHeight*s);
 $('skeleton').setAttribute('viewBox','0 0 '+canvas.width+' '+canvas.height);
 dirty=true;
}
new ResizeObserver(resize).observe(canvas);
function tick(t){
 const dt=last?Math.min(.12,(t-last)/1000):0;
 last=t;
 if(playing)phase=(phase+dt*Number($('speed').value)/secondsFor())%1;
 if(spin)yaw+=dt*.62;
 if(playing||spin||dirty)draw(playing?dt:0);
 requestAnimationFrame(tick);
}
function play(b){playing=b;$('play').textContent=b?'Pausar':'Reproducir';}
function mode(enabled){
 magic=enabled;
 $('breeze').hidden=true;
 $('classic').setAttribute('aria-pressed',!enabled);
 $('sorcery').setAttribute('aria-pressed',enabled);
 $('gestures').hidden=!enabled;$('clips').hidden=enabled;
 $('download').hidden=enabled||window.parent!==window||!!window.HD_FILES;
}
function choose(p){
 mode(true);spell=p;
 $('spell').value=p.id;
 const level=+$('intensity').value;
 const heavy=['void','lava','stone'].includes(p.family);
 preview={spell,level,duration:p.ball?ballDuration(p.op):((heavy?.65:.37)+level*.072)*2.03,channel:!p.ball&&['solar','water','current','healray'].includes(p.op)};
 previewTime=-1;dirty=true;phase=0;
 if(!manual&&!spin)yaw=({sky:.17,summon:.19,orb:.21,open:.11,beam:1.07,stream:1.03})[styleOf(p)]??.56;
 $('title').textContent=p.name;
 $('world').href='./index.html?range=16';
 for(const b of $('poses').children)b.setAttribute('aria-pressed',b.dataset.style===styleOf(p));
 play(true);
}
const catalogue=[...book,...balls];
for(const p of catalogue.sort((a,b)=>a.name.localeCompare(b.name,'es')))$('spell').add(new Option(p.name,p.id));
for(const id of [0,153,10,34,136,51,18,55,104,187,17,255,30,170]){
 const p=book.find(s=>s.id===id);
 const b=document.createElement('button');b.textContent=gestureName(p);b.dataset.style=styleOf(p);
 b.onclick=()=>choose(p);$('poses').append(b);
}
$('classic').onclick=()=>change(action,false);
$('sorcery').onclick=()=>choose(spell);
$('spell').onchange=()=>choose(catalogue.find(p=>p.id===+$('spell').value));
$('intensity').onchange=()=>choose(spell);
$('direction').oninput=$('altitude').oninput=()=>{previewTime=-1;dirty=true};
function change(name,notify=true){
 mode(false);
 if(notify&&window.parent!==window)window.parent.postMessage({mageClip:name},'*');
 if(!manual&&!spin)yaw=angle[name]??.52;
 action=name;phase=0;dirty=true;
 actionTime=0;$('breeze').hidden=!airborne(name)&&!Number($('crosswind').value);
 $('title').textContent=labels[name];
 $('world').href='./index.html?action='+name+'&block=1&range=16';
 for(const b of $('clips').children)b.setAttribute('aria-pressed',String(b.dataset.clip===name));
 play(true);
}
for(const [i,[name,label]] of Object.entries(labels).entries()){
 const b=document.createElement('button');
 b.dataset.clip=name;
 const num=document.createElement('span');
 num.textContent=String(i+1).padStart(2,'0');
 b.append(num,label);
 b.onclick=()=>change(name);
 $('clips').append(b);
}
$('download').hidden=window.parent!==window||!!window.HD_FILES;
$('world').hidden=window.RUBI_SITE || window.parent!==window || location.protocol==='file:' || !!window.HD_FILES;
$('seek').oninput=()=>seek(+$('seek').value/1000);
$('play').onclick=()=>play(!playing);
function step(d){
 const target=Math.max(0,Math.min(1,phase+d/(24*secondsFor())));
 if(target<phase)seek(target);
 else{play(false);phase=target;dirty=true}
}
$('prev').onclick=()=>step(-1);
$('next').onclick=()=>step(1);
function rotate(b){spin=b;$('spin').setAttribute('aria-pressed',String(b));}
$('spin').onclick=()=>rotate(!spin);
$('bones').onclick=()=>{
 showBones=!showBones;$('bones').setAttribute('aria-pressed',String(showBones));
 $('skeleton').style.display=showBones?'block':'none';dirty=true;
};
$('face').onclick=()=>{portrait=!portrait;$('face').setAttribute('aria-pressed',String(portrait));zoom=1;dirty=true;};
$('reset').onclick=()=>{portrait=false;$('face').setAttribute('aria-pressed','false');manual=false;rotate(false);yaw=angle[action]??.52;pitch=.14;zoom=1;dirty=true;};
const points=new Map(),lim=(x,a,b)=>Math.min(b,Math.max(x,a));
function distance(){let [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y);}
function scale(f){zoom=lim(f*zoom,.5,3);dirty=true;}
canvas.onpointerdown=e=>{manual=true;rotate(false);canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,e);};
canvas.onlostpointercapture=e=>points.delete(e.pointerId);
canvas.onpointermove=e=>{
 if(!points.has(e.pointerId))return;
 const prev=points.get(e.pointerId),dist=points.size>1?distance():0;
 points.set(e.pointerId,e);
 if(dist>0)return scale(distance()/dist);
 yaw+=(e.x-prev.x)*.009;pitch=lim(pitch+(e.y-prev.y)*.009,-1.45,1.45);dirty=true;
};
canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.001));};
window.onkeydown=e=>{
 if(e.key==='Escape'&&window.parent!==window)window.parent.postMessage({closeMage:true},'*');
 if(e.target.matches('select,input,button,a'))return;
 if(e.key==='ArrowLeft')step(-1);
 if(e.key==='ArrowRight')step(1);
 if(e.key===' '){e.preventDefault();play(!playing);}
 if(e.key==='+')scale(1.1);
 if(e.key==='-')scale(.91);
};
change(Object.hasOwn(labels,query.get('action'))?query.get('action'):'Idle',false);
if(['1','2','3'].includes(query.get('level')))$('intensity').value=query.get('level');
if(query.has('magic'))choose(catalogue.find(p=>p.id===+query.get('magic'))||spell);
$('msg').hidden=true;resize();draw();requestAnimationFrame(tick);
}
start().catch(e=>{$('msg').textContent='No se pudo abrir el personaje. '+e.message;console.error(e);});
