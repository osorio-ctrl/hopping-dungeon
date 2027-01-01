import {lockDepth} from './levels.js';
import {landing} from './station.js';
import {locomotion} from '../mage/motion.js';
import {stock,trade} from '../items/world.js';
import {faces,corners} from '../blocks.js';
import {apertureMap,obstacleHeader} from '../mage/visibility.js';
import {boarded} from './v7/runtime.js';

const {abs,min,max,hypot}=Math;
const clamp=x=>min(1,max(0,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const duration=5.8;
export function rideFrame(t,down){
 const progress=down?smooth((t-.9)/4):1-smooth((t-.9)/4);
 return {progress,doors:1-smooth(min(t,duration-t)/.85),complete:t>=duration};
}
export function floorAt(x,z,bottom,travel,walls){
 if(travel)return abs(x)<4.94&&abs(z)<4?landing.y:Infinity;
 if(z>-5&&abs(x)<6.45){
   if(z>4||abs(x)>4.96||z< -3.56&&abs(x)>1.95)return Infinity;
 }else if(!bottom)return z<=-5&&z>=-9&&abs(x)<2?landing.y:Infinity;
 if(bottom){
   if(z>5.22||z< -86.1||abs(x)>48.3||hypot(x,z+46)<8.75)return Infinity;
   for(const [u,v,w,d] of walls)if(abs(x-u)<w+.48&&abs(z-v)<d+.48)return Infinity;
 }
 return landing.y;
}

const vs=`
in vec3 point,center,extent;
in vec4 pigment;
out vec3 local,tint;
out float glow;
uniform float phase;
void main(){
 vec3 p=center+point*extent;
 if(pigment.w>1.5)p.y+=.17*sin(phase*2.2+p.x+p.z);
 local=p;tint=pigment.rgb;glow=pigment.w;
 gl_Position=czm_modelViewProjection*vec4(p.x,-p.z,p.y,1.);
}`;
const fs=obstacleHeader+`
in vec3 local,tint;
in float glow;
uniform float mode,phase;
uniform vec3 cameraSide;
void main(){
 vec3 n=normalize(cross(dFdx(local),dFdy(local)));
 // Same cutaway as a house: remove only the near walls and lintel.
 if((mode==3.||(mode==1.&&local.y>.1))&&dot(local.xz,cameraSide.xz)>1.75)discard;
 if(mode==2.&&local.z>5.05&&cameraSide.z>0.)discard;
 if(mode==0.&&local.y>.1&&hdForeground(mageWindow))discard;
 if(mode==2.&&hdForeground(mageWindow))discard;
 float pattern=fract(sin(dot(floor(local*17.7778),vec3(12.99,4.15,71.7)))*4278.6);
 vec3 light=vec3(.72,.8,.96)*(.81+.22*n.y)+vec3(.54,.38,.18)*max(0.,dot(n,normalize(vec3(-.5,.88,.27))));
 vec3 col=tint*light*(.95+.09*pattern);
 if(mode==2.){
   vec2 p=local.xz;
   float edge=abs(abs(p.x)-12.);
   float a=length(vec2(edge,mod(p.y+23.,22.)-11.));
   col+=vec3(.43,.24,.07)*exp(-.23*a);
   col+=vec3(.03,.33,.32)*exp(-.16*abs(length(p+vec2(0.,46.))-6.));
   col+=vec3(.24,.15,.04)*exp(-.17*abs(abs(p.x)-21.));
 }else col+=vec3(.19,.116,.035)*exp(-.55*abs(local.y-3.));
 if(glow>.5)col=tint*(1.22+.09*sin(phase*3.+local.y));
 float air=smoothstep(34.,130.,1./gl_FragCoord.w);
 out_FragColor=vec4(mix(col,vec3(.07,.24,.32),air*.54),1.);
}`;

async function blueprint(){
 const r=await fetch(new URL('./abyss.b64?v=905474b925a84172',import.meta.url));
 if(!r.ok)throw Error('Ascensor '+r.status);
 const bytes=Uint8Array.from(atob(await r.text()),c=>c.charCodeAt(0));
 return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
}
function renderer(C,scene,model){
 const {context}=scene,{unit,groups}=model;
 const program=C.ShaderProgram.fromCache({context,vertexShaderSource:vs,fragmentShaderSource:fs,
   attributeLocations:{point:0,center:1,extent:2,pigment:3}});
 const commands=new Map(),side=new C.Cartesian3();
 const state=C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:true}});
 const usage=C.BufferUsage.STATIC_DRAW;
 const vb=typedArray=>C.Buffer.createVertexBuffer({context,usage,typedArray});
 const cube=new Float32Array(corners(0,0,0,1,1,1).flat());
 const order=new Uint16Array(faces.flatMap(([a,b,c,d])=>[a,b,c,a,c,d]));
 let time=0,cut=false;
 function upload(name){
   const a=groups[name],data=new Float32Array(a.length*10/8);
   for(let i=0,j=0;i<a.length;i+=8,j+=10){
     for(let k=0;k<3;k++){
       data[j+k]=unit*(a[i+k]+a[i+k+3]*.5);data[j+k+3]=unit*a[i+k+3];
     }
     const c=a[i+6];data[j+6]=(c>>16)/255;data[j+7]=((c>>8)&255)/255;data[j+8]=(c&255)/255;
     data[j+9]=+a[i+7];
   }
   const root=vb(data),corner=vb(cube);
   const indexBuffer=C.Buffer.createIndexBuffer({context,usage,typedArray:order,indexDatatype:C.IndexDatatype.UNSIGNED_SHORT});
   const vertexArray=new C.VertexArray({context,indexBuffer,attributes:[0,1,2,3].map(i=>({
     index:i,vertexBuffer:i?root:corner,instanceDivisor:i?1:0,componentsPerAttribute:i===3?4:3,
     componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:i?40:12,offsetInBytes:i?12*(i-1):0}))});
   const cmd=new C.DrawCommand({vertexArray,shaderProgram:program,renderState:state,pass:C.Pass.OPAQUE,
     uniformMap:{...apertureMap(scene),phase:()=>time,cameraSide:()=>side,mode:()=>name==='hall'||name==='train'?2:cut?(name==='shaft'||name==='gate'?3:1):0},
     count:36,instanceCount:a.length/8,cull:false});
   commands.set(name,cmd);return cmd;
 }
 function render(q,list,clock){
   const v=q.v7?.hub?q.v7:null;
   cut=!!v?.cut;time=clock;
   const x=landing.x-q.x,y=landing.y-q.y-(q.treeLift||0),z=q.z-landing.z;
   const base=C.Matrix4.multiplyByTranslation(q.frame,new C.Cartesian3(x,z,y),new C.Matrix4());
   const local=C.Matrix4.multiplyByPoint(C.Matrix4.inverseTransformation(base,new C.Matrix4()),scene.camera.positionWC,new C.Cartesian3());
   const d=hypot(local.x,local.y)||1;
   C.Cartesian3.fromElements(local.x/d,0,-local.y/d,side);
   function add(name,dx=0,dy=0){
     const cmd=commands.get(name)||upload(name);
     cmd.modelMatrix=C.Matrix4.multiplyByTranslation(base,new C.Cartesian3(dx,0,dy),cmd.modelMatrix||new C.Matrix4());
     list.push(cmd);
   }
   const motion=v?.motion;
   const depth=motion?.progress??(v?.bottom?1:0);
   if(depth===1){
     const stop=(time%28);
     add('hall');add('train',97*(smooth((stop-11)/6)-smooth((stop-21)/6)));
   }else if(depth>0)add('shaft',0,((depth*168)%8)-4);
   else if(v)add('gate');
   // Keep the entire opening clear while the follow camera trails outside.
   // A sightline crossing the cabin should not turn into a tiny peephole.
   const ax=-x,az=z,dx=local.x-ax,dz=-local.y-az;
   const u=clamp(-(ax*dx+az*dz)/(dx*dx+dz*dz||1));
   const behind=(!v||v.bottom)&&!cut&&u>0&&u*local.z<10&&abs(ax+u*dx)<7&&abs(az+u*dz)<6;
   if(!behind&&hypot(x,z)<135){
     add('cabin');
     if(!cut)add('roof');
     const open=(v?.sealed||!v&&q.waterColumn>1)?0:(motion?.doors??1);
     add('left',-2.45*open);add('right',2.45*open);
   }
 }
 return {render,destroy(){for(const c of commands.values())c.vertexArray.destroy();program.destroy()}};
}

