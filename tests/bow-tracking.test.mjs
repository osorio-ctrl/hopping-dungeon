import {test} from 'node:test';
import assert from 'node:assert/strict';
import Cartesian2 from '@cesium/engine/Source/Core/Cartesian2.js';
import Cartesian3 from '@cesium/engine/Source/Core/Cartesian3.js';
import Matrix4 from '@cesium/engine/Source/Core/Matrix4.js';
import Transforms from '@cesium/engine/Source/Core/Transforms.js';
import {weaponAssist} from '../web/mage/assist.js';
import {bowView,bowAxis,bowReachable} from '../web/mage/bow-aim.js';
import {swivel} from '../web/mage/attention.js';
import {swimBearing} from '../web/mage/aquatic.js';
import {add,arrowRest,fly,shot} from '../web/mage/weapons.js';
import {trackView,combatFrame,frameLook} from '../web/mage/bow-tracking.js';
const {abs,hypot,sin,cos,exp,PI,atan2,max}=Math;
const wrap=a=>atan2(sin(a),cos(a));
function trial(hz,method){
 const dt=1/hz,r={yaw:2.95,pitch:0};
 let peak=0,acc=0,drift=0,jitter=0,sum=0,dy=0,dp=0;
 for(let i=1;i<=hz*8;i++){
   const t=i*dt,u=Math.max(0,Math.min(5,t-1));
   const a=2.95+.74*sin(u*PI*.8)+.28*(t>3);
   const b=.19*sin(u*PI*1.6);
   const yaw=wrap(a+.013*sin(46*t)),pitch=b+.022*sin(28*t);
   const old=r.yaw,p=r.pitch;
   if(method==='follow')trackView(r,yaw,pitch,dt);
   else{
     const k=method==='direct'?1:1-exp(-dt*7);
     r.yaw+=wrap(yaw-r.yaw)*k;r.pitch+=(pitch-r.pitch)*k;
   }
   const y=(r.yaw-old)/dt,x=(r.pitch-p)/dt;
   peak=max(peak,hypot(y,x));acc=max(acc,hypot(y-dy,x-dp)/dt);
   if(t>6.75)jitter+=hypot(y,x)*dt;
   sum+=hypot(y-dy,x-dp);
   drift+=hypot(wrap(a-r.yaw),b-r.pitch)*dt;
   dy=y;dp=x;
 }
 return {peak,acc,error:drift/8,jitter,variation:sum};
}

test('rapid turns, north crossing, direction changes and idle breathing at three frame rates',()=>{
 for(const hz of [30,60,120]){
   const direct=trial(hz,'direct'),ease=trial(hz,'ease'),smooth=trial(hz,'follow');
   assert.ok(smooth.peak<1.7&&smooth.acc<7.3);
   assert.ok(smooth.error<.19);
   for(const other of [direct,ease]){
     assert.ok(smooth.jitter<other.jitter*.15);
     assert.ok(smooth.variation<other.variation*.65);
   }
 }
});

function setup(t,hz=60,z=240){
 const doc=globalThis.document;
 globalThis.document={createElement:()=>({style:{}}),body:{append(){}}};
 t.after(()=>{globalThis.document=doc});
 const frame=Transforms.eastNorthUpToFixedFrame(Cartesian3.fromDegrees(0,0,z));
 const dt=1/hz,state={heading:0,bearing:0,follow:{heading:0,offset:0},body:{swimming:z<0}};
 const tool={id:'bow',guardMix:0,aim:1,down:true,aimBearing:0,pull:1,cursor:{x:600,y:400}};
 const camera={positionWC:new Cartesian3(frame[12]+1.65,0,-6),directionWC:Cartesian3.UNIT_Z};
 const canvas={clientWidth:1200,clientHeight:800,getBoundingClientRect:()=>({left:0,top:0,width:1200,height:800})};
 const scene={camera,canvas,pickPositionSupported:true,useDepthPicking:true,pickPosition:()=>undefined};
 const C={Cartesian2,Cartesian3,Matrix4,SceneTransforms:{worldToWindowCoordinates:(_,p)=>({x:600+32*p.y,y:400})}};
 const manager=weaponAssist(C,scene,state,tool);
 function tick(...actors){
   manager.begin(dt);
   for(const a of actors){
     scene.aimTarget(a,{grid:{heart:{}},anchor:{lon:0,lat:0,z},scale:1,
       transform:()=>[a.x,a.y??20,a.h??1.65]},a.summoned);
   }
   manager.update(frame);
   const view=bowView(tool,state.heading,.2);
   state.follow.heading=view.yaw;
   state.bearing=state.body.swimming?swimBearing(state.bearing,tool.aimBearing,state.body,dt):
     swivel(state.bearing,tool.aimBearing,dt);
   return view;
 }
 return {tick,tool,state,scene,manager,dt};
}
test('a crossing animal cannot steal the focused hostile, including when the cursor is left still',t=>{
 for(const hz of [30,60,120])for(const z of [-35,240]){
   const {tick,tool,state,scene,manager,dt}=setup(t,hz,z);
   const foe={x:.3,summoned:true},animal={x:0,y:21};
   manager.focus(true);
   for(let i=0;i<hz*.22;i++)tick(animal,foe);
   assert.equal(scene.bowFocus,foe);
   for(let i=0;i<hz*2;i++){
     foe.x+=dt*6;
     tick(animal,foe);
     assert.ok(tool.assist?.locked&&tool.assist.enemy);
   }
   assert.ok(abs(state.bearing-Math.atan2(foe.x,20))<.14);
   assert.ok(abs(state.follow.heading-Math.atan2(foe.x,20))<.08);
   const before=state.follow.heading,aim=manager.release(tool.cursor);
   assert.ok(aim.locked&&aim.point[0]>11);
   assert.ok(abs(aim.velocity[0]-6)<.05);
   tool.down=false;
   assert.equal(scene.bowFocus,foe);
   manager.focus(false);
   for(let i=0;i<=20;i++){
     tool.aim=1-i/20;
     assert.ok(abs(wrap(bowView(tool,state.heading,.2).yaw-before))<1e-6);
   }
   assert.equal(scene.bowFocus,undefined);
 }
});

