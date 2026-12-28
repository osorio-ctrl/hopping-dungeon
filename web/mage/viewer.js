import {decode} from './skin.js';
import {labels} from './clips.js';
import {bytes} from '../assets.js';
const $=id=>document.getElementById(id);
async function start(){
const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
if(!gl)throw Error('El visor necesita WebGL 2.');
const binary=new Uint8Array(await bytes('mage/maga.glb'));
const {data,offset,bones,clips,sample}=decode(binary);
function shader(type,source){let s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
const pr=gl.createProgram();
gl.attachShader(pr,shader(gl.VERTEX_SHADER,`#version 300 es
layout(location=0) in vec3 pos;
layout(location=1) in vec3 nor;
layout(location=2) in vec4 color;
layout(location=3) in vec4 joints;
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
 mat4 bone=skin[int(joints.x)];
 v=turn((bone*vec4(pos,1.)).xyz*40.-center);
 gl_Position=vec4(v.xy*ratio+vec2(0.,.032),-v.z/130.,1.);
 col=color.rgb;n=turn(normalize(mat3(bone)*nor));
}`))
gl.attachShader(pr,shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
in vec3 col,n,p,v;
uniform int kind;
out vec4 frag;
void main(){
 vec3 c=pow(col,vec3(.454545));
 vec3 L=normalize(vec3(-.48,.84,.64));
 float key=max(dot(n,L),0.);
 float rim=max(dot(n,normalize(vec3(.56,.76,-.38))),0.);
 vec3 light=vec3(.75,.72,.8)+key*vec3(.47,.44,.37)+rim*vec3(.33,.27,.25);
 vec3 rgb=c*light;
 float gold=step(.25,c.r-c.b)*step(.47,c.g);
 float top=max(n.y,0.);
 rgb+=gold*vec3(.09,.05,.01)*(.5+top);
 if(kind==1){rgb+=vec3(.075,.005,.015);rgb*=vec3(1.12,1.,1.);}
 if(kind==2)rgb=c*1.32+.07;
 vec3 grid=fract(p+vec3(.5,0.,.5));
 vec3 g=min(grid,1.-grid);
 float dist=max(min(g.x,g.y),max(min(g.x,g.z),min(g.y,g.z)));
 float edge=1.-smoothstep(.0,.09,dist);
 rgb*=1.-edge*.075;
 rgb+=.037*vec3(1.,.85,.66)*pow(1.-abs(n.z),3.)+.025*vec3(1.,.7,.25)*top;
 float ruby=length(p-vec3(28.,43.5,11.));
 rgb+=vec3(.18,.016,.02)*exp(-.15*ruby);
 frag=vec4(rgb,1.);
}`))
gl.linkProgram(pr);gl.useProgram(pr);
const loc=name=>gl.getUniformLocation(pr,name),cam=loc("cam"),ratio=loc("ratio"),kind=loc("kind")
const mesh=data.meshes.map(m=>{
 const q=m.primitives[0],vao=gl.createVertexArray();gl.bindVertexArray(vao);
 function buffer(i,target){
 const a=data.accessors[i],b=data.bufferViews[a.bufferView],h=gl.createBuffer();gl.bindBuffer(target,h);gl.bufferData(target,binary.subarray(offset+b.byteOffset,offset+b.byteOffset+b.byteLength),gl.STATIC_DRAW);return a}
 ;['POSITION','NORMAL','COLOR_0','JOINTS_0'].forEach((name,i)=>{const a=buffer(q.attributes[name],gl.ARRAY_BUFFER);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i>=2?4:3,a.componentType,!!a.normalized,0,0)});
 let a=buffer(q.indices,gl.ELEMENT_ARRAY_BUFFER);return {vao,a,k:q.material,name:m.name}
})
gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE)
const palette=loc('skin[0]'),centerLoc=loc('center');
const query=new URLSearchParams(location.search);
if(document.body.dataset.initial)query.set('action',document.body.dataset.initial);
const angle={Run:1.23,Jump:.86,Dodge:1.06,Spell:.53,Shield:1.13,Fly:1.19,Swim:1.04,Charge:.76};
let manual=false,yaw=.52,pitch=.14,zoom=1,spin=false,showBones=false;
let action='Idle',phase=0,playing=true,last=0,dirty=true;
const centers={Jump:50,Sit:25,Swim:18,Fly:35,Fall:39,Dodge:30,Charge:38};
const radius={Jump:120,Attack:114,Spell:131,Fly:98,Swim:100,Fall:104,Dodge:104,Charge:110};
const lines=bones.filter(b=>b.parent&&b.name!=='Hips'&&bones.indexOf(b)<=bones.findIndex(k=>k.name==='Ruby')).map(b=>{
  const el=document.createElementNS('http://www.w3.org/2000/svg','path');
  el.setAttribute('stroke','#72fffc');el.setAttribute('stroke-width','3');el.setAttribute('stroke-linecap','round');
  $('skeleton').append(el);
  return {b,el};
});
function draw(){
 const w=canvas.width,h=canvas.height;
 const unit=Math.min(w/(radius[action]||88),h/(radius[action]||83))*zoom;
 const cx=Math.cos(yaw),sx=Math.sin(yaw),cy=Math.cos(pitch),sy=Math.sin(pitch);
 const center=[0,centers[action]||33,action==='Spell'?18:0];
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.uniform4f(cam,cx,sx,cy,sy);
 gl.uniform3fv(centerLoc,center);
 gl.uniformMatrix4fv(palette,false,sample(action,phase));
 gl.uniform2f(ratio,2*unit/w,2*unit/h);
 for(const m of mesh){
   if(m.name==='Párpados'&&!['Sit','Charge'].includes(action))continue;
   if(m.name==='Asiento'&&action!=='Sit')continue;
   if(m.name==='Efectos'&&!['Attack','Charge','Spell','Shield','Swim'].includes(action))continue;
   gl.uniform1i(kind,m.k);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.a.count,m.a.componentType,0);
 }
 if(showBones){
   const point=b=>{
     const [x,y,z]=center.map((v,i)=>40*b.global[12+i]-v);
     return [w/2+unit*(cx*x+sx*z),h*.484-unit*(cy*y-sy*(-sx*x+cx*z))].join(' ');
   };
   for(const {b,el} of lines){
     el.setAttribute('d',b.global[0]**2+b.global[1]**2+b.global[2]**2<.001?'':'M'+point(b.parent)+' L'+point(b));
   }
 }
 const seconds=clips[action].duration;
 $('time').textContent=(phase*seconds).toFixed(2)+' / '+seconds.toFixed(2)+' s';
 $('seek').value=String(Math.round(phase*1000));
 dirty=false;
}
function resize(){
 const s=Math.min(devicePixelRatio,2);
 canvas.width=Math.round(canvas.clientWidth*s);
 canvas.height=Math.round(canvas.clientHeight*s);
 $('skeleton').setAttribute('viewBox','0 0 '+canvas.width+' '+canvas.height);
 dirty=true;
}
new ResizeObserver(resize).observe(canvas);
function tick(t){
 const dt=last?Math.min(.12,(t-last)/1000):0;
 last=t;
 if(playing)phase=(phase+dt*Number($('speed').value)/clips[action].duration)%1;
 if(spin)yaw+=dt*.62;
 if(playing||spin||dirty)draw();
 requestAnimationFrame(tick);
}
function play(b){playing=b;$('play').textContent=b?'Pausar':'Reproducir';}
function change(name,notify=true){
 if(notify&&window.parent!==window)window.parent.postMessage({mageClip:name},'*');
 if(!manual&&!spin)yaw=angle[name]??.52;
 action=name;phase=0;dirty=true;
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
$('world').hidden=window.parent!==window || location.protocol==='file:' || !!window.HD_FILES;
$('seek').oninput=()=>{play(false);phase=+$('seek').value/1000;dirty=true;};
$('play').onclick=()=>play(!playing);
function step(d){play(false);phase=Math.max(0,Math.min(1,phase+d/(24*clips[action].duration)));dirty=true;}
$('prev').onclick=()=>step(-1);
$('next').onclick=()=>step(1);
function rotate(b){spin=b;$('spin').setAttribute('aria-pressed',String(b));}
$('spin').onclick=()=>rotate(!spin);
$('bones').onclick=()=>{
 showBones=!showBones;$('bones').setAttribute('aria-pressed',String(showBones));
 $('skeleton').style.display=showBones?'block':'none';dirty=true;
};
$('reset').onclick=()=>{manual=false;rotate(false);yaw=angle[action]??.52;pitch=.14;zoom=1;dirty=true;};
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
 if(e.target.matches('select,input,button,a'))return;
 if(e.key==='ArrowLeft')step(-1);
 if(e.key==='ArrowRight')step(1);
 if(e.key===' '){e.preventDefault();play(!playing);}
 if(e.key==='+')scale(1.1);
 if(e.key==='-')scale(.91);
};
change(Object.hasOwn(labels,query.get('action'))?query.get('action'):'Idle',false);
$('msg').hidden=true;resize();draw();requestAnimationFrame(tick);
}
start().catch(e=>{$('msg').textContent='No se pudo abrir el personaje. '+e.message;console.error(e);});
