import {weaponRenderer,add,forward,perchPoint} from './weapons.js';
import {destination} from '../terrain/terrain-stream.js';
import {clamp} from '../world.js';
const {sin,cos,sqrt,abs,min,max,exp,hypot,PI}=Math;

// White underfur, black guard hairs on ears, primaries and tail.
// Coordinates: lateral, forward, height relative to the chest.
export function rabbit(mesh,origin,yaw,beat,fold,roll=0,pitch=0,scale=1){
 const f=forward(yaw,pitch),l=forward(yaw+PI/2),u=forward(yaw,pitch+PI/2);
 function at(x,y,z){
   return add(add(add(origin,l,scale*(x*cos(roll)-z*sin(roll))),u,scale*(z*cos(roll)+x*sin(roll))),f,y*scale);
 }
 function bar(a,b,w,h,color,end=1,flat=u){
   mesh.segment(at(...a),at(...b),w*scale,h*scale,color,flat,end);
 }
 function coat(x,y,z,w,d,h,tone){
   for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
     const t=1-(i*i+j*j)/12.4;
     if(t<=0)continue;
     const p=y+i*d/3.5,q=z+j*h/3.5,r=w*sqrt(t);
     bar([x-r,p,q],[x+r,p,q],d*.297,h*.297,j<-1?0xc0d6e0:j<1?0xe1edf1:tone);
   }
 }
 const snow=0xfffef4,night=0x203540,blue=0xaecad9;
 coat(0,-.04,0,.237,.43,.233,snow);
 coat(0,.3,.156,.196,.235,.188,snow);
 coat(0,.475,.107,.116,.13,.098,0xfff5e7);
 bar([-.038,.589,.125],[.038,.589,.125],.04,.038,0xd4968e);
 for(const s of [-1,1]){
   const a=[s*.096,.21,.255],b=[s*(.155+.045*fold),.05-.165*(1-fold),.576-.18*(1-fold)];
   bar(a,b,.119,.091,0xf7fcf8,.83,l);
   bar(b,[s*.19,b[1]-.07,b[2]+.077],.102,.072,night,.44,l);
   bar([s*.175,.351,.19],[s*.182,.431,.19],.043,.082,0x112d32);
   bar([s*.2,.38,.205],[s*.2,.4,.205],.018,.023,0x79eed1);
   bar([s*.14,-.27,-.015],[s*.177,-.118,-.174],.22,.22,0xf7fbfa,.74,l);
   bar([s*.16,-.168,-.16],[s*.16,-.42+.37*fold,-.198],.107,.08,blue,1,l);
   bar([s*.098,.164,-.045],[s*.107,.12+.095*fold,-.207],.094,.104,0xeff7f5,.73,l);
   for(let i=-1;i<=1;i++)bar([s*.107+.026*i,.12+.095*fold,-.197],[s*.107+.026*i,.157+.095*fold,-.243],.021,.022,night,.48);
   // Wings flex about shoulder, elbow and carpus. Primaries trail the wrist.
   const angle=.42+.78*sin(beat),a1=angle*(1-fold)+.48*fold;
   const a2=(.18+.91*sin(beat-.53))*(1-fold)-.72*fold;
   const bone=(p,d,t)=>[p[0]+s*d*cos(t)*(1-.73*fold),p[1]-d*fold*.83,p[2]+d*sin(t)];
   const shoulder=[s*.135,.035,.091],elbow=bone(shoulder,.42,a1),wrist=bone(elbow,.4,a2);
   bar(shoulder,elbow,.24,.118,0xfbffff,.73);
   bar(elbow,wrist,.174,.09,0xe1f3f7,.8);
   for(let j=0;j<13;j++){
     const t=j/12;
     const root=j<6?bone(shoulder,t*.84,a1):bone(elbow,(t-.5)*.8,a2);
     const theta=a2-.19+.22*t-.22*cos(beat-.8*t)*(1-fold);
     const tip=bone(root,.24+.59*t,theta);
     tip[1]-=(.38-.23*t+.105*sin(PI*t))*(1-.78*fold);
     tip[2]-=.14*(1-t);
     const split=add(root,add(tip,root,-1),.72);
     bar(root,split,.132,.073,j%2?0xf9fffe:0xe6f6fb,.85);
     bar(split,tip,.11,.058,j>=8?(j>=10?night:0x567c92):0xb9d8e9,.23);
   }
 }
 let prior=[0,-.365,0];
 for(let n=1;n<=12;n++){
   const t=n/12;
   const p=[.14*t*sin(beat*.54-t*4),-.36-.8*t+.32*t*fold,-.32*sin(PI*t)-.15*fold+.08*t*cos(beat-t*5)];
   const w=n>9?.112-.012*(n-10):.052;
   bar(prior,p,w,w,n>9?night:n===9?blue:0xfffef5,n===12?.15:1,l);
   prior=p;
 }
}
export function flightStep(a,dt,keys,ground){
 const boost=a.turbo||keys.boost;
 const k=1-exp(-dt*4);
 a.cloud+=((boost?1:0)-a.cloud)*k;
 a.heading+=keys.x*dt*(boost?1.42:2.23);
 a.bank+=(-keys.x*.74-a.bank)*k;
 a.pitch=clamp(a.pitch+(keys.rise-keys.dive)*dt*1.32,-1.04,1.18);
 const target=keys.y<-.15?max(0,1+keys.y):1+.45*max(0,keys.y);
 a.speed+=((boost?155:35)*target-a.speed)*k;
 // Substep over ridges even at turbo speed. The player stays at the launch site.
 const steps=max(1,Math.ceil(a.speed*dt/2));
 for(let i=0;i<steps;i++){
   const span=a.speed*dt/steps;
   [a.lon,a.lat]=destination(a.lon,a.lat,a.heading,span*cos(a.pitch));
   const h=ground(a.lon,a.lat);
   if(Number.isFinite(h))a.floor=max(0,h);
   a.altitude=max(a.floor+2.15,a.altitude+span*sin(a.pitch));
 }
 a.beat+=dt*(8+min(10,a.speed*.21));
 a.range=clamp(a.altitude-a.floor,8,20000);
}