test('cover blocks shots, loss of a pose never redirects the camera, and death clears the lock',t=>{
 const {tick,tool,scene,manager}=setup(t),a={x:0},b={x:0,huntPlayer:true};
 manager.focus(true);
 for(let i=0;i<12;i++)tick(a);
 assert.ok(tool.assist.locked);
 scene.pickPosition=()=>scene.camera.positionWC;
 a.x=1;
 for(let i=0;i<10;i++)tick(a,b);
 assert.equal(tool.assist,undefined);
 assert.equal(scene.bowFocus,a);
 scene.pickPosition=()=>undefined;
 a.x=2;tick(a,b);
 assert.ok(tool.assist.locked&&!tool.assist.enemy);
 scene.pickPosition=()=>scene.camera.positionWC;
 assert.equal(manager.release(tool.cursor),undefined);
 scene.pickPosition=()=>undefined;
 for(let i=0;i<36;i++)tick(b);
 assert.equal(scene.bowFocus,undefined);
 tick(a,b);
 assert.equal(scene.bowFocus,a);
 assert.equal(manager.cycle({deltaY:100,timeStamp:100}),true);
 tick(a,b);
 assert.equal(scene.bowFocus,b);
 b.dead=true;tick(b);
 assert.equal(scene.bowFocus,undefined);
 for(let i=0;i<40;i++)tick();
 a.x=0;for(let i=0;i<15;i++)tick(a);
 for(let i=0;i<30;i++)tick();
 assert.equal(scene.bowFocus,undefined);
});

test('drawing never locks, Ctrl works without a cursor, survives a weapon swap and a guard',t=>{
 const {tick,tool,scene,manager,state}=setup(t),a={x:0,y:11};
 tool.aim=0;
 for(let i=0;i<100;i++)tick(a);
 assert.equal(scene.bowFocus,undefined);
 assert.equal(state.follow.heading,0);
 tool.down=false;tool.cursor=null;tool.id='sword';manager.focus(true);
 tick(a);
 assert.equal(scene.bowFocus,a);
 tool.cursor={x:4,y:1};a.x=8;
 for(let i=0;i<110;i++)tick(a);
 assert.ok(abs(state.bearing-atan2(8,11))<.03);
 assert.ok(abs(state.follow.heading-atan2(8,11))<.03);
 tool.id='bow';tool.serial=1;tool.block=true;tool.guardMix=1;
 tick(a);manager.manual();
 assert.equal(scene.bowFocus,a);
 tool.block=false;tool.guardMix=0;tool.down=true;tick(a);
 assert.equal(manager.release(tool.cursor).locked,true);
 assert.equal(scene.bowFocus,a);
 const old=state.follow.heading;
 manager.focus(false);
 assert.equal(scene.bowFocus,undefined);
 assert.equal(state.heading,old);
 manager.reset();assert.equal(tool.assist,undefined);
});

test('wheel cycles a stable list both ways, zoom and tool changes do not steal the lock',t=>{
 const {tick,scene,manager}=setup(t);
 const a={x:2,y:5},b={x:0,y:12,huntPlayer:true},c={x:1,y:19},dead={x:0,y:1,dead:true};
 manager.focus(true);tick(dead,b,c,a);assert.equal(scene.bowFocus,a);
 const wheel=(timeStamp,deltaY=100,props={})=>manager.cycle({deltaY,timeStamp,...props});
 assert.equal(wheel(10,100,{altKey:true}),false);
 assert.equal(wheel(40,100,{shiftKey:true}),false);
 assert.equal(wheel(50),true);tick(c,a,b);assert.equal(scene.bowFocus,b);
 c.y=3;
 wheel(65);tick(c,a,b);assert.equal(scene.bowFocus,b);
 wheel(180);tick(c,b,a);assert.equal(scene.bowFocus,c);
 wheel(300);tick(c,a,b);assert.equal(scene.bowFocus,a);
 wheel(430,-100);tick(b,c,a);assert.equal(scene.bowFocus,c);
 c.dead=true;tick(c,b,a);assert.equal(scene.bowFocus,a);
 a.y=59;for(let i=0;i<35;i++)tick(a,b);
 assert.equal(scene.bowFocus,b);
});

