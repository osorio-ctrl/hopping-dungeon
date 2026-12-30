import {renderer} from './render.js';
import {city,places,road} from './city.js';
import {eye,crown} from './survey.js';
const $=id=>document.getElementById(id),canvas=$('scene'),where=$('where');
const {max,min,hypot,cos,sin,abs,exp,PI}=Math;
const clamp=(v,a,b)=>min(b,max(a,v));
const stature=1.70,eyes=stature*eye/crown;
let overview=false;
let x,y,z,yaw,pitch,vy=0,grounded=true,air=false,night=0,dirty=true,smooth=0,stepTo,previous,drag,last=0;
const keys=new Set();
let world,frame;
function visit(i){
 const [,a,b,c,d,h]=places[i];
 where.selectedIndex=i;
 x=a;z=b;yaw=c;pitch=d;air=!!h;overview=h>1000;
 if(overview){yaw=-PI/2;pitch=-.63;yaw-=.14;x=2690;z=innerWidth<innerHeight?16000:9100;pitch=innerWidth<innerHeight?-.35:-.555}
 $('mark').hidden=!overview;
 y=h??world.sample(x,z,i===5?4.17:road(x,i===8?23:0)+.16).height;
 if(!Number.isFinite(y))y=road(x)+.13;
 smooth=y;vy=0;grounded=true;stepTo=null;dirty=true;keys.clear();
 $('guide').innerHTML='<kbd>W A S D</kbd> '+(air?'Volar':'Caminar')+' <b>·</b> Arrastra para mirar <b>·</b> <kbd>'+ (air?'Q / E</kbd> Altura':'Espacio</kbd> Saltar o trepar')+' <b>·</b> <kbd>V</kbd> '+(air?'Volver':'Vista aérea');
}
function toggle(){
 if(!air) {previous=[x,y,z,yaw,pitch,where.selectedIndex];visit(places.length-1)}
 else if(previous){visit(previous[5]);[x,y,z,yaw,pitch]=previous;smooth=y}
 else visit(0);
}
function jump(){ 
 // Sample a complete landing before pulling the camera over a ledge.
 if(!grounded||air||stepTo)return;
 const dx=cos(yaw),dz=sin(yaw);
 const goal=world.sample(x+.69*dx,z+.69*dz,y,1.47);
 if(goal.height>y+.68&&goal.ceiling>goal.height+stature&&world.sample(x,z,y).ceiling>goal.height+stature){
   stepTo={x,y,z,dx,dz,top:goal.height,t:0};
 }else{grounded=false;vy=4.46}
 dirty=true;
}
function walk(dx,dz){
 const a=x+dx,b=z+dz;
 if(a< -159||a>539||abs(b)>209)return;
 const q=world.sample(a,b,y,grounded?.265:.022);
 if(!Number.isFinite(q.height)||q.ceiling<max(q.height,y)+stature)return;
 x=a;z=b;
 if(grounded&&q.height>=y-.28)y=q.height;
}
function move(dt){
 const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
 const f=axis('w','s'),s=axis('d','a'),u=axis('e','q')+Number(air&&keys.has(' '));
 const turn=axis('arrowright','arrowleft'),tilt=axis('arrowup','arrowdown');
 if(turn||tilt){yaw+=turn*dt*1.6;pitch=clamp(pitch+tilt*dt,-1.53,1.53);dirty=true}
 const speed=(overview?1300:air?42:keys.has('shift')?4.14:1.96)*dt/max(1,hypot(f,s));
 const dx=(cos(yaw)*f-sin(yaw)*s)*speed,dz=(sin(yaw)*f+cos(yaw)*s)*speed;
 if(air){
   if(f||s||u){x+=dx;z+=dz;smooth=y=clamp(y+u*dt*(overview?1100:32),1,overview?9300:290);dirty=true}
   return;
 }
 if(stepTo){
   const k=stepTo;k.t+=dt*1.45;
   const curve=t=>clamp(t,0,1)**2*(3-2*clamp(t,0,1));
   const h=curve(k.t/.58),d=curve((k.t-.55)/.45)*.69;
   const a=k.x+d*k.dx,b=k.z+d*k.dz,v=k.y+h*(k.top-k.y+.06);
   const q=world.sample(a,b,v,.08);
   if(q.ceiling<v+stature||q.height>v+.08){stepTo=null;grounded=false}
   else{x=a;z=b;y=v;if(k.t>=1){stepTo=null;grounded=false}}
   smooth=y;dirty=true;return;
 }
 if(f||s){walk(dx,0);walk(0,dz);dirty=true}
 const q=world.sample(x,z,y,.03);
 if(!grounded||q.height<y-.01){
   vy-=10.8*dt;y+=vy*dt;
   if(y+stature>q.ceiling){y=q.ceiling-stature;vy=min(vy,0)}
   grounded=y<=q.height;
   if(grounded){y=q.height;vy=0}
   dirty=true;
 }
 if(abs(y-smooth)>.0001){smooth+=(y-smooth)*(1-exp(-dt*(grounded?11:22)));dirty=true}
}
function animate(t){
 let dt=min(.085,(t-last)*.001);last=t;
 while(dt>.00001){const h=min(1/90,dt);move(h);dt-=h}
 if(dirty){frame([x,smooth+eyes,z],yaw,pitch,night,overview?63:air?60:66,overview);
   if(overview){
     const u=180-x,v=-z,w=20-y,along=u*cos(yaw)+v*sin(yaw),d=along*cos(pitch)+w*sin(pitch);
     const f=innerHeight*.5/Math.tan(PI*63/360);
     $('mark').hidden=d<=0;
     $('mark').style.left=(innerWidth*.5+f*(v*cos(yaw)-u*sin(yaw))/d)+'px';
     $('mark').style.top=(innerHeight*.5-f*(w*cos(pitch)-along*sin(pitch))/d)+'px';
   }dirty=false}
 requestAnimationFrame(animate);
}
try{
 world=city();frame=renderer(canvas,world);
 places.forEach(([name],i)=>where.add(new Option(name,String(i))));
 visit(0);where.onchange=()=>{where.blur();previous=null;visit(+where.value)};
 $('dusk').onclick=()=>{night=1-night;dirty=true};
 $('fly').onclick=toggle;$('mark').onclick=()=>visit(0);
 $('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
 onresize=()=>{dirty=true};
 onkeydown=e=>{
   if(e.target===where||e.ctrlKey||e.metaKey||e.altKey)return;
   const k=e.key.toLowerCase();keys.add(k);
   if(k===' '||k.startsWith('arrow'))e.preventDefault();
   if(e.repeat)return;
   if(k==='v')toggle();if(k==='n')$('dusk').click();if(k===' ')jump();
 };
 onkeyup=e=>keys.delete(e.key.toLowerCase());
 onblur=()=>{keys.clear();drag=null};
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e};
 canvas.onpointermove=e=>{
   if(drag?.pointerId!==e.pointerId)return;
   yaw+=(e.clientX-drag.clientX)*.004;pitch=clamp(pitch-(e.clientY-drag.clientY)*.004,-1.53,1.53);drag=e;dirty=true;
 };
 canvas.onlostpointercapture=()=>drag=null;
 for(const b of document.querySelectorAll('[data-key]')){
   const k=b.dataset.key;
   b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(k);if(k===' ')jump()};
   b.onlostpointercapture=()=>keys.delete(k);
 }
 if(location.hash==='#test')window.testLondon={world,visit,move,keys,position:()=>[x,y,z,yaw,pitch],eyes,jump};
 $('msg').hidden=true;requestAnimationFrame(animate);
}catch(e){$('msg').textContent=e.message;throw e}
