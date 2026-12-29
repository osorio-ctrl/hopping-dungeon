import {moth,varieties,buildMoth,boxes,dressLeg} from './model.js';
import {studio} from './studio.js';
import {legs,legBounds,minus,plus,times,normal,rotate,cross,castBoxes,terrain,traverse} from './steps.js';
import {renderer} from './render.js';

const $=id=>document.getElementById(id),canvas=$('model');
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
 let geometry,press;
 const flightDeck=studio(canvas,action,reset,scale);
 const markers=[...document.querySelectorAll('[data-mode]')];
 function choose(k){
   variant=k;geometry=model=buildMoth(k);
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
   mode=k;pose=legs();start=clock;reset();blocks=k>=2&&k<=4?terrain(k===3):[];
   flightDeck.enter(k);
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
 canvas.onpointerdown=e=>{press=touches.size?null:[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,[e.clientX,e.clientY,0])};
 canvas.onpointermove=e=>{
   const a=touches.get(e.pointerId);if(!a)return;
   if(press&&Math.hypot(press[0]-e.clientX,press[1]-e.clientY)>6)press=null;
   const old=touches.size===2?gap():0;
   touches.set(e.pointerId,[e.clientX,e.clientY,0]);
   if(touches.size===1){yaw-=(e.clientX-a[0])*.008;elev+=(e.clientY-a[1])*.008}
   else if(old)scale(old/Math.max(1,gap()));
 };
 canvas.onlostpointercapture=canvas.onpointercancel=e=>{press=null;touches.delete(e.pointerId)};
 canvas.onpointerup=e=>{if(press)flightDeck.tap(e);press=null;touches.delete(e.pointerId)};
 canvas.ondblclick=reset;
 window.onkeydown=e=>{
   if(flightDeck.key(e))return;
   if(e.target.matches('button,select'))return;
   if(e.key===' '){e.preventDefault();$('pause').click()}
   if(e.key==='ArrowLeft'||e.key==='ArrowRight')choose((variant+(e.key==='ArrowLeft'?5:1))%6);
   if(e.key==='Escape')reset();
 };
 choose(0);action(4);
 const cast=(o,v,d)=>castBoxes(blocks,o,v,d);
 let last=performance.now();
 function frame(now){
   const dt=paused?0:Math.min(.1,(now-last)*.001*Number($('rate').value));
   last=now;clock+=dt;
   flightDeck.advance(dt);
   const sim=flightDeck.pilot,manual=mode===5,F=sim?.air||0;
   const t=clock-start,flying=mode===1,wall=mode===3,ground=mode>=2&&!manual;
   const {body,angle}=ground?traverse(mode===4?0:t,wall):{body:[0,0,0],angle:0};
   const height=manual?sim.position[1]:0;
   const breath=.24*sin(clock*2.6)-F*1.72*sin(clock*4.4-.65);
   let footPose;
   // Substep foot planting even at 2x or when the frame rate drops.
   const pad=manual&&height<4?((o,v,d)=>v[1]<-.0001&&(-12-height-o[1])/v[1]>0&&(-12-height-o[1])/v[1]<=d?{point:plus(o,v,(-12-height-o[1])/v[1]),n:[0,1,0]}:null):null;
   const steps=Math.max(1,Math.ceil(dt*30));
   for(let i=1;i<=steps;i++){
     const lag=dt*(steps-i)/steps;
     const at=ground?traverse(mode===4?0:t-lag,wall):{body,angle};
     const dy=ground?.24*sin((clock-lag)*2.6):breath;
     footPose=pose(dt/steps,plus(at.body,rotate([0,dy,0],at.angle)),at.angle,ground?cast:pad,clock-lag);
   }
   const g=boxes(),{box,data}=g,C=varieties[variant].palette;
   for(const b of blocks){
     const p=minus(b.p,body);
     if(Math.abs(p[2])<100&&Math.abs(p[1])<100)box(p,...b.size,[0x403854,0x39334c,0x4b415b,0x463e5c,0x39344f][b.k],b.p[2]>90&&b.size[2]<16?10:9);
   }
   const toes=[];
   for(const f of footPose){
     const [a,b,c]=[f.hip,f.knee,f.foot].map(p=>minus(p,body));
     dressLeg(g,a,b,c,f.n,C);
     toes.push(...c);
   }
   const guard=legBounds(data,angle);
   if(manual&&height<83){
     for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
       box([i*23-sim.position[0]%23,-16-height,j*23-sim.position[2]%23],22.97,8,22.97,
         [0x403854,0x39334c,0x4b415b,0x463e5c][(i*3+j*5+80)%4],9);
     }
   }
   const aspect=canvas.clientWidth/canvas.clientHeight;
   const rest=mode===4;
   const a=yaw+(face?.46:wall?1.96:rest?.94:ground?.71:0);
   const e=Math.max(-1.52,Math.min(1.52,elev+(face?.13:wall?.48:rest?.16:ground?.41:flying?.65:.93)));
   const eye=rotate([sin(a)*cos(e),sin(e),cos(a)*cos(e)],face?angle:0);
   const right=rotate([cos(a),0,-sin(a)],face?angle:0),up=normal(cross(eye,right));
   const r=face?[24,30]:wall?[60,60]:rest?[47.5,56]:ground?[45,55]:flying?[65,103]:[52,93];
   const compact=innerWidth<680&&innerHeight>510;
   const radius=zoom*Math.max(r[0]*(compact?1.58:1),r[1]/aspect);
   const center=face?[0,4.5+breath,12]:rest?[0,12,-12]:wall?[0,-2,-17]:ground?[0,-2,-9]:[0,0,-3];
   const focus=plus(rotate(center,angle),up,radius*(compact?.04:0));
   const cam={right,eye,up,radius,focus,aspect};
   const state={clock,breath,flight:F,openPose:+(mode===0),fold:mode===4?1:ground?.89:0,
     perched:manual?1-F:+rest,pitch:angle,floorY:ground?2.1-body[1]:-100,wallZ:wall?90-body[2]:120,toes,guard};
   const rider=face&&flying?null:flightDeck.camera(cam,{...state,model:geometry,legs:data},dt,yaw,elev,zoom,paused);
   draw(model,data,{...state,...cam});
   flightDeck.paint(cam,rider);
   model=null;
   $('detail').textContent=ground?(wall?'Acantilado':'Suelo rocoso')+' · '+footPose.filter(f=>f.contact).length+' de 6 patas apoyadas':'Arrastra para girar · Rueda para acercar';
   if(flying&&sim.maneuver)$('detail').textContent=[...$('autoMove').options].find(o=>o.value===sim.maneuver.name)?.text||'Maniobra en vuelo';
   requestAnimationFrame(frame);
 }
 frame(last);
}
try{viewer()}catch(e){showError(e);console.error(e)}
