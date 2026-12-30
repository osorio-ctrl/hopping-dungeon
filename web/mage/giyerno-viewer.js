import {flightStep,rabbit} from './giyerno.js';
import {maneuvers,scoutOrigin} from './giyerno-air.js';
import {weaponMesh} from './weapons.js';
import {clamp} from '../world.js';

export const flights={hover:'Suspensión',climb:'Ascenso',glide:'Planeo en descenso',cruise:'Vuelo recto',back:'Retroceso'};
const controls={hover:{},climb:{rise:true,y:1},glide:{dive:true,y:1},cruise:{y:1},back:{y:-1}};
const level=()=>0;
export function demoFlight(id){
 return {lon:0,lat:0,altitude:1000,floor:0,heading:0,pitch:0,bank:0,beat:0,cloud:0,
   speed:maneuvers[id]?35:0,demoTrick:maneuvers[id]?id:null,wait:maneuvers[id]?.48:Infinity};
}
export function demoStep(a,id,dt){
 // An isolated stretch of open air. Use live inputs, the same clearance
 // check and the same spine as the game, without relocating the player.
 const prev=a.trick;
 flightStep(a,dt,controls[id]||controls.cruise,level);
 if(prev&&!a.trick)a.wait=1.25;
 if(Math.abs(a.altitude-1000)>800)a.altitude=1000;
}

const vertex=`#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 color;
uniform vec4 view;
uniform vec2 drift;
uniform bool dust;
out vec4 tint;
float hash(float v){return fract(sin(v*39.71)*4175.413);}
void main(){
 vec3 p=point;
 tint=vec4(color,1.);
 if(dust){
   float id=float(gl_VertexID)+1.;
   p=fract(vec3(hash(id),hash(id+571.),hash(id+1231.))-vec3(0.,drift)/20.)*20.-10.;
   tint=vec4(.83,.97,1.,.55*smoothstep(2.,4.,length(p)));
 }
 float x=cos(view.x)*p.x+sin(view.x)*p.y;
 float y=-sin(view.x)*p.x+cos(view.x)*p.y;
 float z=cos(view.y)*p.z+sin(view.y)*y;
 float w=view.z+cos(view.y)*y-sin(view.y)*p.z;
 gl_Position=vec4(1.68*x*view.w,1.68*z,w*.99-.25,w);
 gl_PointSize=clamp(9./max(w,.1),1.,3.);
}`;
const fragment=`#version 300 es
precision highp float;
in vec4 tint;
out vec4 pixel;
void main(){pixel=tint;}`;
function renderer(canvas){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:true});
 if(!gl)throw Error('Se necesita WebGL 2 para abrir el visor.');
 const program=gl.createProgram(),mesh=weaponMesh(15000);
 for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,src);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(program,shader);gl.deleteShader(shader);
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const uniforms=['view','dust','drift'].map(key=>gl.getUniformLocation(program,key));
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,15000*24,gl.DYNAMIC_DRAW);
 for(const i of [0,1]){
   gl.enableVertexAttribArray(i);
   gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12);
 }
 gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 return (a,angle,tilt,range,forward,up)=>{
   const scale=Math.min(devicePixelRatio,2);
   const w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale);
   if(!w||!h)return;
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   gl.viewport(0,0,w,h);
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   mesh.clear();
   rabbit(mesh,scoutOrigin(a),a.rig.yaw,a.beat,a.fold,a.poseBank,a.rig.pitch,1,a.rig);
   const data=mesh.array();
   gl.bufferSubData(gl.ARRAY_BUFFER,0,data);
   gl.uniform4f(uniforms[0],angle,tilt,range*Math.max(1,h/w),h/w);
   gl.uniform2f(uniforms[2],forward,up);
   gl.uniform1i(uniforms[1],0);
   gl.drawArrays(gl.TRIANGLES,0,data.length/6);
   gl.uniform1i(uniforms[1],1);
   gl.drawArrays(gl.POINTS,0,410);
 };
}

export function flightViewer(widget){
 const dialog=document.createElement('dialog');
 dialog.className='scoutStudio';
 dialog.setAttribute('aria-label','Visor de vuelo de Giyerno');
 dialog.innerHTML=`<div class="scoutBar"><b>GIYERNO</b><select aria-label="Vuelo o maniobra"></select>
   <button data-pause>Pausa</button><button data-exit>Volver</button></div>
   <canvas aria-label="Giyerno en vuelo"></canvas>
   <div class="scoutBar"><output></output><button data-slow aria-pressed="false">×0,3</button>
   <button data-less aria-label="Alejar">−</button><button data-more aria-label="Acercar">+</button>
   <button data-again>Repetir</button></div>`;
 document.body.append(dialog);
 const el=sel=>dialog.querySelector(sel),choice=el('select'),canvas=el('canvas'),pause=el('[data-pause]'),slow=el('[data-slow]');
 for(const [title,entries] of [['Vuelo',flights],['Maniobras automáticas',maneuvers]]){
   const group=document.createElement('optgroup');group.label=title;
   for(const [key,name] of Object.entries(entries))group.append(new Option(name,key));
   choice.append(group);
 }
 let draw,scout,request,prev,drag,paused=false,rate=1,angle=2.36,tilt=.24,range=3.2,forward=0,up=0;
 function reset(){
   scout=demoFlight(choice.value);prev=null;paused=false;pause.textContent='Pausa';
   demoStep(scout,choice.value,1/120);
 }
 function loop(t){
   const dt=prev&&!paused?Math.min(.08,(t-prev)/1000)*rate:0;prev=t;
   if(dt){
     demoStep(scout,choice.value,dt);
     forward=(forward+dt*scout.airSpeed*.22)%20;up=(up+dt*scout.vertical*.22)%20;
   }
   const text=paused?'En pausa':scout.trick?maneuvers[scout.trick.id]:
     scout.rig.glide>.8?'Planeo':scout.rig.hover>.7?'Suspensión':scout.rig.reverse>.7?'Retroceso':'Aleteo';
   if(el('output').value!==text)el('output').value=text;
   draw(scout,angle,tilt,range*(scout.demoTrick?1.56:1.14),forward,up);
   request=requestAnimationFrame(loop);
 }
 choice.onchange=el('[data-again]').onclick=reset;
 pause.onclick=()=>{paused=!paused;pause.textContent=paused?'Continuar':'Pausa'};
 slow.onclick=()=>{rate=rate===1?.3:1;slow.setAttribute('aria-pressed',String(rate<1))};
 const zoom=f=>range=clamp(range*f,1.85,7);
 el('[data-less]').onclick=()=>zoom(1.2);
 el('[data-more]').onclick=()=>zoom(1/1.2);
 canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))};
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e};
 canvas.onpointermove=e=>{
   if(drag?.pointerId!==e.pointerId)return;
   angle+=(e.clientX-drag.clientX)*.009;
   tilt=clamp(tilt+(e.clientY-drag.clientY)*.009,-1.52,1.52);drag=e;
 };
 canvas.onlostpointercapture=()=>{drag=null};
 dialog.onkeydown=e=>e.stopPropagation();
 dialog.onclose=()=>{cancelAnimationFrame(request);widget.useDefaultRenderLoop=true};
 el('[data-exit]').onclick=()=>dialog.close();
 document.getElementById('giyernoView').onclick=()=>{
   dialog.showModal();
   try{draw??=renderer(canvas)}catch(e){el('output').value=e.message;return}
   widget.useDefaultRenderLoop=false;reset();request=requestAnimationFrame(loop);
 };
}
