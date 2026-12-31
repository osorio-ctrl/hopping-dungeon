import {preview} from '../audio/bank.js';
import {animal,attackSound} from '../audio/fauna.js';
import {beginAttack,attackStep,motion} from '../fauna/attacks.js';
import {moth,varieties,buildMoth,boxes,dressLeg} from './model.js';
import {habits,clean,idleUniforms} from './habits.js';
import {wounds,mothOrgans} from './anatomy.js';
import {rabbitView,coats,rabbit as rabbitModel} from './rabbit.js';
import {MothBack} from './steering.js';
import {studio} from './studio.js';
import {solve,legs,minus,plus,times,normal,rotate,cross,castBoxes,terrain,traverse} from './steps.js';
import {renderer} from './render.js';

const $=id=>document.getElementById(id),canvas=$('model');
const {sin,cos,PI}=Math;
function showError(e){
 $('err').hidden=false;$('err').textContent=e.message;
}
function viewer(){
 if(!window.mageBytes&&parent!==window){
   $('switchWhale').onclick=e=>{e.preventDefault();parent.postMessage({bossPage:'whale'},'*')};
   $('backMap').onclick=e=>{e.preventDefault();parent.postMessage({closeMage:true},'*')};
 }
 const draw=renderer(canvas);
 for(let i=1;i<=145;i++){
   const el=document.createElement('i');
   el.style.cssText='left:'+i*73.13%100+'%;top:'+i*i*7.782%100+'%;opacity:'+(i%8+1)/17+';transform:scale('+(i%4+1)/4+')';
   $('sky').append(el);
 }
 let mode=0,variant=0,model,pose,blocks,clock=0,start=0,paused=false,zoom=1,yaw=0,elev=0,face=false;
 let geometry,press,rabbit=false,hurt=false,inside=false;
 const listen=preview(),sound=document.createElement('button');
 sound.textContent='Sonido';sound.setAttribute('aria-pressed','false');$('pause').before(sound);
 let bank,nextCall=0;
 function call(){
   if(bank?.ready('giant',.39))animal(bank,{id:rabbit?'giant-rabbit':'giant-moth',size:rabbit?rabbitModel.shoulderHeight:moth.wingspan},.58);
   nextCall=clock+([1,2,5].includes(mode)?4:7)+Math.random()*3;
 }
 sound.onclick=()=>{
   bank=bank?null:listen();sound.setAttribute('aria-pressed',String(!!bank));
   sound.textContent=bank?'Silenciar':'Sonido';call();
 };
 const injury=wounds();
 let back=new MothBack();
 const flightDeck=studio(canvas,action,reset,scale);
 const markers=[...document.querySelectorAll('[data-mode]')];
 function choose(k){
   variant=k;geometry=model=rabbit?null:buildMoth(k);
   const entry=(rabbit?coats:varieties)[k];
   $('name').textContent=entry.name;$('pattern').textContent=entry.pattern;
   heal();
   [...$('swatches').children].forEach((b,j)=>b.setAttribute('aria-pressed',j===k));
 }
 function colors(){
 $('swatches').replaceChildren();
 for(const [i,v] of (rabbit?coats:varieties).entries()){
   const b=document.createElement('button');
   b.title=v.name+' · '+v.pattern;b.setAttribute('aria-label',b.title);
   const hex=j=>'#'+v.palette[j].toString(16).padStart(6,'0');
   b.style.background='linear-gradient(135deg,'+hex(3)+' 24%,'+hex(2)+' 24% 63%,'+hex(i===0?0:4)+' 63%)';
   b.onclick=()=>choose(i);$('swatches').append(b);
 }
 }
 function heal(){injury.reset();$('heal').hidden=true}
 function tools(d,x){
   hurt=d;inside=x;
   document.body.classList.toggle('hit',hurt);
   $('hurt').setAttribute('aria-pressed',hurt);
   $('inside').setAttribute('aria-pressed',inside);
 }
 $('hurt').onclick=()=>tools(!hurt,false);
 $('inside').onclick=()=>tools(false,!inside);
 $('heal').onclick=()=>{heal();tools(false,false)};
 function reset(){
   yaw=0;elev=0;zoom=1;face=false;$('face').setAttribute('aria-pressed','false');
 }
 const demo={},moves=document.createElement('select');
 moves.setAttribute('aria-label','Ataques');$('rate').before(moves);
 moves.onchange=()=>{
   if(!moves.selectedIndex)return;
   const index=moves.selectedIndex-1;moves.selectedIndex=0;
   if(mode!==5)action(rabbit?0:4);
   demo.travel=0;
   beginAttack(demo,{size:6},index);
   if(paused)$('pause').click();
 };
 function action(k){
   demo.attack=null;
   mode=k;pose=legs();start=clock;reset();blocks=!rabbit&&k>=2&&k!==5?terrain(k===3):[];
   flightDeck.enter(k,rabbit);back=new MothBack();
   if(k===5)tools(false,false);
   markers.forEach(b=>b.setAttribute('aria-pressed',k===Number(b.dataset.mode)));
 }
 markers.forEach(b=>b.onclick=()=>action(Number(b.dataset.mode)));
 function select(isRabbit){
   rabbit=isRabbit;
   moves.replaceChildren(new Option('Ataques…'),new Option(rabbit?'Zarpazo':'Embestida frontal'),new Option(rabbit?'Coz doble':'Agarre'));
   $('speciesName').textContent=rabbit?'Conejo gigante':'Polilla gigante';
   $('entry').textContent='Bestiario de jefes  /  Presa 0'+(rabbit?2:1);
   $('species').textContent=rabbit?'‹ Polilla':'Conejo ›';
   $('go').textContent=rabbit?'Montar':'Pilotar';
   $('span').textContent=(rabbit?rabbitModel.shoulderHeight:moth.wingspan)+' m';
   $('measure').textContent=rabbit?' hasta el lomo':' de envergadura';
   canvas.setAttribute('aria-label',$('speciesName').textContent+' en 3D');
   const labels=rabbit?['Reposo','Brincar','Caminar','Rascarse','Comer','Aseo','Dormir']:['Extender','Volar','Caminar','Trepar','Posarse','Aseo','Dormir'];
   markers.forEach((b,i)=>b.textContent=labels[i]);
   tools(false,false);colors();choose(0);action(rabbit?0:4);
 }
 $('species').onclick=()=>select(!rabbit);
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
 canvas.onpointerup=e=>{if(press&&hurt){
   const r=canvas.getBoundingClientRect();
   if(injury.strike(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height))$('heal').hidden=false;
 }else if(press)flightDeck.tap(e);press=null;touches.delete(e.pointerId)};
 canvas.ondblclick=reset;
 window.onkeydown=e=>{
   if(flightDeck.key(e))return;
   if(e.target.matches('button,select'))return;
   if(e.key===' '){e.preventDefault();$('pause').click()}
   if(e.key==='ArrowLeft'||e.key==='ArrowRight')choose((variant+(e.key==='ArrowLeft'?5:1))%6);
   if(e.key==='Escape')reset();
 };
 select(location.hash==='#conejo'||document.body.dataset.prey==='rabbit');
 const cast=(o,v,d)=>castBoxes(blocks,o,v,d);
 let last=performance.now();
 function frame(now){
   const dt=paused?0:Math.min(.1,(now-last)*.001*Number($('rate').value));
   last=now;clock+=dt;
   if(attackStep(demo,dt)&&bank)attackSound(bank,{id:rabbit?'giant-rabbit':'giant-moth',size:rabbit?rabbitModel.shoulderHeight:moth.wingspan},false);
   if(bank&&!demo.attack&&dt>0&&clock>=nextCall)call();
   const strike=motion(demo.attack);
   flightDeck.advance(dt);
   const sim=flightDeck.pilot,manual=mode===5,F=sim?.air||0;
   const t=clock-start,flying=mode===1,wall=mode===3,ground=mode>=2&&!manual;
   if(rabbit){
     rabbitView({strike,draw,flightDeck,sim,mode,variant,t,clock,yaw,elev,face,zoom,paused,dt,injury,inside,hurt,canvas});
     requestAnimationFrame(frame);return;
   }
   const idle=habits(mode,t);
   const {body,angle}=ground?traverse(idle.rest?0:t,wall):{body:[0,0,0],angle:0};
   let charge=0;
   if(strike&&!strike.index){
     // Move the pilot through the lunge once. Recovery folds the neck,
     // it must not rewind the pilot to the launch point.
     const u=Math.max(0,Math.min(1,(strike.progress-.67)/.36));
     const travel=21*u*u*(3-2*u);
     if(manual){
       const delta=travel-demo.travel;
       for(const i of [0,2])sim.position[i]+=sim.basis.f[i]*delta;
       demo.travel=travel;
       charge=4*strike.hit-3*strike.load;
     }else{
       charge=travel*(1-Math.max(0,strike.progress-1)**2)-5*strike.load;
       if(ground&&charge>0){
         const front=plus(body,[0,0,1],22);
         const stop=cast(front,[0,0,1],charge);
         if(stop)charge=Math.max(0,stop.point[2]-front[2]);
       }
     }
   }
   if(charge)body[2]+=charge;
   const height=manual?sim.position[1]:0;
   const breath=.12*charge+.24*sin(clock*(idle.sleep?1.1:2.6))-idle.sleep*3.85-F*1.72*sin(clock*4.4-.65);
   let footPose;
   // Substep foot planting even at 2x or when the frame rate drops.
   const pad=manual&&height<4?((o,v,d)=>v[1]<-.0001&&(-12-height-o[1])/v[1]>0&&(-12-height-o[1])/v[1]<=d?{point:plus(o,v,(-12-height-o[1])/v[1]),n:[0,1,0]}:null):null;
   const steps=Math.max(1,Math.ceil(dt*30));
   for(let i=1;i<=steps;i++){
     const lag=dt*(steps-i)/steps;
     const at=ground?traverse(idle.rest?0:t-lag,wall):{body,angle};
     if(ground&&charge)at.body[2]+=charge;
     const dy=charge?.12*charge:ground&&!idle.rest?.24*sin((clock-lag)*2.6):breath;
     footPose=pose(dt/steps,plus(at.body,rotate([0,dy,0],at.angle)),at.angle,ground?cast:pad,clock-lag,idle.sleep);
   }
   const g=boxes(),{box,data}=g,C=varieties[variant].palette;
   clean(footPose,body,idle);
   if(strike?.index){
     const {index,load,hit,swing}=strike;
     for(const i of [2,5]){
       const f=footPose[i],side=i===2?-1:1;
       const amount=Math.min(1,load+hit*1.6);
       const goal=plus(f.hip,[side*(index?13-10*hit:12-6*swing),3-7*hit,12+11*swing]);
       const target=plus(f.foot,minus(goal,f.foot),amount);
       Object.assign(f,solve(f.hip,target,[side,1,-.2]),{contact:false});
     }
   }
   const toes=[];
   for(const f of footPose){
     const [a,b,c]=[f.hip,f.knee,f.foot].map(p=>minus(p,body));
     dressLeg(g,a,b,c,f.n,C);
     toes.push(...c);
   }
   const frames=back.step(dt,clock,sim,ground&&!idle.rest&&!charge,idle.sleep,charge/21);
   for(const b of blocks){
     const p=minus(b.p,body);
     if(Math.abs(p[2])<100&&Math.abs(p[1])<100)box(p,...b.size,[0x403854,0x39334c,0x4b415b,0x463e5c,0x39344f][b.k],b.p[2]>90&&b.size[2]<16?10:9);
   }
   if(manual&&height<83){
     for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
       box([i*23-sim.position[0]%23,-16-height,j*23-sim.position[2]%23],22.97,8,22.97,
         [0x403854,0x39334c,0x4b415b,0x463e5c][(i*3+j*5+80)%4],9);
     }
   }
   const aspect=canvas.clientWidth/canvas.clientHeight;
   const rest=idle.rest;
   const a=yaw+(face?.46:mode===6?.32:wall?1.96:rest?.94:ground?.71:0);
   const e=Math.max(-1.52,Math.min(1.52,elev+(face?.13:wall?.48:rest?.16+.21*idle.sleep:ground?.41:flying?.65:.93)));
   const eye=rotate([sin(a)*cos(e),sin(e),cos(a)*cos(e)],face?angle:0);
   const right=rotate([cos(a),0,-sin(a)],face?angle:0),up=normal(cross(eye,right));
   const r=inside?[28,35]:face?[24,30]:mode===6?[31,39]:wall?[60,60]:rest?[47.5,56]:ground?[45,55]:flying?[65,103]:[52,93];
   const compact=innerWidth<680&&innerHeight>510;
   const radius=zoom*Math.max(r[0]*(compact?1.58:1),r[1]/aspect);
   const center=inside?[0,0,-3]:face?[0,4.5+breath,12]:mode===6?[0,3,8]:rest?[0,12-15*idle.sleep,-12]:wall?[0,-2,-17]:ground?[0,-2,-9]:[0,0,-3];
   const focus=plus(rotate(center,angle),up,radius*(compact?.04:0));
   focus[2]-=charge*.52;
   const cam={right,eye,up,radius,focus,aspect};
   const state={clock,breath,flight:strike?strike.hit:F,openPose:+(mode===0),habit:idleUniforms(idle),fold:strike?1-.94*Math.min(1,strike.load+strike.hit):rest?1:ground?.89:0,
     perched:manual?1-F:+rest*(1-idle.sleep),sleep:idle.sleep,frames,isRabbit:0,pitch:angle,floorY:ground?2.1-body[1]:-100,wallZ:wall?90-body[2]:120,toes};
   const scene={...state,model:geometry,legs:data};
   const rider=face&&flying?null:flightDeck.camera(cam,scene,dt,yaw,elev,zoom,paused);
   if(injury.count||inside){
     mothOrgans(g,state);
     for(const f of footPose){
       const [a,b,c]=[f.hip,f.knee,f.foot].map(p=>minus(p,body));
       g.beam(a,b,1.15,1.15,0xc9746b,11);
       g.beam(b,c,.72,.72,0xf2b77e,11);
     }
   }
   Object.assign(state,injury.update(scene,cam,inside));
   draw(model,data,{...state,...cam});
   flightDeck.paint(cam,rider);
   model=null;
   $('detail').textContent=ground?(wall?'Acantilado':'Suelo rocoso')+' · '+footPose.filter(f=>f.contact).length+' de 6 patas apoyadas':'Arrastra para girar · Rueda para acercar';
   if(inside||hurt)$('detail').textContent=inside?'Cerebro · Músculos de vuelo · Vaso dorsal · Digestivo':'Toca para dañar · Arrastra para girar';
   else if(flying&&sim.maneuver)$('detail').textContent=[...$('autoMove').options].find(o=>o.value===sim.maneuver.name)?.text||'Maniobra en vuelo';
   requestAnimationFrame(frame);
 }
 frame(last);
}
try{viewer()}catch(e){showError(e);console.error(e)}
