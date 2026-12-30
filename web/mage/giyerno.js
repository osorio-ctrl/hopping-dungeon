import {weaponRenderer,add,forward,perchPoint} from './weapons.js';
import {destination} from '../terrain/terrain-stream.js';
import {Steering,MothBack,bendMoth,wingPoint} from '../moth/steering.js';
import {solve} from '../moth/steps.js';
import {clamp} from '../world.js';
const {sin,cos,sqrt,abs,min,max,exp,hypot,PI}=Math;

// White underfur, black guard hairs on ears, primaries and tail.
// Coordinates: lateral, forward, height relative to the chest.
export function rabbit(mesh,origin,yaw,beat,fold,roll=0,pitch=0,scale=1,rig=null){
 const wingState={clock:beat/4.4,flight:1-fold,fold};
 const frames=rig?.frames;
 const f=forward(yaw,pitch),l=forward(yaw+PI/2),u=forward(yaw,pitch+PI/2);
 function at(x,y,z){
   if(frames){
     // Giyerno's mesh uses (right, forward, up). The moth rig uses
     // (right, up, forward), with eight model units between joints.
     const q=bendMoth([x*36,z*36,y*36],frames,y>.265&&abs(x)<.25);
     x=q[0]/36;y=q[2]/36;z=q[1]/36;
   }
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
   // Paired diagonal steps use the moth IK solver on four shorter limbs.
   for(const front of [false,true]){
     const phase=(rig?.stride||0)+(s>0?PI:0)+(front?0:PI);
     const hip=[s*(front?.096:.14),front?.164:-.27,-.045];
     const gait=rig?.gait||0,walking=rig?.walking;
     const reach=(front?.16:-.25)+.12*gait*cos(phase);
     const lifted=max(0,sin(phase))*.095*gait;
     const z=walking?-.292+lifted:-.206;
     const goal=[s*(front?.107:.16),walking?reach:front?.12+.095*fold:-.42+.37*fold,z];
     const {knee,foot}=solve(hip,goal,[s*.24,front?-1:1,.2],front?.144:.19,front?.15:.202);
     bar(hip,knee,front?.103:.198,front?.108:.18,snow,.8,l);
     bar(knee,foot,.093,.085,blue,.83,l);
     const toe=add(foot,[0,front?.052:.084,-.012]);
     bar(foot,toe,.095,.054,0xf7fcf8,.77,l);
     for(let i=-1;i<=1;i++){
       const claw=add(toe,[.026*i,0,0]);
       bar(claw,add(claw,[0,.031,-.016]),.021,.022,night,.5);
     }
   }
   // Evaluate the moth wing surface at each feather root, vane and tip.
   // The free trailing edges lag the main wing on the downstroke.
   const wing=(r,chord,camber=0,rear=0)=>{
     const q=wingPoint(s*(3+r),camber,chord,s,rear,wingState);
     return [s*.078+q[0]*.022, .035+q[2]*.021, .09+(q[1]-8.3)*.022];
   };
   const shoulder=wing(0,0),elbow=wing(19,0),wrist=wing(37,0);
   bar(shoulder,elbow,.216,.111,0xfbffff,.73);
   bar(elbow,wrist,.168,.089,0xe1f3f7,.8);
   for(let j=0;j<15;j++){
     const t=j/14,span=t*37,reach=12+21*t;
     const chord=-18-10*sin(PI*t)+7*t;
     const root=wing(span,0),split=wing(span+reach*.63,chord*.65,-1.7),
       tip=wing(span+reach,chord,-3.2-2*(1-t),1);
     bar(root,split,.126,.071,j%2?0xf9fffe:0xe6f6fb,.92);
     bar(split,tip,.118,.055,j>=9?(j>=12?night:0x567c92):0xb9d8e9,.25);
   }

 }
 let prior=[0,-.365,0];
 for(let n=1;n<=12;n++){
   const t=n/12;
   const p=[.14*t*sin(beat*.54-t*4),-.36-.8*t+.32*t*fold,-(.32-.21*fold)*sin(PI*t)-.07*fold+.08*t*cos(beat-t*5)];
   const w=n>9?.112-.012*(n-10):.052;
   bar(prior,p,w,w,n>9?night:n===9?blue:0xfffef5,n===12?.15:1,l);
   prior=p;
 }
}
// The same seven linked frames that deform the giant moth. Course is the
// command, the head leads and the thorax (including both wing roots) follows.
export class GiyernoRig{
 constructor(yaw){
   this.spine=new Steering(12);
   this.spine.yaws.fill(yaw);this.spine.rebuild();
   this.back=new MothBack();
   this.time=0;this.yaw=yaw;this.stride=0;this.gait=0;
 }
 step(dt,yaw,pitch,bank,air,speed=0,walking=false){
   this.time+=dt;
   this.spine.step(dt,yaw);
   this.yaw=this.spine.yaw;
   this.walking=walking;
   this.pitch=pitch;this.lean=-bank;this.air=air;
   this.frames=this.back.step(dt,this.time,this,walking);
   this.gait+=((walking?min(1,speed/.8):0)-this.gait)*(1-exp(-dt*15));
   if(walking)this.stride+=dt*speed*2*PI/.82;
   return this;
 }
}
const footHeight=.325;
export function flightStep(a,dt,keys,ground){
 if(!dt)return;
 a.rig??=new GiyernoRig(a.heading);
 a.moving??=a.speed>0;
 a.fold??=a.walking?1:0;
 if(keys.toggle)a.moving=!a.moving;
 if(keys.forward)a.moving=true;
 if(keys.stop)a.moving=false;
 const turn=clamp(keys.x||0,-1,1),nose=clamp((keys.y||0)+(keys.rise||0)-(keys.dive||0),-1,1);
 const boost=!!(a.turbo||keys.boost)&&a.moving;
 const k=1-exp(-dt*6);
 a.turn=(a.turn||0)+(turn-(a.turn||0))*k;
 a.heading+=a.turn*dt*(boost?1.42:2.23);
 a.pitch=clamp(a.pitch+nose*dt*1.32,-1.04,1.18);
 if(keys.land&&!a.walking)a.pitch+=(-.54-a.pitch)*k;
 if(a.walking&&a.pitch>.14&&!keys.land){
   a.walking=false;a.altitude+=.18;a.takeoff=.42;
 }
 if(a.walking)a.pitch=max(0,a.pitch);
 const launching=a.takeoff>0;
 a.takeoff=max(0,(a.takeoff||0)-dt);
 const cruise=a.walking?(boost?4:1.55):(boost?155:35);
 const goal=a.moving?cruise:0;
 const response=goal===0?13:a.walking?9:4;
 const v=a.speed;
 a.speed=goal+(v-goal)*exp(-dt*response);
 const travel=goal*dt+(v-a.speed)/response;
 if(a.speed<.02&&!goal)a.speed=0;
 // Substep turbo over ridges and walking over voxel risers. Keep the
 // player at the launch site. Landing is intentional, never a ground snap
 // while just hovering, and slow downhill travel can follow stairs.
 const steps=max(1,Math.ceil(travel/(a.walking?.14:1.4)));
 for(let i=0;i<steps;i++){
   const span=travel/steps;
   const [lon,lat]=span?destination(a.lon,a.lat,a.heading,span*cos(a.pitch)):[a.lon,a.lat];
   const h=ground(lon,lat);
   const height=Number.isFinite(h)?max(0,h):a.floor;
   if(a.walking&&height-a.floor>.4){a.speed=0;break}
   // A cliff or the shoreline ends walking without snapping to the bottom.
   if(a.walking&&(height<=.05||height<a.floor-.45))a.walking=false;
   a.lon=lon;a.lat=lat;a.floor=height;
   const base=height+footHeight;
   if(a.walking){
     a.altitude=base;
     continue;
   }
   const dz=launching?dt*4.6/steps:keys.land?-dt*5.4/steps:span*sin(a.pitch);
   const desired=a.altitude+dz;
   if(desired<=base+.02&&height>.05&&dz<0&&!launching){
     a.walking=true;a.altitude=base;a.pitch=0;
     a.speed=min(a.speed,1.55);
     if(keys.land){a.moving=false;a.speed=0}
     break;
   }
   const clearance=height<=.05?.82:dz<0||launching?footHeight:Math.min(2.15,max(footHeight,a.altitude-height));
   a.altitude=max(height+clearance,desired);
   if(!a.walking&&dz>=0&&!launching&&height>desired-footHeight)a.altitude=height+2.15;
 }
 a.fold+=((a.walking?1:0)-a.fold)*(1-exp(-dt*9));
 a.cloud+=((boost&&!a.walking?1:0)-a.cloud)*k;
 a.bank+=((-a.turn*.74*(1-a.fold))-a.bank)*k;
 a.beat+=dt*(11+min(8,a.speed*.18));
 a.rig.step(dt,a.heading,a.pitch,a.bank,1-a.fold,a.speed,a.walking);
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
 let petRig,poseYaw;
 let phase='away',age=0,beat=0,anchor,screen,timer,stage,span=.18,release;
 const update=mode=>{
   if(mode==='coming')scene.foley?.('flute');
   if(mode==='perched')scene.foley?.('pet');
   if(mode==='launch'||mode==='released')scene.foley?.('wings');
   phase=mode;age=0;state.companion=mode==='away'?null:{perched:mode==='perched'}};
 function leave(){
   if(state.scout)release={...state.scout};
   else if(anchor&&!state.dead&&!state.map&&!state.free){
     const p=C.Cartographic.fromCartesian(anchor);
     release={lon:p.longitude*180/PI,lat:p.latitude*180/PI,altitude:p.height,
       heading:poseYaw??state.bearing??state.heading,beat,fold:tool.perch,rig:petRig};
   }
   delete state.scout;tool.perch=tool.launch=0;
   if(stage)stage.enabled=false;
   bar.hidden=true;mesh.clear();screen=null;anchor=null;
   update(release?'released':'away');
 }
 bar.firstChild.onclick=()=>{bar.hidden=true};
 bar.lastChild.onclick=leave;
 function call(){
   if(phase==='away'||phase==='released'){
     release=null;petRig=null;tool.perch=1;update('coming');
   }
 }
 function clicked(e){
   if(e.button!==0)return false;
   if(!screen||hypot(e.clientX-screen.x,e.clientY-screen.y)>screen.r){
     if(phase==='coming'||phase==='perched'){leave();return true}
     return false;
   }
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
     floor:state.walkZ||0,heading:state.bearing??state.heading,pitch:0,bank:0,beat,speed:0,
     moving:false,walking:false,rig:petRig,cloud:0,turbo:false,range:9};
   tool.perch=tool.launch=0;update('flying');
 }
 function steer(dx,dy){
   const a=state.scout;
   if(a){a.heading+=dx*.005;a.pitch=clamp(a.pitch-dy*.005,-1.04,1.18)}
 }
 function step(dt,input){
   if(!state.scout)return;
   const a=state.scout;
   flightStep(a,dt,input,ground);
   const k=1-exp(-dt*9);
   a.viewHeading=(a.viewHeading??a.heading)+(a.heading-(a.viewHeading??a.heading))*k;
   a.viewPitch=(a.viewPitch??a.pitch)+(a.pitch-(a.viewPitch??a.pitch))*k;
   const last=a.viewHeight??a.altitude;
   a.viewHeight=a.walking?clamp(last+(a.altitude-last)*k,a.altitude-.17,a.altitude+.17):a.altitude;
   a.viewDt=dt;
 }
 function camera(){
   const a=state.scout;
   if(!a)return;
   const heading=a.viewHeading??a.heading;
   const p=V.fromDegrees(a.lon,a.lat,a.viewHeight??a.altitude);
   const dist=5.3+1.65*a.cloud-.95*(a.fold||0);
   const back=destination(a.lon,a.lat,heading+PI,dist);
   const floor=ground(...back);
   const limit=Math.asin(clamp(((a.viewHeight??a.altitude)-(Number.isFinite(floor)?max(0,floor):a.floor)-.85)/dist,-1,1));
   // Follow a ridge immediately, but ease out when it drops behind the camera.
   const desired=(a.viewPitch??a.pitch)-.19-.11*(a.fold||0);
   const correction=min(0,limit-desired),previous=a.floorPitch??0;
   a.floorPitch=min(correction,previous*exp(-5*(a.viewDt||0)));
   const pitch=desired+a.floorPitch;
   cam.lookAt(p,new C.HeadingPitchRange(heading,pitch,dist));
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
     const lift=1-exp(-age*7),yaw=release.heading+.42*lift;
     const rig=release.rig??=new GiyernoRig(yaw);
     rig.step(dt,yaw,.42*lift,-.23*lift,lift);
     const loc=add([0,0,age*1.75],forward(yaw,.42),age*lift*20);
     render.setFrame(m);rabbit(mesh,loc,rig.yaw,(release.beat||0)+age*15,(release.fold||0)*(1-lift),-.23*lift,.42*lift,1,rig);
     return;
   }
   const a=state.scout;
   if(a){
     anchor=V.fromDegrees(a.lon,a.lat,a.altitude);
     render.setFrame(C.Transforms.eastNorthUpToFixedFrame(anchor));
     const bob=.05*sin(a.beat-.9)*(1-a.fold)+.022*a.rig.gait*sin(2*a.rig.stride);
     rabbit(mesh,[0,0,bob],a.rig.yaw,a.beat,a.fold,a.bank,a.pitch,1,a.rig);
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
     const fold=clamp(1-k*3-f*3,0,1);
     poseYaw=yaw+(PI-.5)*k;
     petRig??=new GiyernoRig(poseYaw);
     petRig.step(dt,poseYaw,.28*f,-.28*k,1-fold);
     rabbit(mesh,loc,petRig.yaw,beat,fold,-.28*k,.28*f,1,petRig);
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