export function concourse(C,scene,state,boot){
 let request,model,gpu,elapsed=0,pending=false,until=0,msg='',action,visible;
 const bar=document.createElement('div');
 bar.id='abyssTransit';
 bar.style.cssText='position:fixed;bottom:calc(14px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);z-index:87;text-align:center;color:#fff3cd;max-width:56vw;font:600 14px system-ui;pointer-events:none;text-shadow:1px 1px 3px #031522';
 bar.innerHTML='<div style="border-radius:8px;padding:5px 10px;background:#081d29d9"></div><button type="button" style="cursor:pointer;color:#ffecbc;border:1px solid #d5ad68;background:#092938f5;border-radius:8px;padding:10px 14px;font:inherit;margin-top:5px;pointer-events:auto"></button>';
 bar.hidden=true;document.body.append(bar);
 const [label,btn]=bar.children;
 const swim=btn.cloneNode();
 swim.hidden=true;swim.textContent='N · Salir nadando';swim.style.marginLeft='6px';bar.append(swim);
 function leaveWet(){
   const v=state.deck?.v7;
   if(!v?.hub||!v.sealed||v.bottom||v.motion||!visible||bar.hidden)return;
   v.goto();show('');swim.hidden=true;
 }
 swim.onclick=leaveWet;
 function note(text){until=elapsed+3;msg=text}
 let hotkey;
 function show(title,text,fn,key="F"){
   hotkey=key;
   bar.hidden=!visible||!title;
   const line=elapsed<until?msg:title;
   if(label.textContent!==line)label.textContent=line;
   btn.hidden=!text;action=fn;
   if(text&&btn.textContent!==key+' · '+text)btn.textContent=key+' · '+text;
 }
 function operate(){if(action&&!pending&&!bar.hidden&&!btn.hidden)action()}
 btn.onclick=operate;
 function press(e){
   if(!swim.hidden&&e.code==='KeyN'&&!e.repeat&&!/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)){
     e.stopImmediatePropagation();e.preventDefault();leaveWet();return;
   }
   if(e.code!=='Key'+hotkey||!action||bar.hidden||btn.hidden||e.repeat||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
   e.stopImmediatePropagation();e.preventDefault();operate()
 }
 window.addEventListener('keydown',press,true);
 function load(){
   if(!request)request=blueprint().then(m=>{model=m;gpu=renderer(C,scene,m)}).catch(e=>{request=null;note('No se pudo abrir el ascensor');console.warn(e)});
   return request;
 }
 function place(q,x,z,h){
   Object.assign(q,{x:landing.x+x,y:landing.y,z:landing.z+z,travel:h,wall:null,inside:false,lake:undefined,submerged:false,swimOffset:0,waterColumn:0,dive:0,sink:0,onTown:false,seaLevel:0});
   if(q.crown)q.crown.vista=null;
   delete state.routePin;delete state.sectionRig;
   state.travel=state.heading=h;state.tilt=13;state.body=locomotion();
 }
 function enter(q,bottom=false){
   if(!model||state.deck!==q||q.mount?.riding)return;
   if(q.v7)q.v7.goto('lomo');
   until=0;
   // The concourse uses a frozen tangent frame and its own colliders.
   // It neither advances the whale nor samples an atlas floor.
   const anchor=C.Matrix4.clone(q.hubAnchor||q.frame);
   place(q,0,bottom?-62:1.8,bottom?Math.PI:0);
   const v={hub:true,bottom,cut:!bottom,anchor,actions:[],revision:0,eye:[0,1],
     cancelTravel(){},hit(x,y,z){return !Number.isFinite(v.sample(x,z).height)},
     sample(x,z){
       const height=floorAt(x-landing.x,z-landing.z,v.bottom,!!v.motion||v.sealed,model.walls);
       return {height,ceiling:landing.y+(v.cut?7.2:27),terrain:true};
     },
     goto(){delete q.v7;delete q.hubReturn;delete q.hubAnchor;place(q,0,-10,0)}
   };
   delete q.hubReturn;
   Object.defineProperty(q,'v7',{value:v,configurable:true});
 }
 // Pick a clear camera arm once, when arriving outside an atlas door.
 function faceStreet(q){
   let best=-1;
   for(let i=0;i<16;i++){
     const h=i*Math.PI/8,dx=-Math.sin(h),dz=Math.cos(h);
     let d=1;
     for(;d<=20;d++){
       const x=q.x+d*dx,z=q.z+d*dz;
       if(q.v7.sample(x,z).height>q.y+1.5||q.v7.hit(x,q.y+2+d*.3,z,.58,true))break;
     }
     if(d>best){best=d;state.heading=state.travel=q.travel=h}
   }
   state.tilt=21;
 }
 async function travel(q,id){
   pending=true;show('Preparando la conexión…');
   try{
     const anchor=q.v7.anchor;
     await boot(id);
     if(state.deck===q&&q.v7&&!q.v7.hub){
       if(id.startsWith('barrio-'))faceStreet(q);
       q.hubReturn=true;Object.defineProperty(q,'hubAnchor',{value:anchor,configurable:true});
     }
   }finally{pending=false}
 }
 function ride(q,v){
   if(v.motion)return;
   place(q,0,1.55,0);
   v.motion=rideFrame(0,!v.bottom);v.ride=true;v.time=0;v.cut=true;
 }
 function tick(dt,active){
   const q=state.deck;elapsed+=dt;
   visible=active&&boarded(q)&&!state.dead&&!state.map&&!state.free;
   swim.hidden=true;
   if(!q||!q.placed){show('');return false}
   const x=q.x-landing.x,z=q.z-landing.z,v=q.v7;
   if(pending){show('Preparando la conexión…');return !!v?.hub}
   if(!v?.hub){
     if(!v){delete q.hubReturn;delete q.hubAnchor}
     if(q.hubReturn){
       show('Conexión · Plaza Abisal','Volver a la plaza',()=>enter(q,true),'J');
     }else if(!v&&!q.inside&&hypot(x,z)<175){
       load();
       if(hypot(x,z)<20){
         if(!model)show('Preparando ascensor…');
         else if(q.mount?.riding)show('Desmonta para entrar');
         else if(z> -5.2&&z<4&&abs(x)<2&&visible)enter(q);
         else show(q.submerged?'Esclusa · '+Math.round(q.waterColumn)+' m de profundidad':'Lago de los Ecos','Entrar al ascensor',()=>enter(q));
       }else show('');
     }else show('');
     return !!q.v7?.hub;
   }
   if(!visible){show('');return true}
   if(abs(x)<10||z< -73)until=0;
   const port=scene.journey?.port;
   // Keep the top door shut even during the final opening phase of a
   // submerged ascent. The cabin remains dry until the player opts in.
   v.sealed=(!v.bottom||v.motion?.progress<.01)&&lockDepth(port,v.sealed);
   if(v.motion){
      v.time+=dt;v.motion=rideFrame(v.time,!v.bottom);
      const amount=Math.round(100*(v.bottom?1-v.motion.progress:v.motion.progress));
      show((v.bottom?'Subiendo al lago':'Bajando a la plaza')+' · '+amount+' %');
      if(v.motion.complete){v.bottom=!v.bottom;v.motion=null;v.ride=false;v.revision++}
      return true;
   }
   if(v.sealed){
     v.cut=true;
     if(z< -3.9)q.z=landing.z-3.9;
     const depth=Math.max(0,Math.round(-port));
     show(Number.isFinite(depth)?'Esclusa cerrada · '+depth+' m de profundidad · Puedes esperar a que emerja':'Comprobando profundidad…','Bajar a la plaza',()=>ride(q,v));
     swim.hidden=!Number.isFinite(depth);
     return true;
   }
   v.cut=z> -5.1&&abs(x)<6;
   if(!v.bottom&&!v.cut){v.goto();show('');return false}
   if(v.cut){
     show('Ascensor · '+(v.bottom?'Plaza Abisal':'Lago de los Ecos'),v.bottom?'Subir al lago':'Bajar a la plaza',()=>ride(q,v));
   }else if(z> -11&&abs(x)<8){
     show('Plaza Abisal · Mercados a los lados · Metro al fondo','Subir al lago',()=>ride(q,v));
   }else if(z< -73){
     const target=x< -14?['Londres','barrio-5']:x>14?['Puerto Abisal','barrio-37']:['Metro · Andén central','EST-06'];
     show('Intercambiador · Plaza Abisal',target[0],()=>travel(q,target[1]));
   }else if(abs(abs(x)-21)<10&&Math.min(...[-26,-48,-70].map(d=>abs(z-d)))<8){
     const product=x<0?'Frutería':'Panadería';
     show(product+' · '+(stock().coin||0)+' monedas','Comprar provisiones · 1 moneda',()=>note(trade()?'Provisiones guardadas':'Necesitas una moneda'));
   }else if(abs(x)<11&&z< -33&&z> -59){
     show('Fuente de las mareas','Ir al Corazón',()=>travel(q,'corazon'));
   }else show('Plaza Abisal · Mercado a los lados · Metro al fondo');
   return true;
 }
 scene.primitives.add({update(frame){
   const q=state.deck;
   if(!gpu||!frame.passes.render||!q?.frame||!boarded(q)||state.free||state.map||q.inside)return;
   if(q.v7?!q.v7.hub:hypot(q.x-landing.x,q.z-landing.z)>135)return;
   gpu.render(q,frame.commandList,elapsed);
 },isDestroyed:()=>false,destroy(){gpu?.destroy();bar.remove();window.removeEventListener('keydown',press,true)}});
 return tick;
}
