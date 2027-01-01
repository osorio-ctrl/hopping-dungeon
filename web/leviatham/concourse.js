import {coach,marketCars,nearCar} from './v7/streetCars.js';
import {lockDepth} from './levels.js';
import {landing} from './station.js';
import {locomotion} from '../mage/motion.js';
import {beltIcon} from '../mage/toolbelt.js';
import {square,atSquare,railCurve,railExit,isRail} from './v7/rail.js';
import {viaduct} from './v7/viaduct.js';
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
 if(bottom&&abs(z+39)<3&&abs(x)<22)return Infinity;
 if(bottom)for(const [u,v,w,d] of walls)if(abs(x-u)<w+.48&&abs(z+39-v)<d+.48)return Infinity;
 return landing.y;
}

// The two illuminated keypads in tools/abyss.py sit just inside the doors.
export function keypad(x,z,heading=0){
 if(abs(x)>=4.96||z< -3.98||z>4)return null;
 // Walking in from the lake puts both door panels behind the camera.
 // In that view the brass arrow on the rear wall is the control.
 if(Math.cos(heading)<-.25)return [0,3.72,4.1];
 if(hypot(abs(x)-3.54,z+4.1)>6)return null;
 return [x<0?-3.54:3.54,2.12,-3.98];
}
export function liftWall(x,z){
 return abs(x)<6.6&&abs(z)<5.45&&!Number.isFinite(floorAt(x,z,false,false,[]));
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
 const r=await fetch(new URL('./abyss.b64?v=329807f39be6daca',import.meta.url));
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
     uniformMap:{...apertureMap(scene),phase:()=>time,cameraSide:()=>side,mode:()=>name==='train'||name.startsWith('coach')?4:name==='hall'||name==='platform'||name==='entrance'?2:cut?(name==='shaft'||name==='gate'?3:1):0},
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
   if(depth>0)add('shaft',0,((depth*168)%8)-4);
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
 
 let track,streetCurve=railCurve([[0,0,0],[150,0,0]]);
 const copies=[];
 function city(q,list,clock){
   const v=q.v7,M=C.Matrix4,V=C.Cartesian3,move=(m,x,y,z)=>M.multiplyByTranslation(m,new V(x,-z,y),new M());
   const world=move(q.frame,-q.x,-q.y-q.treeLift,-q.z);
   const ride=v.ride?.vehicle?v.ride:null,station=v.route?.kind==='Estación';
   const plaza=!v.route&&atSquare(q.x,q.y,q.z);
   if(!ride&&!station&&!plaza&&!v.ride?.stationLift){
     if(!v.cave&&!v.ride&&!v.route){
       cut=false;time=clock;let slot=5;
       for(const n of v.nodes||[]){
         if(n.access==null||n.access===42)continue;
         const [a,y,b]=n.p,h=v.chart.sample(a,b).height;
         if(abs(y-q.y)<18&&Number.isFinite(h))part('entrance',move(world,a,h,b),slot++);
       }
     }
     return;
   }
   cut=false;time=clock;
   const base=plaza?move(world,square.x,square.y,square.z):world;
   function part(name,matrix,slot){
     const source=commands.get(name)||upload(name);
     const cmd=slot==null?source:(copies[slot]??=C.DrawCommand.shallowClone(source));
     cmd.modelMatrix=matrix;list.push(cmd);
   }
   if(v.ride?.stationLift){
     cut=true;
     const cam=M.multiplyByPoint(M.inverseTransformation(q.frame,new M()),scene.camera.positionWC,new V());
     const r=hypot(cam.x,cam.y)||1;V.fromElements(cam.x/r,0,-cam.y/r,side);
     part('cabin',q.frame);part('left',q.frame);part('right',q.frame);
     part('shaft',move(q.frame,0,(-q.y%8)-4,0));return;
   }
   let curve=streetCurve,d=0;
   if(plaza){
     part('hall',base);
     for(const car of v.shuttles||[]){
       const name='coach'+car.type;
       groups[name]??=coach(car.type,unit);
       const m=move(world,car.x,car.y,car.z);
       const r=C.Matrix3.fromRotationZ(-car.angle+(car.forward?0:Math.PI));
       part(name,M.multiplyByMatrix3(m,r,new M()));
     }
     const lift=move(base,0,0,square.lift);
     const camera=M.multiplyByPoint(M.inverseTransformation(lift,new M()),scene.camera.positionWC,new V());
     const u=square.x-q.x,w=q.z-square.z-square.lift;
     const dx=camera.x+u,dz=-camera.y-w,t=clamp((u*dx-w*dz)/(dx*dx+dz*dz||1));
     if(v.inLift){
       cut=true;
       const r=hypot(camera.x,camera.y)||1;
       V.fromElements(camera.x/r,0,-camera.y/r,side);
       part('cabin',lift);part('left',move(lift,-2.45,0,0));part('right',move(lift,2.45,0,0));
     }else if(!(t>0&&abs(t*dx-u)<7&&abs(w+t*dz)<5.9&&t*camera.z<10)){
       part('cabin',lift);part('roof',lift);part('left',move(lift,-2.45,0,0));part('right',move(lift,2.45,0,0));
     }
     part('platform',base);
   }else if(ride){
     curve=ride.curve;d=ride.position;
   }else{
     const exit=v.arrival?{edge:v.arrival,reverse:v.arrival.b.id===v.place}:railExit(v,q,q.travel);
     if(!exit)return;
     curve=railCurve(exit.edge.path);d=exit.reverse?curve.length:0;
   }
   track??=viaduct(C,scene);
   track.draw(curve,d,base,list,plaza);
   function frame(s,span=3.8){
     const a=curve.at(s-span),b=curve.at(s+span),along=V.normalize(new V(b[0]-a[0],a[2]-b[2],b[1]-a[1]),new V());
     const lateral=V.normalize(V.cross(V.UNIT_Z,along,new V()),new V());
     const up=V.cross(along,lateral,new V()),r=new C.Matrix3();
     [along,lateral,up].forEach((t,i)=>C.Matrix3.setColumn(r,i,t,r));
     const p=new V((a[0]+b[0])/2,-(a[2]+b[2])/2,(a[1]+b[1])/2);
     return M.multiply(base,M.fromRotationTranslation(r,p),new M());
   }
   if(!plaza){
     if(d<140)part('platform',frame(0),3);
     if(d>curve.length-140)part('platform',frame(curve.length),4);
   }
   for(let i=-1;i<=1;i++)part('train',frame(d+12.94*i),i+1);
 }
 return {render,city,destroy(){track?.destroy();for(const c of commands.values())c.vertexArray.destroy();program.destroy()}};
}

