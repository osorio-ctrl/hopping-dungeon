import {rideMoth} from '../moth/travel.js';
import {followMothSeat} from '../moth/contact.js';
import {locomotion} from './motion.js';
import {size,bodyBase} from '../moth/range.js';
import {scoutCruise} from '../moth/locomotion.js';
import {weaponRenderer,add,forward,perchPoint} from './weapons.js';
import {turboTrail,flightStrokes} from './turbo-trail.js';
import {destination} from '../terrain/terrain-stream.js';
import {Steering,MothBack,bendMoth,wingPoint} from '../moth/steering.js';
import {solve} from '../moth/steps.js';
import {toolbelt,beltIcon,animals} from './toolbelt.js';
import {clamp} from '../world.js';
import {follow} from './camera.js';
import {frameLook} from './bow-tracking.js';
import {airPose,aerobatics,scoutOrigin} from './giyerno-air.js';
const {sin,cos,sqrt,abs,min,max,exp,hypot,PI}=Math;

// Sweep the segment behind the mount, not just the terrain below the
// camera endpoint. As the boom rises its horizontal reach shortens.
export function mountPitch(a,z,heading,dist,desired,ground){
 const azimuth=heading+PI,step=dist/48;
 let elevation=clamp(-desired,-1.53,1.53);
 for(let i=1;i<=48;i++){
   const end=dist*cos(elevation),r=min(i*step,end);
   const h=ground(...destination(a.lon,a.lat,azimuth,r));
   if(Number.isFinite(h)){
     const clearance=h+5-z;
     // For an uphill edge budget the unsampled portion of the interval.
     const near=clearance>0?max(.5,r-step):r;
     elevation=max(elevation,Math.atan2(clearance,near));
   }
   if(r>=end)break;
 }
 // Apply collision constraints immediately and release only the extra tilt.
 const extra=max(0,elevation+desired);
 a.boomLift=max(extra,(a.boomLift||0)*exp(-5*(a.viewDt??0)));
 return clamp(desired-a.boomLift,-1.565,1.53);
}

