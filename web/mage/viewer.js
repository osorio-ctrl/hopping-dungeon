import {touchCamera} from './touch-camera.js';
import {rabbit} from './giyerno.js';
import {W,H,plane,expression,paint} from './face.js';
import {toolbelt} from './toolbelt.js';
import {weaponMesh,heldSword,heldBow,perchPoint,shot,fly} from './weapons.js';
import {errantGlb,actions as labels,duration as actionDuration} from './errant.js';
import {actionGlb} from "./export.js";
import {pose as controller} from './procedural.js';
import {software} from './software.js';
import {decode} from './skin.js';
import {bytes} from '../assets.js';
const $=id=>document.getElementById(id);
async function start(){
const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2',{alpha:true,antialias:true});

const binary=window.HD_ERRANT?new Uint8Array(await bytes('mage/errante.glb')):errantGlb(new Uint8Array(await bytes('mage/maga.glb')));
const rig=decode(binary);
const download=$('download');
let exportUrl;
download.onclick=()=>{
 exportUrl??=URL.createObjectURL(new Blob([actionGlb(binary)],{type:'model/gltf-binary'}));
 download.href=exportUrl;
};
const {data,offset,bones,palette}=rig;
const belt=gl?toolbelt($('stage')):null,tools=weaponMesh(18000);
const tool=belt?.tool;
if(tool)tool.preview=true;
let report,projectile,hitWidth;
const animate=expression(),pixels=paint(animate(0));
let look,closed=false;
canvas.addEventListener('pointermove',e=>{
 const r=canvas.getBoundingClientRect();
 look={x:((e.clientX-r.left)/r.width-.5)*2.65,y:(.5-(e.clientY-r.top)/r.height)*2.45};
 dirty=true;
});
canvas.addEventListener('pointerleave',()=>{look=null});
$('mood').onchange=$('intensity').oninput=()=>{dirty=true};
$('shut').onclick=()=>{
 closed=!closed;$('shut').setAttribute('aria-pressed',String(closed));dirty=true;
};
function gpu(){
function shader(type,source){let s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
const pr=gl.createProgram();
gl.attachShader(pr,shader(gl.VERTEX_SHADER,`#version 300 es
layout(location=0) in vec3 pos;
layout(location=1) in vec3 nor;
layout(location=2) in vec4 color;
layout(location=3) in vec4 joints;
layout(location=4) in vec4 weights;
uniform highp int kind;
uniform mat4 skin[111];
uniform vec3 center;
uniform vec4 cam;
uniform vec2 ratio;
out vec3 col,n,p,v;
out float printed;
vec3 turn(vec3 a){
 vec3 b=vec3(cam.x*a.x+cam.y*a.z,a.y,-cam.y*a.x+cam.x*a.z);
 return vec3(b.x,cam.z*b.y-cam.w*b.z,cam.w*b.y+cam.z*b.z);
}
void main(){
 printed=0.;
 if(kind==-1){
   v=turn(vec3(-pos.y,pos.z,pos.x)*(40./2.15)-center);
   gl_Position=vec4(v.xy*ratio+vec2(0.,.032),-v.z/130.,1.);
   col=color.rgb;return;
 }
 p=pos*40.;printed=abs(p.z-${plane})<.004?1.:0.;
 mat4 bone=skin[int(joints.x)]*weights.x;
 bone+=skin[int(joints.y)]*weights.y+skin[int(joints.z)]*weights.z+skin[int(joints.w)]*weights.w;
 v=turn((bone*vec4(pos,1.)).xyz*40.-center);
 gl_Position=vec4(v.xy*ratio+vec2(0.,.032),-v.z/130.,1.);
 col=mix(12.92*color.rgb,1.055*pow(color.rgb,vec3(1./2.4))-.055,greaterThan(color.rgb,vec3(.0031308)));
 n=turn(normalize(mat3(bone)*nor));
}`))
gl.attachShader(pr,shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
in vec3 col,n,p,v;
in float printed;
uniform highp int kind;
uniform sampler2D portraitMap;
out vec4 frag;
void main(){
 vec3 rgb=col;
 if(kind==2)rgb=col*1.32+.07;
 if(kind==1)rgb+=vec3(.06,.005,.015);
 if(printed>.99)rgb=texture(portraitMap,(p.xy-vec2(-6.,43.))/vec2(12.,9.)).rgb;
 frag=vec4(rgb,1.);
}`))
gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);
const loc=name=>gl.getUniformLocation(pr,name),cam=loc("cam"),ratio=loc("ratio"),kind=loc("kind")
const ink=gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D,ink);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
const mesh=data.meshes.map(m=>{
 const q=m.primitives[0],vao=gl.createVertexArray();gl.bindVertexArray(vao);
 function buffer(i,target){
 const a=data.accessors[i],b=data.bufferViews[a.bufferView],h=gl.createBuffer();gl.bindBuffer(target,h);gl.bufferData(target,binary.subarray(offset+b.byteOffset,offset+b.byteOffset+b.byteLength),gl.STATIC_DRAW);return a}
 ;['POSITION','NORMAL','COLOR_0','JOINTS_0','WEIGHTS_0'].forEach((name,i)=>{const a=buffer(q.attributes[name],gl.ARRAY_BUFFER);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i>=2?4:3,a.componentType,!!a.normalized,0,0)});
 let a=buffer(q.indices,gl.ELEMENT_ARRAY_BUFFER);return {vao,a,k:q.material,name:m.name}
})
const equipment=gl.createVertexArray(),stream=gl.createBuffer();
gl.bindVertexArray(equipment);gl.bindBuffer(gl.ARRAY_BUFFER,stream);
for(const i of [0,2]){
 gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*6);
}
gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE)
const palette=loc('skin[0]'),centerLoc=loc('center');
return (pose,center,cx,sx,cy,sy,unit,visible)=>{
 const w=canvas.width,h=canvas.height;
 gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.uniform4f(cam,cx,sx,cy,sy);
 gl.uniform3fv(centerLoc,center);
 gl.uniformMatrix4fv(palette,false,pose);
 gl.uniform2f(ratio,2*unit/w,2*unit/h);
 for(const m of mesh){
   if(!visible(m.name))continue;
   gl.uniform1i(kind,m.k);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.a.count,m.a.componentType,0);
 }
 const vertices=tools.array();
 if(vertices.length){
   gl.uniform1i(kind,-1);gl.bindVertexArray(equipment);gl.bindBuffer(gl.ARRAY_BUFFER,stream);
   gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.DYNAMIC_DRAW);
   gl.disable(gl.CULL_FACE);gl.drawArrays(gl.TRIANGLES,0,vertices.length/6);gl.enable(gl.CULL_FACE);
 }
};
}
const render=gl?gpu():software(canvas,binary,data,offset,pixels);
function visible(name){
 return name!=='Asiento'||action==='Sit';
}
const query=new URLSearchParams(document.body.dataset.preview||location.search);
if(document.body.dataset.initial)query.set('action',document.body.dataset.initial);
const angle={Idle:.32,Walk:.72,Run:1.1,Jump:.86,Dodge:1.06,Sit:.83,Swim:1.04};
let portrait=false;
let manual=false,yaw=.52,pitch=.14,zoom=1,spin=false,showBones=false;
const focus={lon:0,lat:0,range:8,tool};
const secondsFor=()=>actionDuration(rig,action);
let action='Idle',phase=0,playing=true,last=0,dirty=true;
let simulate=controller(null,null,rig),actionTime=0;
function previewAction(dt){
 // The action clock can wrap or change without resetting the physical clock.
 const duration=secondsFor(),target=phase*duration;
 if(dt>0&&target<actionTime)actionTime-=duration;
 const wind=Number($('crosswind').value);
 const steps=Math.max(1,Math.ceil((target-actionTime)*60-1e-6));
 const h=Math.max(0,target-actionTime)/steps;
 for(let k=0;k<steps;k++){
   actionTime+=h;
   const t=Math.min(1,actionTime/duration);
   report=simulate(action,t<0?t+1:t,h,focus,0,0,()=>0,{u:0,v:-wind});
 }
 actionTime=target;
}
// A deliberate time seek replays the physics from the start of the take.
// Changes to wind, camera, playback rate or action keep the current state.
function seek(t){
 play(false);phase=t;
 simulate=controller(null,null,rig);actionTime=0;
 dirty=true;
}
$('crosswind').oninput=()=>{
 const wind=Number($('crosswind').value);
 $('windSpeed').value=(wind<0?'← ':wind>0?'→ ':'')+Math.abs(wind)+' m/s';
 dirty=true;
};
const centers={Jump:46,Sit:28,Swim:17,Fall:36,Dodge:28};
const radius={Jump:120,Swim:94,Fall:86,Dodge:98};
const lines=bones.filter(b=>b.parent&&!['Hips','Eyes','Skirt','Staff'].includes(b.name)&&bones.indexOf(b)<=26&&!b.name.startsWith('Reserved')&&!b.name.startsWith('Mechon')).map(b=>{
  const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
  dot.setAttribute('fill','#fff1bb');dot.setAttribute('stroke','#422153');dot.setAttribute('r','3.6');
  const el=document.createElementNS('http://www.w3.org/2000/svg','path');
  el.setAttribute('stroke','#72fffc');el.setAttribute('stroke-width','3');el.setAttribute('stroke-linecap','round');
  $('skeleton').append(el,dot);
  return {b,el,dot};
});
function draw(dt=0){
 const w=canvas.width,h=canvas.height;
 const unit=portrait?Math.min(w/40,h/35)*zoom:Math.min(w/(radius[action]||64),h/(radius[action]||88))*zoom;
 const cx=Math.cos(yaw),sx=Math.sin(yaw),cy=Math.cos(pitch),sy=Math.sin(pitch);
 const center=[0,centers[action]||36,0];
 hitWidth=unit*9;
 const perched=tool?.id==='flute'&&tool.perch&&!tool.block;
 focus.lookAt=perched?{x:.78,y:-.56}:look&&{x:look.x*cx,y:look.y};
 previewAction(dt);
 paint(animate(dt||.05,{action,tool,companion:{perched},look:report.eyes,closed,mood:$('mood').value,strength:+$('intensity').value/100}),pixels);
 tools.clear();
 const joints=report.joints;
 if(tool?.shield)tools.shield(joints,Math.PI/2,tool.guardMix,0,1,tool.id==='bow'||tool.id==='flute'&&!tool.perch);
 if(tool?.id==='flute'){
   tools.flute(joints,tool.block||tool.perch,Math.PI/2,1);
   if(tool.perch&&!tool.block)rabbit(tools,perchPoint(joints),Math.PI/2,performance.now()*.009,.94);
 }
 if(tool?.id==='sword')tools.sword(heldSword(joints,Math.PI/2,tool.guardMix,tool));
 if(tool?.id==='bow'){
   const {grip,dir,nock}=heldBow(joints,Math.PI/2,tool.guardMix,1);
   tools.bow(grip,nock,dir,!projectile&&!tool.block&&tool.guardMix<.02);
   if(tool.fire){projectile=shot(joints[26],dir,tool.fire);tool.fire=null}
   if(projectile)tools.arrow(projectile.p,projectile.axis);
 }
 const pose=palette();
 if(portrait){const head=bones.find(b=>b.name==='Head').global;for(let i=0;i<3;i++)center[i]=40*head[12+i]+10*head[4+i];}
 render(pose,center,cx,sx,cy,sy,unit,visible);
 if(showBones){
   const point=b=>{
     const [x,y,z]=center.map((v,i)=>40*b.global[12+i]-v);
     return [w/2+unit*(cx*x+sx*z),h*.484-unit*(cy*y-sy*(-sx*x+cx*z))].join(' ');
   };
   for(const {b,el,dot} of lines){
     const [x,y]=point(b).split(' ');
     dot.setAttribute('cx',x);dot.setAttribute('cy',y);
     dot.style.display=el.style.display='';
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
 let dt=last?Math.min(.12,(t-last)/1000):0;
 last=t;
 if(belt)dt*=belt.focus(dt);
 if(playing)phase=(phase+dt*Number($('speed').value)/secondsFor())%1;
 if(spin)yaw+=dt*.62;
 if(belt){
   belt.tick(dt);tool.pitch=tool.y*.85;
   belt.show(!portrait,canvas.clientWidth/2,35);
   if(projectile){
     fly(projectile,dt,[0,0,0],()=>false);
     if(projectile.age>.45||tool.id!=='bow')projectile=null;
   }
   if(tool.serial!==belt.last||tool.id!=='none'||tool.shield||tool.block!==belt.raised)dirty=true;
   belt.last=tool.serial;belt.raised=tool.block;
 }
 if(playing||spin||dirty)draw(playing?dt:0);
 requestAnimationFrame(tick);
}
function play(b){playing=b;$('play').textContent=b?'Pausar':'Reproducir';}
function change(name,notify=true){
 if(notify&&window.parent!==window)window.parent.postMessage({mageClip:name},'*');
 if(!manual&&!spin)yaw=angle[name]??.52;
 action=name;phase=0;dirty=true;
 actionTime=0;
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
$('download').hidden=window.parent!==window;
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
$('face').onclick=()=>{portrait=!portrait;if(portrait){manual=true;rotate(false);yaw=0;pitch=0}$('face').setAttribute('aria-pressed',String(portrait));zoom=1;dirty=true;};
$('reset').onclick=()=>{portrait=false;$('face').setAttribute('aria-pressed','false');manual=false;rotate(false);yaw=angle[action]??.52;pitch=.14;zoom=1;dirty=true;};
const points=new Map(),lim=(x,a,b)=>Math.min(b,Math.max(x,a));
function distance(){let [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y);}
function scale(f){zoom=lim(f*zoom,.5,3);dirty=true;}
canvas.oncontextmenu=e=>e.preventDefault();
const armed=()=>tool&&tool.id!=='none'&&!portrait;
let touchHead,touchFlute;
function overHead(e){
 if(belt&&!portrait&&!e.button){
   const r=canvas.getBoundingClientRect();
   if(Math.abs((e.clientX-r.left)/r.width-.5)*canvas.width<hitWidth&&
      Math.abs((e.clientY-r.top)/r.height-.5)*canvas.height<4*hitWidth){
     return true;
   }
 }
 return false;
}
const resetTouch=touchCamera(canvas,ids=>{
 touchHead=touchFlute=null;
 for(const id of ids)points.delete(id);
 if(tool&&(ids.includes(tool.pointer)||ids.includes(tool.guardPointer)))belt.cancel();
 manual=true;rotate(false);
},(dx,dy)=>{
 yaw+=dx*.009;pitch=lim(pitch+dy*.009,-1.45,1.45);dirty=true;
},delta=>scale(Math.exp(-delta)));
canvas.onpointerdown=e=>{
 if(overHead(e)){
   if(e.pointerType==='touch'){touchHead=e.pointerId;return}
   belt.reveal();
   if(armed())return;
 }
 if(belt?.guard(e)){canvas.setPointerCapture(e.pointerId);return}
 if(armed()&&tool.id==='flute'&&e.button===0){
   if(e.pointerType==='touch'){touchFlute=e.pointerId;return}
   tool.perch=!tool.perch;dirty=true;return;
 }
 if(armed()&&!tool.block&&e.button===0){
   canvas.setPointerCapture(e.pointerId);tool.down=true;tool.pointer=e.pointerId;
   belt.point(e,canvas.getBoundingClientRect());return;
 }
 if(e.pointerType==='touch')return;
 manual=true;rotate(false);canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,e);};
canvas.onpointerup=e=>{
 if(e.pointerId===touchHead){touchHead=null;belt.reveal();return}
 if(e.pointerId===touchFlute){touchFlute=null;tool.perch=!tool.perch;dirty=true;return}
 if(belt?.unguard(e)||tool?.pointer!==e.pointerId)return;
 if(tool.id==='bow')tool.fire=Math.max(.24,tool.pull);
 tool.down=false;tool.pointer=null;tool.held=0;
};
canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 if(e.pointerId===touchHead)touchHead=null;
 if(e.pointerId===touchFlute)touchFlute=null;
 belt?.unguard(e);
 if(tool?.pointer===e.pointerId)belt.cancel();
 points.delete(e.pointerId);
};
canvas.onpointermove=e=>{
 if(!points.has(e.pointerId)){
   if(armed())belt.point(e,canvas.getBoundingClientRect());
   return;
 }
 const prev=points.get(e.pointerId),dist=points.size>1?distance():0;
 points.set(e.pointerId,e);
 if(dist>0)return scale(distance()/dist);
 yaw+=(e.x-prev.x)*.009;pitch=lim(pitch+(e.y-prev.y)*.009,-1.45,1.45);dirty=true;
};
for(const target of belt?[canvas,belt.bar]:[canvas])target.onwheel=e=>{if(belt&&!portrait&&e.shiftKey)return belt.wheel(e);e.preventDefault();scale(Math.exp(-e.deltaY*.001));};
window.onblur=()=>{resetTouch();touchHead=touchFlute=null;belt?.cancel()};
window.onkeydown=e=>{
 if(e.key==='Escape'&&window.parent!==window)window.parent.postMessage({closeMage:true},'*');
 if(e.target.matches('select,input,button,a'))return;
 if(belt&&/^[12345]$/.test(e.key))belt.select(+e.key-1);
 if(e.key==='ArrowLeft')step(-1);
 if(e.key==='ArrowRight')step(1);
 if(e.key===' '){e.preventDefault();play(!playing);}
 if(e.key==='+')scale(1.1);
 if(e.key==='-')scale(.91);
};
change(Object.hasOwn(labels,query.get('action'))?query.get('action'):'Idle',false);
if(query.get('face')==='1')$('face').click();
if([...$('mood').options].some(o=>o.value===query.get('mood')))$('mood').value=query.get('mood');
$('msg').hidden=true;resize();draw();requestAnimationFrame(tick);
}
start().catch(e=>{$('msg').textContent='No se pudo abrir el personaje. '+e.message;console.error(e);});