test('an unseen animal behind the player can start a smooth turn, then use the animated heart',t=>{
 const {tick,scene,state,manager,tool}=setup(t);
 tool.id='sword';tool.down=false;tool.cursor=null;manager.focus(true);
 const behind={x:1,y:-9};
 const frame=Transforms.eastNorthUpToFixedFrame(Cartesian3.fromDegrees(0,0,240));
 const p=Matrix4.multiplyByPoint(frame,new Cartesian3(1,-9,1),new Cartesian3());
 manager.begin(1/60);scene.focusCandidate(behind,p,1);manager.update(frame);
 assert.equal(scene.bowFocus,behind);
 assert.equal(tool.assist,undefined);
 assert.ok(Math.abs(tool.tracking.yaw)<.01);
 for(let i=0;i<180;i++)tick(behind);
 assert.ok(abs(state.follow.heading-atan2(1,-9))<.04);
 assert.ok(abs(state.bearing-atan2(1,-9))<.04);
 scene.camera.directionWC=Cartesian3.negate(Cartesian3.UNIT_Z,new Cartesian3());
 tick(behind);
 assert.equal(tool.assist.locked,true);
});

test('launch leads lateral travel with drag and gravity from the physical grip, without homing',()=>{
 for(const hz of [30,60,120])for(const draw of [.5,1])for(const v of [-6,6]){
   const grip=[.25,.63,2.09],point=[4,30,1.32],velocity=[v,.32,.68];
   const aim={locked:true,point,velocity,weight:1};
   const axis=bowAxis(grip,{point:[-16,15,2],bearing:0},draw,aim);
   assert.ok(bowReachable(axis,0));
   const arrow=shot(add(grip,axis,arrowRest),axis,draw);
   const dt=1/hz;
   for(let i=0;i<hz*1.4&&!arrow.stuck;i++){
     const steps=Math.ceil(dt*hypot(...arrow.v)/.14);
     let n=0;
     fly(arrow,dt,[0,0,0],p=>{
       const at=add(point,velocity,(i+(++n)/steps)*dt);
       return hypot(...add(p,at,-1))<.11;
     });
   }
   assert.ok(arrow.stuck);
 }
});

test('a near pigeon wins over a visible whale, even across camera cuts and sustained foreground cover',t=>{
 const {tick,scene,manager,tool}=setup(t),pigeon={x:0,y:6},foe={x:0,y:24,huntPlayer:true};
 scene.boss={visible:true,pose:{lon:0,lat:.002,z:240}};
 manager.focus(true);
 tick(foe,pigeon);
 assert.equal(scene.bowFocus,pigeon);
 scene.pickPosition=()=>scene.camera.positionWC;
 for(let i=0;i<90;i++){
   pigeon.x=1+i*.01;tick(foe,pigeon);
   assert.equal(scene.bowFocus,pigeon);
   assert.equal(manager.release(tool.cursor),undefined);
 }
 scene.pickPosition=()=>undefined;
 scene.camera.directionWC=Cartesian3.negate(Cartesian3.UNIT_Z,new Cartesian3());
 for(let i=0;i<60;i++)tick(foe,pigeon);
 assert.equal(scene.bowFocus,pigeon);
 scene.camera.directionWC=Cartesian3.UNIT_Z;
 pigeon.x=0;tick(foe,pigeon);
 assert.equal(tool.assist.locked,true);
});
test('the horizon cannot start a lock, but a mounted archer can reach a whale in range',t=>{
 const {tick,scene,manager,tool}=setup(t);
 scene.boss={visible:true,pose:{lon:0,lat:.06,z:240}};
 manager.focus(true);tick();
 assert.equal(scene.bowFocus,undefined);
 scene.boss.pose.lat=.009;
 tick();assert.equal(scene.bowFocus,undefined);
 tool.air=true;tick();assert.equal(scene.bowFocus,scene.boss);
});
test('perspective framing keeps target and feet on screen at different zooms and aspect ratios',()=>{
 for(const f of [.52,.65,.86,1.04])for(const radius of [7,14,24,48]){
   for(const [d,h] of [[3,-1.45],[10,-1],[18,4],[30,0],[46,10],[32,-7]]){
     const {pitch:p,extra}=combatFrame(d,h,radius,f,d<8?1:0);
     const arm=Math.min(radius+extra,48);
     const look=frameLook({distance:d,height:h,facing:0},0,p,arm,f);
     const top=atan2(d*sin(p)+h*cos(p),arm+d*cos(p)-h*sin(p))-look;
     const foot=-atan2(1.85*cos(p),arm+1.85*sin(p))-look;
     assert.ok(abs(top)<.46*f&&abs(foot)<.46*f,JSON.stringify({f,radius,d,h,top,foot}));
   }
 }
});