export function concourse(C,scene,state,boot){
 let request,model,gpu,elapsed=0,pending=false,until=0,msg='',action,visible;
 const bar=document.createElement('div');
 bar.id='abyssTransit';
 bar.className='hd-icons';
 bar.style.cssText='position:fixed;z-index:90;left:var(--pad,14px);bottom:calc(max(91px,71px + env(safe-area-inset-bottom)) + clamp(94px,28vw,126px) + 16px);pointer-events:auto';
 bar.innerHTML='<button type="button"></button>';
 bar.hidden=true;document.body.append(bar);
 const btn=bar.firstElementChild,toolbar=bar.style.cssText;
 let panel;
 const worldPoint=new C.Cartesian3(),offset=new C.Cartesian3();
 function project(){
   if(!panel||bar.hidden)return;
   const q=state.deck;
   if(!q?.frame||q.v7!==panel.owner){bar.hidden=true;return}
   C.Cartesian3.fromElements(panel.x-q.x,q.z-panel.z,panel.y-q.y-q.treeLift,offset);
   C.Matrix4.multiplyByPoint(q.frame,offset,worldPoint);
   const uv=C.SceneTransforms.worldToWindowCoordinates(scene,worldPoint);
   const valid=uv&&uv.x>=0&&uv.y>=0&&uv.x<=scene.canvas.clientWidth&&uv.y<=scene.canvas.clientHeight;
   bar.style.visibility=valid?'visible':'hidden';
   if(!valid)return;
   const rect=scene.canvas.getBoundingClientRect();
   bar.style.transform='translate3d('+(rect.left+uv.x)+'px,'+(rect.top+uv.y)+'px,0) translate(-50%,-50%)';
 }
 const unpin=scene.preRender.addEventListener(project);
 const liftIcon=beltIcon('<rect x="4" y="3" width="24" height="26" rx="4"/><path d="M11 23V9m-4 5 4-5 4 5m6-5v14m-4-5 4 5 4-5"/>');
 const foodIcon=beltIcon('<path d="M4 13h24l-4 13H8zM9 13l6-9m8 9-6-9M13 18v4m6-4v4"/>');
 const swim=document.createElement('button');
 swim.innerHTML=beltIcon('<path d="M3 23q4 4 8 0t8 0t9 0M6 18l10-7-6-5m6 5 7 7"/><circle cx="23" cy="8" r="3"/>');
 swim.title=swim.ariaLabel='Salir nadando · N';swim.hidden=true;bar.append(swim);
 function leaveWet(){
   const v=state.deck?.v7;
   if(!v?.hub||!v.sealed||v.bottom||v.motion||!visible||bar.hidden)return;
   v.goto();show('');swim.hidden=true;
 }
 swim.onclick=leaveWet;
 swim.style.cssText='position:absolute;left:100%;top:0;display:none';
 function controls(q,v,x,z,bottom,sealed=false){
   const p=keypad(x,z,state.heading);
   if(!p||!visible){show('');return}
   show('Ascensor',bottom?'Subir al lago':'Bajar a la plaza',()=>{
     if(q.v7!==v||v.motion||!keypad(q.x-(bottom&&!v.hub?square.x:landing.x),q.z-(bottom&&!v.hub?square.z+square.lift:landing.z),state.heading))return;
     if(!v.hub)enter(q,true);
     if(q.v7?.hub)ride(q,q.v7);
   });
   if(!panel)bar.style.cssText='position:fixed;z-index:90;left:0;top:0;width:54px;height:54px;pointer-events:auto;visibility:hidden';
   panel={owner:v,x:q.x-x+p[0],y:q.y+p[1],z:q.z-z+p[2]};
   if(sealed){swim.hidden=false;swim.style.display='grid'}
 }
 function note(text){until=elapsed+3;msg=text}
 let hotkey;
 function show(title,text,fn,key="F"){
   if(panel&&title!=='Ascensor'){panel=null;bar.style.cssText=toolbar}
   hotkey=key;
   bar.hidden=!visible||!text;
   btn.hidden=!text;action=fn;
   if(text){
     const name=(elapsed<until?msg:text)+' · '+key;
     if(btn.title!==name){btn.title=btn.ariaLabel=name;btn.innerHTML=text.includes('Comprar')?foodIcon:liftIcon}
   }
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
   const x=q.x-(bottom?square.x:landing.x),z=q.z-(bottom?square.z+square.lift:landing.z);
   const heading=state.heading;
   if(q.v7)q.v7.goto('lomo');
   until=0;
   // The concourse uses a frozen tangent frame and its own colliders.
   // It neither advances the whale nor samples an atlas floor.
   const anchor=C.Matrix4.clone(q.hubAnchor||q.frame);
   place(q,x,max(-3.65,z),heading);
   state.range=15;
   const v={hub:true,bottom,cut:true,anchor,actions:[],revision:0,eye:[0,1],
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
 async function street(q){
   pending=true;show('');
   const dx=q.x-landing.x,dz=q.z-landing.z,heading=state.heading;
   try{
     await boot('plaza');
     if(q.v7?.place==='plaza'){
       Object.assign(q,{x:square.x+dx,z:square.z+square.lift+dz});
       q.v7.inLift=true;q.v7.obstacle=obstacle;
       state.heading=heading;
     }
     if(q.v7?.hub){q.v7.bottom=false;q.v7.cut=true}
   }finally{pending=false}
 }
 function obstacle(x,z,lift=0){
   if(liftWall(x,z-square.lift))return true;
   if(lift>=.6)return false;
   if(abs(x)<20&&abs(z)<3.46)return true;
   for(const [u,v,w,d] of model.walls)if(abs(x-u)<w+.52&&abs(z-v)<d+.52)return true;
   return false;
 }
 function ride(q,v){
   if(v.motion)return;
   show('');
   if(!v.bottom){scene.preloadMarket?.();boot(null,true)}
   v.motion=rideFrame(0,!v.bottom);v.time=0;v.cut=true;
 }
 function tick(dt,active){
   const q=state.deck;elapsed+=dt;
   visible=active&&boarded(q)&&!state.dead&&!state.map&&!state.free;
   swim.hidden=true;swim.style.display="none";
   if(!q||!q.placed){show('');return false}
   const x=q.x-landing.x,z=q.z-landing.z,v=q.v7;
   if(v?.inLift)v.inLift=false;
   if(pending){show('Preparando la conexión…');return !!v?.hub}
   if(!v?.hub){
     if(v&&!v.dorsal){
        if(isRail(v.route)||v.ride?.stationLift||v.nodes?.some(n=>n.access!=null)||atSquare(q.x,q.y,q.z))load();
        if(model&&!v.room&&!v.ride&&!v.route&&atSquare(q.x,q.y,q.z)){
          v.shuttles??=marketCars();
          v.obstacle=obstacle;
          const u=q.x-square.x,w=q.z-square.z;
          if(q.vehicle||nearCar(q))show('');
          else if(!q.mount?.riding&&abs(u)<5&&abs(w-square.lift)<4.45&&abs(q.y-square.y)<1){
            v.inLift=true;
            controls(q,v,u,w-square.lift,true);
          }
          else if(abs(abs(u)-20)<7&&min(abs(w-14),abs(w-31))<6)
             show('Puesto','Comprar provisiones · 1 moneda',()=>note(trade()?'Provisiones guardadas':'Necesitas una moneda'));
          else show('');
        }else show('');
      }else if(!v&&!q.inside&&hypot(x,z)<175){
       load();
       if(hypot(x,z)<20){
         if(!model)show('Preparando ascensor…');
         else if(q.mount?.riding)show('Desmonta para entrar');
         else if(z> -4.48&&z<4&&abs(x)<2&&visible&&!q.vehicle){show('');enter(q)}
         else show('');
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
      if(v.motion.complete){v.bottom=!v.bottom;v.motion=null;v.revision++;if(v.bottom)street(q)}
      return true;
   }
   if(v.sealed){
     v.cut=true;
     if(z< -3.9)q.z=landing.z-3.9;
     const depth=Math.max(0,Math.round(-port));
     controls(q,v,x,z,v.bottom,Number.isFinite(depth));
     return true;
   }
   v.cut=z> -5.1&&abs(x)<6;
   if(!v.bottom&&!v.cut){v.goto();show('');return false}
   if(v.cut)controls(q,v,x,z,v.bottom);
   else show('');
   return true;
 }
 scene.primitives.add({update(frame){
   const q=state.deck;
   if(!gpu||!frame.passes.render||!q?.frame||!boarded(q)||state.free||state.map||q.inside)return;
   if(q.v7&&!q.v7.hub){
      if(!q.v7.room&&!q.v7.dorsal)gpu.city(q,frame.commandList,elapsed);
      return;
    }
    if(!q.v7&&hypot(q.x-landing.x,q.z-landing.z)>135)return;
   gpu.render(q,frame.commandList,elapsed);
 },isDestroyed:()=>false,destroy(){unpin();gpu?.destroy();bar.remove();window.removeEventListener('keydown',press,true)}});
 tick.active=()=>!bar.hidden;
 return tick;
}
