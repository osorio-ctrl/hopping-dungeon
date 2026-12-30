import {lightModel} from './islandView.js';
// Reduced live tracking when the device cannot run Cesium. All coordinates
// come from the globe's UTC route, including the delayed wave down the tail.
import {unit,cross,sub} from './geometry.js';
import {migration} from './migration.js';
import {migratingSpine} from './motion.js';
import {software} from './software.js';
import {clamp,seed,wrap} from '../world.js';

const {sin,cos}=Math;
export function liveActor(){
 const solve=migratingSpine();
 return utc=>{
   const p=migration(utc),spine=solve(p.beat,p.pitch,p);
   // Apply the pitch normally supplied by the globe's course uniform.
   const a=cos(p.pitch),b=sin(p.pitch);
   for(let i=0;i<spine.length;i+=4){
     const x=spine[i],y=spine[i+1];
     spine[i]=a*x+b*y;spine[i+1]=a*y-b*x;
   }
   return {...p,spine,height:p.z};
 };
}

// Project the game's equirectangular Earth atlas onto the local horizon.
function ground(atlas){
 const strip=document.createElement('canvas'),map=strip.getContext('2d');
 strip.width=3600;strip.height=1800;map.drawImage(atlas,0,0,3600,1800);
 const rgb=map.getImageData(0,0,3600,1800).data;
 strip.width=300;strip.height=170;
 const image=map.createImageData(300,170),data=image.data;
 return (ctx,p,{eye,aim,vertical,zoom})=>{
   const {width:w,height:h}=ctx.canvas;
   const look=unit(sub(aim,eye)),right=unit(cross(look,vertical)),up=cross(right,look);
   const a=cos(p.heading),b=sin(p.heading),m=111195*Math.max(.03,cos(p.lat*Math.PI/180));
   const alt=p.z+eye[1];
   data.fill(0);
   for(let j=0;j<170;j++){
     const v=zoom*(1-j/85);
     for(let i=0;i<300;i++){
       const u=zoom*(i/150-1)*w/h;
       const dy=look[1]+up[1]*v+right[1]*u;
       if(dy>=0||alt<=0)continue;
       const t=-alt/dy,x=eye[0]+t*(look[0]+up[0]*v+right[0]*u),z=eye[2]+t*(look[2]+up[2]*v+right[2]*u);
       const lon=wrap(p.lon-(b*x+a*z)/m),lat=clamp(p.lat+(b*z-a*x)/111195,-89.99,90);
       const k=4*(Math.floor((90-lat)*10)*3600+Math.floor((180+lon)*10)),o=4*(j*300+i);
       const light=.9+.14*seed(i>>1,j)+.08*sin(j*1.3+p.beat);
       data[o]=rgb[k]*light;data[o+1]=rgb[k+1]*light+14;data[o+2]=rgb[k+2]*light+20;
       data[o+3]=210*Math.min(1,-dy*3);
     }
   }
   map.putImageData(image,0,0);ctx.drawImage(strip,0,0,w,h);
 };
}

export async function lightWorld(picture,reason){
 const canvas=document.createElement('canvas'),hud=document.createElement('section');
 canvas.setAttribute('aria-label','Leviatham en su ruta mundial. Arrastra para girar y usa la rueda para acercarte.');
 hud.id='whaleRoute';
 hud.innerHTML='<div><small>SEGUIMIENTO EN VIVO · VISTA LIGERA</small><h1>Leviatham</h1><span></span></div>'+
   '<div><a href="./leviatham.html">Bestiario</a><a href="./?magia=1">Volver al juego</a></div>'+
   '<div><button aria-label="Alejar">−</button><button aria-label="Acercar">+</button></div>';
 const retry=new URL(location.href);
 retry.searchParams.delete('cpu');
 retry.searchParams.delete('compat');
 if(reason||retry.searchParams.has('ataque')){
   const notice=document.createElement('p'),link=document.createElement('a');
   notice.textContent=(reason||'Vista ligera.')+(retry.searchParams.has('ataque')?' El ataque requiere el mundo 3D.':'');
   link.href=retry.href;link.textContent=retry.searchParams.has('ataque')?'Reintentar ataque en el mundo':'Reintentar mundo 3D';
   hud.firstElementChild.append(notice,link);
 }
 const info=hud.querySelector('span'),actor=liveActor();
 let earth,yaw=-.47,elev=.35,range=1,last=-100;
 const draw=software(canvas,await lightModel(),(ctx,p,c)=>earth?.(ctx,p,c));
 picture('surface').then(img=>earth=ground(img)).catch(e=>console.warn(e));
 document.body.classList.remove('loading');document.body.replaceChildren(canvas,hud);
 const zoom=k=>range=clamp(range*k,.25,2.5);
 hud.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>zoom(i?.8:1.25));
 canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))};
 canvas.oncontextmenu=e=>e.preventDefault();
 let drag;
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e};
 canvas.onlostpointercapture=()=>drag=null;
 canvas.onpointermove=e=>{
   if(!drag||drag.pointerId!==e.pointerId)return;
   yaw-=(e.x-drag.x)*.008;elev=clamp(elev+(e.y-drag.y)*.008,-1.52,1.52);drag=e;
 };
 function frame(t){
   if(t-last>=40){
     const p=actor(Date.now()),r=range*Math.max(15500,21600*canvas.height/canvas.width);
     const eye=[r*cos(elev)*sin(yaw),r*sin(elev),r*cos(elev)*cos(yaw)];
     draw(p,{eye,aim:[0,0,0],vertical:[0,1,0],zoom:.39});
     info.textContent=p.stage+' · '+Math.round(p.z)+' m  /  '+p.lat.toFixed(3)+'°  '+wrap(p.lon).toFixed(3)+'°';
     last=t;
   }
   requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
}