// Sample a density field through the depth of the rabbit. Wind shear grows
// towards the trailing edge, while refraction is applied to the world only.
const mist=`
uniform sampler2D colorTexture;
uniform vec2 center;
uniform float surge;
uniform float age;
uniform float flap;
uniform float bank;
uniform float span;
in vec2 v_textureCoordinates;
float blob(vec3 p,vec3 r){return 1.-length(p/r);}
void main(){
 vec2 uv=v_textureCoordinates;
 vec2 aspect=vec2(czm_viewport.z/czm_viewport.w,1.);
 vec2 d=(uv-center)*aspect;
 float r=length(d);
 vec2 warp=uv-(d/aspect)*surge*(.34*r*r+.023*sin(19.*r-5.*age)*r);
 vec3 c=texture(colorTexture,clamp(warp,0.,1.)).rgb;
 vec2 b=mat2(cos(bank),-sin(bank),sin(bank),cos(bank))*d/max(.001,span);
 if(abs(b.x)<1.94&&abs(b.y)<1.78){
   float sum=0.;
   for(int i=0;i<17;i++){
     vec3 p=vec3(abs(b.x),b.y,float(i)*.085-.68);
     vec3 q=p*13.+vec3(0.,-age,age*6.);
     float eddy=dot(sin(q+sin(q.zxy*1.8)),cos(q.yzx*.73))*.047;
     float a=flap-.21*p.x;
     vec2 wing=mat2(cos(a),-sin(a),sin(a),cos(a))*(p.xy-vec2(.12,.08));
     float f=blob(vec3(wing.x-.68,wing.y,p.z),vec3(.86,.19,.28));
     f=max(f,blob(p-vec3(.0,.0,.0),vec3(.3,.33,.57)));
     f=max(f,blob(p-vec3(.0,.22,.26),vec3(.25,.23,.3)));
     f=max(f,blob(p-vec3(.15+.12*p.y,.47,.18),vec3(.068,.27,.12)));
     f=max(f,blob(p-vec3(.07,-.18,-.43),vec3(.12,.13,.31)));
     sum+=smoothstep(-.23,.36,f+eddy*2.7)*.25;
   }
   float fog=1.-exp(-sum);
   c=mix(c,mix(vec3(.53,.81,1.),vec3(1.,1.,.99),fog),fog*surge);
 }
 out_FragColor=vec4(c,1.);
}`;
export function giyerno(C,scene,state,tool,ground){
 const render=weaponRenderer(C,scene,15000),mesh=render.mesh;
 const V=C.Cartesian3,M=C.Matrix4,cam=scene.camera;
 const world=(m,p)=>M.multiplyByPoint(m,new V(...p),new V());
 const project=p=>C.SceneTransforms.worldToWindowCoordinates(scene,p);
 const bar=document.createElement('div');
 bar.className='giyerno-bar';bar.hidden=true;
 bar.innerHTML='<button aria-label="Giyerno" aria-pressed="true"><svg viewBox="0 0 32 32"><path d="M11 15Q4 1 9 2Q13 2 16 13Q19 2 23 2Q28 1 21 15C32 30 0 32 11 15Z"/><path d="M12 20v1m8-1v1m-5 3h2"/></svg></button><button aria-label="Liberar y volver al Errante"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12"/><path d="M8 8 24 24"/></svg></button>';
 document.body.append(bar);
 const center=new C.Cartesian2(.5,.5);
 let phase='away',age=0,beat=0,anchor,screen,timer,stage,span=.18,release;
 const update=mode=>{
   if(mode==='coming')scene.foley?.('flute');
   if(mode==='perched')scene.foley?.('pet');
   if(mode==='launch'||mode==='released')scene.foley?.('wings');
   phase=mode;age=0;state.companion=mode==='away'?null:{perched:mode==='perched'}};
 function leave(){
   if(state.scout)release={...state.scout};
   delete state.scout;tool.perch=tool.launch=0;
   if(stage)stage.enabled=false;
   bar.hidden=true;mesh.clear();screen=null;anchor=null;
   update(release?'released':'away');
 }
 bar.firstChild.onclick=()=>{bar.hidden=true};
 bar.lastChild.onclick=leave;
 function call(){
   if(phase==='away'||phase==='released'){
     release=null;tool.perch=1;update('coming');
   }
 }
 function clicked(e){
   if(e.button!==0||!screen||hypot(e.clientX-screen.x,e.clientY-screen.y)>screen.r)return false;
   if(phase==='perched'){
     update('launch');tool.launch=.001;
   }else if(state.scout){
     bar.hidden=false;clearTimeout(timer);timer=setTimeout(()=>bar.hidden=true,3600);
   }
   return phase!=='released';
 }
 function launch(){
   const geo=C.Cartographic.fromCartesian(anchor);
   state.scout={lon:geo.longitude*180/PI,lat:geo.latitude*180/PI,altitude:geo.height,
     floor:state.walkZ||0,heading:state.bearing??state.heading,pitch:.16,bank:0,beat,speed:10,cloud:0,turbo:false,range:9};
   tool.perch=tool.launch=0;update('flying');
 }
 function steer(dx,dy){
   const a=state.scout;
   if(a){a.heading+=dx*.005;a.pitch=clamp(a.pitch-dy*.005,-1.04,1.18)}
 }
 function step(dt,input){
   if(!state.scout)return;
   flightStep(state.scout,dt,input,ground);
 }
 function camera(){
   const a=state.scout;
   if(!a)return;
   const p=V.fromDegrees(a.lon,a.lat,a.altitude);
   const dist=5.3+1.65*a.cloud;
   const back=destination(a.lon,a.lat,a.heading+PI,dist);
   const floor=ground(...back);
   const pitch=min(a.pitch-.19,Math.asin(clamp((a.altitude-(Number.isFinite(floor)?max(0,floor):a.floor)-.85)/dist,-1,1)));
   cam.lookAt(p,new C.HeadingPitchRange(a.heading,pitch,dist));
   cam.lookUp(.078);
   if(a.cloud>.005&&!stage){
     stage=scene.postProcessStages.add(new C.PostProcessStage({name:'GiyernoMist',fragmentShader:mist,uniforms:{
       center:()=>center,surge:()=>state.scout?.cloud||0,age:()=>age,span:()=>span,
       bank:()=>state.scout?.bank||0,flap:()=>.42+.78*sin(state.scout?.beat||0)
     }}));
   }
   if(stage)stage.enabled=a.cloud>.005;
 }
 function draw(dt,frame,hands){
   mesh.clear();screen=null;
   if(phase==='away')return;
   age+=dt;beat+=dt*11;
   if(state.dead||state.free||state.map){release=null;leave();return}
   if(phase==='released'){
     if(age>2.6){release=null;update('away');return}
     const m=C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(release.lon,release.lat,release.altitude));
     render.setFrame(m);rabbit(mesh,add([0,0,0],forward(release.heading,.35),age*22),release.heading,beat,0);
     return;
   }
   const a=state.scout;
   if(a){
     anchor=V.fromDegrees(a.lon,a.lat,a.altitude);
     render.setFrame(C.Transforms.eastNorthUpToFixedFrame(anchor));
     rabbit(mesh,[0,0,0],a.heading,a.beat,0,a.bank,a.pitch);
   }else{
     if(tool.id!=='flute'||tool.block||!hands||!frame){leave();return}
     const base=perchPoint(hands);
     const k=phase==='coming'?max(0,1-age/1.22):0;
     const f=phase==='launch'?min(1,age/.38):0;
     tool.launch=f;
     const yaw=state.bearing??state.heading;
     const loc=add(add(base,forward(yaw),k*k*9+f*f*1.07),forward(yaw+PI/2),-k*5);
     loc[2]+=k*k*6+f*.95;
     anchor=world(frame,loc);
     render.setFrame(frame);
     rabbit(mesh,loc,yaw+(PI-.5)*k,beat,clamp(1-k*3-f*3,0,1),-.28*k,.28*f);
     if(phase==='coming'&&!k)update('perched');
     state.companion.look={x:.78,y:clamp(-.56+k*1.45+f,-1,1)};
     if(f===1)launch();
   }
   const pt=project(anchor);
   if(!pt)return;
   const w=scene.canvas.clientWidth,h=scene.canvas.clientHeight;
   center.x=pt.x/w;center.y=1-pt.y/h;
   span=.5/(Math.tan(cam.frustum.fovy*.5)*max(.5,V.distance(cam.positionWC,anchor)));
   screen={x:pt.x,y:pt.y,r:max(29,h*span*(a?1.15:.58))};
   if(!bar.hidden){
     bar.style.left=clamp(pt.x,68,w-68)+'px';
     bar.style.top=max(56,pt.y-screen.r*.74)+'px';
   }
 }
 return {draw,clicked,call,camera,leave,steer,step,get phase(){return phase},get screen(){return screen}};
}
