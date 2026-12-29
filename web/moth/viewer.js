import {moth,varieties,buildMoth,boxes} from './model.js';
import {legs,minus,plus,times,normal,rotate,cross,castBoxes,terrain,traverse} from './steps.js';
import {renderer} from './render.js';

const $=id=>document.getElementById(id),canvas=document.querySelector('canvas');
const {sin,cos,PI}=Math;
function showError(e){
 $('err').hidden=false;$('err').textContent=e.message;
}
function viewer(){
 if(parent!==window){
   $('switchWhale').onclick=e=>{e.preventDefault();parent.postMessage({bossPage:'whale'},'*')};
   $('backMap').onclick=e=>{e.preventDefault();parent.postMessage({closeMage:true},'*')};
 }
 const draw=renderer(canvas);
 $('span').textContent=(moth.wingspan/1000).toLocaleString('es-ES')+' km';
 for(let i=1;i<=145;i++){
   const el=document.createElement('i');
   el.style.cssText='left:'+i*73.13%100+'%;top:'+i*i*7.782%100+'%;opacity:'+(i%8+1)/17+';transform:scale('+(i%4+1)/4+')';
   $('sky').append(el);
 }
 let mode=0,variant=0,model,pose,blocks,clock=0,start=0,paused=false,zoom=1,yaw=0,elev=0,face=false;
 const markers=[...document.querySelectorAll('[data-mode]')];
 function choose(k){
   variant=k;model=buildMoth(k);
   $('name').textContent=varieties[k].name;$('pattern').textContent=varieties[k].pattern;
   [...$('swatches').children].forEach((b,j)=>b.setAttribute('aria-pressed',j===k));
 }
 for(const [i,v] of varieties.entries()){
   const b=document.createElement('button');
   b.title=v.name+' · '+v.pattern;b.setAttribute('aria-label',b.title);
   const hex=j=>'#'+v.palette[j].toString(16).padStart(6,'0');
   b.style.background='linear-gradient(135deg,'+hex(3)+' 24%,'+hex(2)+' 24% 63%,'+hex(i===0?0:4)+' 63%)';
   b.onclick=()=>choose(i);$('swatches').append(b);
 }
 function reset(){
   yaw=0;elev=0;zoom=1;face=false;$('face').setAttribute('aria-pressed','false');
 }
 function action(k){
   mode=k;pose=legs();start=clock;reset();blocks=k>=2?terrain(k===3):[];
   markers.forEach((b,i)=>b.setAttribute('aria-pressed',k===i));
 }
 markers.forEach((b,i)=>b.onclick=()=>action(i));
 $('reset').onclick=reset;
 $('face').onclick=()=>{
   if(face)return reset();
   reset();face=true;$('face').setAttribute('aria-pressed','true');
 };
 $('pause').onclick=()=>{
   paused=!paused;
   const b=$('pause');b.textContent=paused?'▶':'Ⅱ';
   b.title=paused?'Reanudar':'Pausar';b.setAttribute('aria-label',b.title);
 };
 function scale(k){zoom=Math.max(.16,Math.min(3.2,zoom*k))}
 $('in').onclick=()=>scale(.8);$('out').onclick=()=>scale(1.25);
 canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(e.deltaY*.001))};
 const touches=new Map();
 function gap(){return Math.hypot(...minus(...touches.values()))}
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,[e.clientX,e.clientY,0])};
 canvas.onpointermove=e=>{
   const a=touches.get(e.pointerId);if(!a)return;
   const old=touches.size===2?gap():0;
   touches.set(e.pointerId,[e.clientX,e.clientY,0]);
   if(touches.size===1){yaw-=(e.clientX-a[0])*.008;elev+=(e.clientY-a[1])*.008}
   else if(old)scale(old/Math.max(1,gap()));
 };
 canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>touches.delete(e.pointerId);
 canvas.ondblclick=reset;
 window.onkeydown=e=>{
   if(e.target.matches('button,select'))return;
   if(e.key===' '){e.preventDefault();$('pause').click()}
   if(e.key==='ArrowLeft'||e.key==='ArrowRight')choose((variant+(e.key==='ArrowLeft'?5:1))%6);
   if(e.key==='Escape')reset();
 };
 choose(0);action(0);
 const cast=(o,v,d)=>castBoxes(blocks,o,v,d);
 let last=performance.now();
 function frame(now){
   const dt=paused?0:Math.min(.1,(now-last)*.001*Number($('rate').value));
   last=now;clock+=dt;
   const t=clock-start,flying=mode===1,wall=mode===3,ground=mode>=2;
   const {body,angle}=ground?traverse(mode===4?0:t,wall):{body:[0,0,0],angle:0};
   const breath=.24*sin(clock*2.6)+(flying?-1.72*sin(clock*4.4-.65):0);
   let footPose;
   // Substep foot planting even at 2x or when the frame rate drops.
   const steps=Math.max(1,Math.ceil(dt*30));
   for(let i=1;i<=steps;i++){
     const lag=dt*(steps-i)/steps;
     const at=ground?traverse(mode===4?0:t-lag,wall):{body,angle};
     const dy=ground?.24*sin((clock-lag)*2.6):breath;
     footPose=pose(dt/steps,plus(at.body,rotate([0,dy,0],at.angle)),at.angle,ground?cast:null,clock-lag);
   }
   const {box,beam,data}=boxes(),C=varieties[variant].palette;
   for(const b of blocks){
     const p=minus(b.p,body);
     if(Math.abs(p[2])<100&&Math.abs(p[1])<100)box(p,...b.size,[0x403854,0x39334c,0x4b415b,0x463e5c,0x39344f][b.k],b.p[2]>90&&b.size[2]<16?10:9);
   }
   const toes=[];
   for(const f of footPose){
     const [a,b,c]=[f.hip,f.knee,f.foot].map(p=>minus(p,body));
     beam(a,b,2.1,2.1,C[6],8);
     beam(a,plus(a,minus(b,a),.64),2.8,2.8,C[7],8);
     beam(b,c,1.02,1.02,C[0],8);
     beam(b,plus(b,minus(c,b),.6),1.44,1.44,C[6],8);
     box(b,1.8,1.8,1.8,C[7],8);
     const end=plus(c,f.n,.39);
     box(end,1.42,.86,.86,C[0],8);
     toes.push(...c);
   }
   const aspect=canvas.clientWidth/canvas.clientHeight;
   const a=yaw+(face?0:wall?1.96:ground?.71:0);
   const e=Math.max(-1.52,Math.min(1.52,elev+(face?.16:wall?.48:ground?.41:flying?.65:.93)));
   const eye=rotate([sin(a)*cos(e),sin(e),cos(a)*cos(e)],face?angle:0);
   const right=rotate([cos(a),0,-sin(a)],face?angle:0),up=normal(cross(eye,right));
   const r=face?[21,31]:wall?[60,60]:ground?[45,55]:flying?[65,103]:[52,93];
   const compact=innerWidth<680&&innerHeight>510;
   const radius=zoom*Math.max(r[0]*(compact?1.58:1),r[1]/aspect);
   const center=face?[0,3+breath,12]:wall?[0,-2,-17]:ground?[0,-2,-9]:[0,0,-3];
   const focus=plus(rotate(center,angle),up,radius*(compact?.04:0));
   draw(model,data,{clock,breath,flight:+flying,openPose:+(mode===0),fold:mode===4?1:ground?.89:0,
     pitch:angle,floorY:ground?2.1-body[1]:-100,wallZ:wall?90-body[2]:120,right,eye,up,radius,focus,toes});
   model=null;
   $('detail').textContent=ground?(wall?'Acantilado':'Suelo rocoso')+' · '+footPose.filter(f=>f.contact).length+' de 6 patas apoyadas':'Arrastra para girar · Rueda para acercar';
   requestAnimationFrame(frame);
 }
 frame(last);
}
try{viewer()}catch(e){showError(e);console.error(e)}