// White underfur, black guard hairs on ears, primaries and tail.
// Coordinates: lateral, forward, height relative to the chest.
export function rabbit(mesh,origin,yaw,beat,fold,roll=0,pitch=0,scale=1,rig=null,tips=null){
 const glide=rig?.glide||0,reverse=rig?.reverse||0,hover=rig?.hover||0;
 const wingState={clock:beat/4.4,flight:(1-fold)*(1-glide),fold};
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
     const hanging=hover+reverse;
     const z=walking?-.292+lifted+.127*rig.tuck+.063*rig.compress:-.206-.077*hanging+.095*glide;
     const goal=[s*(front?.107:.16),walking?reach:front?.12+.095*fold+.085*reverse:-.42+.37*fold+.156*hanging,z];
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
     // Rotate the whole stroke plane forward on the power stroke when
     // backing up. Keep the leading edge open while coasting.
     const angle=reverse*(.57-.4*cos(beat-.012*r))+.11*hover-.17*glide;
     const x=q[0]*.022,y=q[2]*.021;
     return [s*.078+x*cos(angle)-s*y*sin(angle),.035+y*cos(angle)+s*x*sin(angle),
       .09+(q[1]-8.3)*.022+.09*glide*(r/70)**2];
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
     if(j===14&&tips)tips.push(at(...tip));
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
 return at(...prior);
}
// The same seven linked frames that deform the giant moth. Course is the
// command, the head leads and the thorax (including both wing roots) follows.
export class GiyernoRig{
 constructor(yaw){
   this.spine=new Steering(12);
   this.spine.yaws.fill(yaw);this.spine.rebuild();
   this.back=new MothBack();
   this.tuck=this.compress=0;this.time=0;this.yaw=yaw;this.stride=0;this.gait=0;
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
const hopLimit=2.10;
const smooth=t=>t*t*(3-2*t);
const angleDelta=(from,to)=>Math.atan2(sin(to-from),cos(to-from));

// The takeoff point is the last sample on the lower tread. Reach the
// next tread's height before moving the paws across the vertical face.
function hopStep(a,dt){
 const j=a.hop;
 j.age+=dt;
 const t=min(1,j.age/j.duration);
 const u=clamp((t-.10)/.90,0,1);
 const travel=smooth(clamp((u-j.clear)/(1-j.clear),0,1));
 [a.lon,a.lat]=destination(j.lon,j.lat,j.heading,j.span*travel);
 a.altitude=j.base+u*(j.rise+4*j.arc*(1-u));
 a.tuck=sin(PI*u);
 a.springPitch=.32*sin(2*PI*u);
 a.compress=t<.10?sin(PI*t/.10):0;
 if(t>=1){
   a.floor=j.base+j.rise-footHeight;
   a.hop=null;a.landing=.16;a.tuck=a.springPitch=0;
 }
}
function walk(a,dt,keys,ground,water){
 a.groundYaw??=a.heading;
 a.turn=0;a.pitch=0;
 a.landing=max(0,(a.landing||0)-dt);
 a.compress=sin(PI*a.landing/.16);
 if(a.hop){hopStep(a,dt);return}
 const x=keys.x||0,y=(keys.y||0)+Number(!!keys.forward)-Number(!!keys.stop);
 const strength=min(1,hypot(x,y));
 a.moving=strength>.04;
 if(!a.moving){a.speed=0;return}
 // Feet travel in the camera frame. Rotate the articulated spine toward
 // that direction independently, keeping the orbit fixed when backing up.
 const yaw=a.groundYaw+Math.atan2(x,y);
 a.heading+=clamp(angleDelta(a.heading,yaw),-7*dt,7*dt);
 const speed=(keys.boost||a.turbo?4:1.65)*strength;
 a.speed+=(speed-a.speed)*(1-exp(-dt*14));
 const travel=a.speed*dt,steps=max(1,Math.ceil(travel/.105)),span=travel/steps;
 for(let i=0;i<steps;i++){
   const [lon,lat]=destination(a.lon,a.lat,yaw,span);
   const z=ground(lon,lat);
   if(!Number.isFinite(z)||z-a.floor>hopLimit){a.speed=0;break}
   const wet=z<.2||!!water?.(lon,lat,z);
   if(wet||z<a.floor-hopLimit){
     a.walking=false;a.moving=false;a.speed=0;
     a.lon=lon;a.lat=lat;a.floor=max(0,z);
     if(wet)a.entering=true;
     a.orbitYaw=a.groundYaw;a.orbitPitch=a.groundPitch??0;
     break;
   }
   if(abs(z-a.floor)>.18){
     // Check the landing pad so a short run-up cannot skip the next wall.
     let reach=span;
     for(const extra of [.09,.18,.27]){
       const h=ground(...destination(lon,lat,yaw,extra));
       if(!Number.isFinite(h)||abs(h-z)>.035)break;
       reach=span+extra;
     }
     const rise=z-a.floor,arc=.18+.37*abs(rise);
     a.hop={lon:a.lon,lat:a.lat,base:a.altitude,span:reach,heading:yaw,rise,
       age:0,arc,clear:max(0,rise/(4*arc)),duration:sqrt(8*arc/18)/.9};
     hopStep(a,dt*(steps-i)/steps);
     break;
   }
   a.lon=lon;a.lat=lat;a.floor=z;a.altitude=z+footHeight;
 }
}

export function flightStep(a,dt,keys,ground,blocked,water){
 if(!dt)return;
 a.rig??=new GiyernoRig(a.heading);
 a.orbitYaw??=a.heading;
 a.orbitPitch??=0;
 a.fold??=a.walking?1:0;
 if(a.walking&&(keys.toggle||keys.rise)){
   a.orbitYaw=a.groundYaw??a.heading;a.orbitPitch=a.groundPitch??0;
   a.walking=false;a.moving=false;a.speed=0;a.turn=0;
   a.hop=null;a.landing=a.compress=a.tuck=a.springPitch=0;
   a.takeoff=.46;
 }
 if(a.walking){
   a.drive=a.liftAxis=a.vertical=a.airSpeed=0;
   a.boosting=false;
   walk(a,dt,keys,ground,water);
 }else fly(a,dt,keys,ground,water);
 const k=1-exp(-dt*6);
 a.fold+=((a.walking?1-.3*(a.tuck||0):0)-a.fold)*(1-exp(-dt*12));
 a.cloud+=((a.boosting&&!a.walking?1:0)-a.cloud)*k;
 a.rush=flightStrokes(a,dt);
 a.bank+=((-a.turn*.74*(1-a.fold))-a.bank)*k;
 a.rig.tuck=a.tuck||0;
 a.rig.compress=a.compress||0;
 aerobatics(a,dt,ground,blocked);
 airPose(a,dt);
 a.zoom??=1;
 a.zoom+=((a.zoomGoal??1)-a.zoom)*(1-exp(-dt*9));
 a.range=clamp(max(a.altitude-a.floor,5.3*a.zoom),8,20000);
}

function fly(a,dt,keys,ground,water){
 const turn=clamp(keys.x||0,-1,1);
 a.steering=abs(turn)>.04;
 const drive=a.drive=clamp((keys.y||0)+Number(!!keys.forward)-Number(!!keys.stop),-1,1);
 const nose=a.liftAxis=keys.land?-1:clamp((keys.rise||0)-(keys.dive||0),-1,1);
 a.moving=!!(drive||nose);
 const boost=a.boosting=!a.submerged&&!!(a.turbo||keys.boost)&&drive>0;
 const k=1-exp(-dt*6);
 a.turn=(a.turn||0)+(turn-(a.turn||0))*k;
 a.heading+=a.turn*dt*(keys.aim?1.1:boost?1.42:2.23);
 a.pitch+=((nose*(drive?.62:.91))-a.pitch)*k;
 const launching=a.takeoff>0;
 const lift=min(dt,a.takeoff||0)*4.6;
 a.takeoff=max(0,(a.takeoff||0)-dt);
 // Stop each axis on release, including after a boost. Reverse never
 // turns the chest around and climbing alone never adds forward motion.
 const goal=drive*(a.submerged?8:drive<0?14:boost?155:scoutCruise);
 const prior=a.airSpeed??a.speed;
 const v=prior*goal>0?prior:0;
 a.airSpeed=goal+(v-goal)*exp(-dt*4);
 const travel=goal*dt+(v-a.airSpeed)/4;
 a.vertical=launching?lift/dt:keys.land?-5.4:nose*(boost?68:18);
 const steps=max(1,Math.ceil(abs(travel)/1.4));
 for(let i=0;i<steps;i++){
   const span=travel/steps;
   const [lon,lat]=span?destination(a.lon,a.lat,a.heading,span):[a.lon,a.lat];
   const h=ground(lon,lat);
   const height=Number.isFinite(h)?max(0,h):a.floor;
   a.lon=lon;a.lat=lat;a.floor=height;
   const pool=Number.isFinite(h)?water?.(lon,lat,h):a.pool;
   a.pool=pool;
   if(pool){
     // The waterline anchors the ocean renderer. Only the bed stops a dive.
     a.floor=pool.level;
     const wet=a.altitude<=pool.level+.18||a.entering;
     if(wet&&!nose&&!launching)a.vertical=-1.5;
     if(wet)a.vertical=clamp(a.vertical,-6,8);
     a.altitude=max(pool.bed+footHeight,a.altitude+a.vertical*dt/steps);
     a.submerged=a.altitude<pool.level;
     if(nose>0||a.submerged)a.entering=false;
     continue;
   }
   a.submerged=a.entering=false;
   const base=height+footHeight;
   const dz=a.vertical*dt/steps;
   const desired=a.altitude+dz;
   if(desired<=base+.02&&height>.05&&dz<0&&!launching){
     a.walking=true;a.altitude=base;a.pitch=0;a.turn=0;
     a.groundYaw=a.orbitYaw;a.groundPitch=a.orbitPitch;a.landing=.16;
     a.moving=false;a.speed=a.vertical=a.airSpeed=0;
     break;
   }
   a.altitude=max(height+footHeight,desired);
   if(dz>=0&&!launching&&height>desired-footHeight)a.altitude=height+2.15;
 }
 a.speed=hypot(a.airSpeed,a.vertical);
}

// The hop belongs to the paws. Follow the tread change, without its
// ballistic arc or the wing tuck. Carry intentional climbs at flight speed.
export function scoutView(a,dt){
 const j=a.walking&&a.hop;
 const target=j?j.base+j.rise*smooth(clamp(j.age/j.duration,0,1)):a.altitude;
 if(!Number.isFinite(a.viewHeight)||abs(target-a.viewHeight)>40+dt*a.speed){
   a.viewHeight=target;a.viewHeightVelocity=0;
 }
 if(!a.walking&&!a.takeoff&&a.moving)
   a.viewHeight+=dt*(a.vertical??a.speed*sin(a.pitch));
 follow(a,'viewHeight',target,dt,a.walking?9:12);
 const margin=(a.zoom??1)*(a.walking?1.13:1.48);
 const gap=a.altitude-a.viewHeight;
 if(abs(gap)>margin){
   a.viewHeight=a.altitude-Math.sign(gap)*margin;
   a.viewHeightVelocity=0;
 }
 follow(a,'viewFold',a.walking?1:0,dt,10);
 const heading=a.walking?(a.groundYaw??a.heading):(a.orbitYaw??a.heading);
 const pitch=a.walking?(a.groundPitch??-.18):(a.orbitPitch??0);
 a.viewHeading??=heading;
 a.viewHeading+=angleDelta(a.viewHeading,heading)*(1-exp(-dt*9));
 follow(a,'viewPitch',pitch,dt,15);
 a.viewDt=dt;
}

// Fit the entire 144-unit wingspan, including the banked wing tips,
 // inside the smaller frustum axis. Only lock-on enforces the fit;
 // manual zoom stays available outside that mode.
export function mothLockRange(k,range,fovy,aspect,radius=80){
 const half=Math.min(fovy*.5,Math.atan(Math.tan(fovy*.5)*aspect));
 return Math.max(range,radius*k/Math.sin(Math.max(.05,half)));
}
// Manual touch orbit remains authoritative even when the lock temporarily
// loses/reacquires its target. Preserve the final orientation for a smooth
// resumption of automatic tracking after the fingers leave the screen.
export function scoutTouchOrbit(a,on,now){
 if(!a)return;
 a.touchOrbit=on;
 if(!on)a.touchOrbitUntil=now+1400;
}
export function applyScoutTracking(a,r,now){
 const yaw=a.walking?'groundYaw':'orbitYaw',pitch=a.walking?'groundPitch':'orbitPitch';
 if(a.touchOrbit||now<(a.touchOrbitUntil||0)){
   r.manualYaw=r.yaw=a[yaw]??a.viewHeading??a.heading;
   r.manualPitch=r.pitch=.18-(a[pitch]??a.viewPitch??0);
   r.hold=.2;r.yawRate=r.pitchRate=0;
   return false;
 }
 a[yaw]=r.yaw;a[pitch]=.18-r.pitch;
 return true;
}
export function orbitScout(a,dx,dy){
 const yaw=a.walking?'groundYaw':'orbitYaw',pitch=a.walking?'groundPitch':'orbitPitch';
 a[yaw]=(a[yaw]??a.heading)+dx*.005;
 a[pitch]=clamp((a[pitch]??0)-dy*.005,-1.30,1.65);
}

export function scoutWater(scene,lakeAt,lon,lat,h){
 const lake=lakeAt(lon,lat);
 if(!lake&&h>=.2)return;
 const level=lake?h:0;
 return {level,bed:level-Math.max(0,scene.waterDepth({lon,lat},lake))};
}

export function giyerno(C,scene,state,tool,ground,blocked,lakeAt){
 const water=(lon,lat,h)=>scoutWater(scene,lakeAt,lon,lat,h);
 const render=weaponRenderer(C,scene,15000,420,true,true),mesh=render.mesh;
 const V=C.Cartesian3,M=C.Matrix4,cam=scene.camera;
 const world=(m,p)=>M.multiplyByPoint(m,new V(...p),new V());
 const project=p=>C.SceneTransforms.worldToWindowCoordinates(scene,p);
 const belt=toolbelt(document.body,leave);
 const cinema=document.getElementById('impacts');
 belt.bar.hidden=true;
 let petRig,poseYaw,trail;
 const contactPoints=[];
 function drawFlight(m,loc,rig,beat,fold,bank,pitch,walking=false,flow=forward(rig.yaw,pitch)){
   const tips=[];
   render.setFrame(m);
   rabbit(mesh,loc,rig.yaw,beat,fold,bank,pitch,1,rig,tips);
   const stroke=Math.floor((beat+PI-.46)/(2*PI));
   if(stroke>rig.soundStroke&&!walking&&fold<.8&&!(rig.glide>.65)){
     const q=C.Cartographic.fromCartesian(world(m,loc));
     scene.foley?.('flap',(1-fold)**2*(1-(rig.glide||0)),0,{lon:q.longitude*180/PI,lat:q.latitude*180/PI,z:q.height});
   }
   rig.soundStroke=stroke;
   for(const p of [loc,...tips]){
     const g=C.Cartographic.fromCartesian(world(m,p));
     contactPoints.push({lon:g.longitude*180/PI,lat:g.latitude*180/PI,z:g.height});
   }
   scene.wingWind?.emit(rig,m,tips,flow,3.2,walking?0:1-fold);
 }
 let phase='away',age=0,beat=0,anchor,screen,headScreen,release;
 const update=mode=>{
   if(mode==='coming')scene.foley?.('flute');
   if(mode==='perched')scene.foley?.('pet');
   phase=mode;age=0;state.companion=mode==='away'?null:{perched:mode==='perched'}};
 const main=belt.bar.querySelector('[data-tool="giyerno"]');
 const original=main.innerHTML,back=belt.bar.querySelector('[data-tool="return"]');
 function pilot(giant){
   if(giant.dead||state.deck)return;
   if(phase!=='away')leave();
   phase='away';release=null;state.companion=null;belt.bar.classList.add('rider');
   giant.stroking=0;
   scene.giantPrey?.orders?.delete(giant.id);
   state.body=locomotion();delete state.perch;delete state.supportFrame;
   const {lon,lat,z,heading}=giant;
   const walking=giant.rabbit||giant.air<.08;
   state.scout={giant,lon,lat,altitude:z,floor:z-13*size(giant),heading,walking,
     groundYaw:heading,orbitYaw:heading,groundPitch:-.46,orbitPitch:-.46,pitch:0,bank:0,beat:0,turn:0,cloud:0,speed:0,range:450,zoom:1};
   const [name,path]=animals[giant.rabbit?1:2];
   belt.bar.ariaLabel='Herramientas de '+name;
   back.title=back.ariaLabel='Desmontar';
   main.title=main.ariaLabel=name;
   main.innerHTML=beltIcon('<path d="'+path+'"/>');
   screen=headScreen=null;belt.select(0);belt.show(true,innerWidth/2,innerHeight*.14);
 }
 function leave(){
   trail?.clear();
   if(state.scout?.giant){
     const a=state.scout.giant;
     if(!a.rabbit){delete a.mountedPitch;delete a.mountedBank;delete a.cliff}
     if(state.scout.seated){
       state.perch=a.id;state.travel=a.heading;state.heading=state.scout.viewHeading??a.heading;
       // Re-enter the player camera at the actual rider position,
       // rather than blending the old giant-scale eye through terrain.
       state.returnFromMount={heading:state.heading,height:state.walkZ};
     }
     delete state.scout;screen=headScreen=null;belt.bar.classList.remove('rider');belt.show(false);main.innerHTML=original;belt.bar.ariaLabel='Herramientas de Giyerno';
     back.title=back.ariaLabel='Volver al Errante';
     main.title=main.ariaLabel='Controlar a Giyerno';return;
   }
   if(state.scout)release={...state.scout};
   else if(anchor&&!state.dead&&!state.map&&!state.free){
     const p=C.Cartographic.fromCartesian(anchor);
     release={lon:p.longitude*180/PI,lat:p.latitude*180/PI,altitude:p.height,
       heading:poseYaw??state.bearing??state.heading,beat,fold:tool.perch,rig:petRig};
   }
   delete state.scout;tool.perch=tool.launch=0;
   trail?.clear();
   belt.show(false);mesh.clear();screen=null;anchor=null;
   update(release?'released':'away');
 }
 function call(){
   if(phase==='away'||phase==='released'){
     release=null;petRig=null;tool.perch=1;update('coming');
   }
 }
 function revealHead(e){
   if(!state.scout?.giant||!headScreen||!e||e.button!==0)return false;
   const {x,y,r}=headScreen;
   if(hypot(e.clientX-x,e.clientY-y)>r||hypot(e.clientX-innerWidth*.5,e.clientY-innerHeight*.5)<18)return false;
   belt.reveal();return true;
 }
 function tapTarget(e){
   return e.button===0&&!!screen&&hypot(e.clientX-screen.x,e.clientY-screen.y)<=screen.r;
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
     belt.reveal();
   }
   return phase!=='released';
 }
 function launch(){
   const geo=C.Cartographic.fromCartesian(anchor);
   state.scout={lon:geo.longitude*180/PI,lat:geo.latitude*180/PI,altitude:geo.height,
     floor:state.walkZ||0,heading:state.bearing??state.heading,pitch:0,bank:0,beat,speed:0,
     moving:false,walking:false,rig:petRig,cloud:0,turbo:false,range:9};
   belt.select(0);belt.show(true);
   tool.perch=tool.launch=0;update('flying');
 }
 function steer(dx,dy){
   const a=state.scout;
   if(!a)return;
   orbitScout(a,dx,dy);
   if(a.giant)a.touchOrbitUntil=performance.now()+1400;
 }
 function zoom(delta){
   const a=state.scout;
   if(a)a.zoomGoal=clamp((a.zoomGoal??1)*exp(delta),a.giant?.012:.48,3.6);
 }
 function step(dt,input){
   if(!state.scout)return;
   const a=state.scout;
   if(a.giant){
     const b=a.giant,k=size(b);
     if(b.dead){leave();return}
     if(b.rabbit){
       Object.assign(a,{input,lon:b.lon,lat:b.lat,heading:b.heading,altitude:bodyBase(b),floor:b.z,
         speed:b.speed,moving:b.speed>.01});
       a.zoom+=((a.zoomGoal??1)-a.zoom)*(1-exp(-dt*9));
     }else if(dt&&!(b.stiffUntil>performance.now())){
       if(!input.guided)rideMoth(a,dt,{...input,aim:tool.down},k,ground);
     }
     if(!b.rabbit)followMothSeat(state,a.seatHeight??8*k);
     // The animal remains the central subject. The manual zoom factor
     // applies in exactly the same way with or without target lock.
     const wide=(b.rabbit?91:190)*k;
     const fitted=mothLockRange(k,wide,cam.frustum.fovy,cam.frustum.aspectRatio,b.rabbit?45:80);
     a.rush=b.rabbit?0:flightStrokes(a,dt);
     a.range=fitted*a.zoom*(1+(cinema.checked?.065:0)*follow(a,'windPull',a.lastRush||0,dt,4));
     scoutView(a,dt);
     return;
   }
   flightStep(a,dt,input,ground,blocked,water);
   scoutView(a,dt);
 }
 function camera(){
   const a=state.scout;
   if(!a)return;
   const heading=a.viewHeading??a.heading;
   if(a.giant){
     const b=a.giant,k=size(b),height=b.rabbit?b.z+20*k+(bodyBase(b)-b.z)*.68:a.altitude;
     // The flight view already follows vertical velocity. A second spring
     // trails a boosted climb by hundreds of metres and loses the mount.
     const z=b.rabbit?follow(a,'giantHeight',height,a.viewDt||0,5):clamp(a.viewHeight??height,height-2*k,height+2*k);
     const dist=max((b.rabbit?36:82)*k,a.range);
     // Lock-on and draw never focus the tiny rider or cut the wings.

     const centre=V.fromDegrees(a.lon,a.lat,z);
     const pitch=mountPitch(a,z,heading,dist,(a.viewPitch??0)-.18,ground);
     cam.lookAt(centre,new C.HeadingPitchRange(heading,pitch,dist));
     // Keep the saddle and wing tips in frame while sharing the shot.
     const look=frameLook(tool.tracking,heading,-pitch,dist,cam.frustum.fovy);
     const margin=max(0,cam.frustum.fovy*.43-Math.atan2((b.rabbit?25:48)*k,dist));
     a.lockLook??=0;
     cam.lookUp(follow(a,'lockLook',clamp(look,-margin,margin),a.viewDt||0,8));
     const pt=project(centre);
     if(pt){
       const r=clamp(scene.canvas.clientHeight*(b.rabbit?25:48)*k/(2*dist*Math.tan(cam.frustum.fovy*.5)),44,innerHeight*.46);
       const head=destination(a.lon,a.lat,b.heading,(b.rabbit?16:24)*k);
       const anchor=project(V.fromDegrees(...head,(b.rabbit?bodyBase(b)+19*k:a.altitude+9*k)));
       // Keep the head hotspot for mouse interaction.
       headScreen=anchor?{x:anchor.x,y:anchor.y,r:clamp(r*.24,22,40)}:null;
       screen={x:pt.x,y:pt.y,r};
     }else screen=headScreen=null;
     belt.show(true,innerWidth/2,Math.max(56,innerHeight*.14));
     return;
   }
   const p=V.fromDegrees(a.lon,a.lat,a.viewHeight??a.altitude);
   const dist=(5.3+(cinema.checked?1.65*a.cloud:0)-.95*(a.viewFold||0))*(a.zoom??1);
   const back=destination(a.lon,a.lat,heading+PI,dist);
   const floor=ground(...back);
   const groundZ=Number.isFinite(floor)?(water(...back,floor)?.bed??floor):(a.pool?.bed??a.floor);
   const limit=clearance=>Math.asin(clamp(((a.viewHeight??a.altitude)-groundZ-clearance)/dist,-1,1));
   const desired=(a.viewPitch??a.pitch)-.19-.11*(a.viewFold||0);
   // Smooth out steps at the eye too. Only intervene immediately if the
   // boom would actually enter terrain, rather than for every stair.
   const pitch=min(limit(.28),follow(a,'viewBoom',min(desired,limit(.85)),a.viewDt||0,14));
   if(pitch<a.viewBoom){a.viewBoom=pitch;a.viewBoomVelocity=0}
   cam.lookAt(p,new C.HeadingPitchRange(heading,pitch,dist));
   cam.lookUp(.078);
 }
 function draw(dt,frame,hands){
   mesh.clear();contactPoints.length=0;
   if(state.scout?.giant){
     const a=state.scout;
     if(a.rush>.01&&!state.deck&&!state.free&&!state.dead&&!state.map){
       const center=V.fromDegrees(a.lon,a.lat,a.altitude);
       const m=C.Transforms.eastNorthUpToFixedFrame(center);
       const ahead=world(m,forward(a.heading,a.pitch).map(x=>x*a.range*.65));
       const span=28*size(a.giant)/(Math.tan(cam.frustum.fovy*.5)*max(1,V.distance(cam.positionWC,center)));
       trail??=turboTrail(C,scene);
       trail.draw(a,project(center),project(ahead),span,cinema.checked?1:.84);
     }else trail?.clear();
     return;
   }
   screen=null;
   if(phase==='away')return;
   age+=dt;beat+=dt*11;
   if(state.dead||state.free||state.map){release=null;leave();return}
   if(phase==='released'){
     if(age>2.6){release=null;update('away');return}
     const m=C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(release.lon,release.lat,release.altitude));
     const lift=1-exp(-age*7),yaw=release.heading+.42*lift;
     const rig=release.rig??=new GiyernoRig(yaw);
     for(const key of ['glide','hover','reverse','curl'])rig[key]=(rig[key]||0)*exp(-dt*9);
     rig.step(dt,yaw,.42*lift,-.23*lift,lift);
     const loc=add([0,0,age*1.75],forward(yaw,.42),age*lift*20);
     drawFlight(m,loc,rig,(release.beat||0)+age*15,(release.fold||0)*(1-lift),-.23*lift,.42*lift);
     return;
   }
   const a=state.scout;
   if(a){
     anchor=V.fromDegrees(a.lon,a.lat,a.altitude);
     const m=C.Transforms.eastNorthUpToFixedFrame(anchor);
     const flow=a.moving?forward(a.heading,Math.atan2(a.vertical,a.airSpeed)):forward(a.rig.yaw);
     drawFlight(m,scoutOrigin(a),a.rig,a.beat,a.fold,a.poseBank??a.bank,a.rig.pitch,a.walking,flow);
     trail?.clear();
     if(cinema.checked&&a.rush>.01){
       trail??=turboTrail(C,scene);
       const ahead=world(m,flow.map(x=>x*42));
       const span=.5/(Math.tan(cam.frustum.fovy*.5)*max(.5,V.distance(cam.positionWC,anchor)));
       trail.draw(a,project(anchor),project(ahead),span);
     }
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
     const fold=clamp(1-k*3-f*3,0,1);
     poseYaw=yaw+(PI-.5)*k;
     petRig??=new GiyernoRig(poseYaw);
     petRig.step(dt,poseYaw,.28*f,-.28*k,1-fold);
     drawFlight(frame,loc,petRig,beat,fold,-.28*k,.28*f);
     if(phase==='coming'&&!k)update('perched');
     state.companion.look={x:.78,y:clamp(-.56+k*1.45+f,-1,1)};
     if(f===1)launch();
   }
   const pt=project(anchor);
   if(!pt)return;
   const w=scene.canvas.clientWidth,h=scene.canvas.clientHeight;
   const span=.5/(Math.tan(cam.frustum.fovy*.5)*max(.5,V.distance(cam.positionWC,anchor)));
   screen={x:pt.x,y:pt.y,r:max(29,h*span*(a?1.15:.58))};
   if(a)belt.show(true,pt.x,pt.y-screen.r*.91-38);
 }
 return {pilot,belt,zoom,draw,contactPoints,clicked,tapTarget,revealHead,call,camera,leave,steer,step,get phase(){return phase},get screen(){return screen}};
}
