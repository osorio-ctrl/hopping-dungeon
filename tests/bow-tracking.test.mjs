import {test} from 'node:test';
import assert from 'node:assert/strict';
import Cartesian2 from '@cesium/engine/Source/Core/Cartesian2.js';
import Cartesian3 from '@cesium/engine/Source/Core/Cartesian3.js';
import Matrix4 from '@cesium/engine/Source/Core/Matrix4.js';
import Transforms from '@cesium/engine/Source/Core/Transforms.js';
import {weaponAssist} from '../web/mage/assist.js';
import {bowView,bowAxis,bowReachable,orbitBow} from '../web/mage/bow-aim.js';
import {swivel} from '../web/mage/attention.js';
import {swimBearing} from '../web/mage/aquatic.js';
import {add,arrowRest,fly,shot} from '../web/mage/weapons.js';
import {trackView} from '../web/mage/bow-tracking.js';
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
   const foe={x:.3,summoned:true},animal={x:0};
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
   for(let i=0;i<=20;i++){
     tool.aim=1-i/20;
     assert.ok(abs(wrap(bowView(tool,state.heading,.2).yaw-before))<1e-6);
   }
   assert.equal(scene.bowFocus,undefined);
 }
});

test('brief cover reserves the target without shooting through it, sustained cover and death clear it',t=>{
 const {tick,tool,scene,manager}=setup(t),a={x:0},b={x:0,huntPlayer:true};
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
 for(let i=0;i<12;i++)tick(b);
 assert.equal(scene.bowFocus,b);
 b.dead=true;tick(b);
 assert.equal(scene.bowFocus,undefined);
 for(let i=0;i<40;i++)tick({x:3});
 a.x=0;for(let i=0;i<15;i++)tick(a);
 for(let i=0;i<30;i++)tick();
 assert.equal(scene.bowFocus,undefined);
});

test('hover and fast passes leave the camera free, deliberate drags and orbit unlock smoothly',t=>{
 const {tick,tool,scene,manager,state}=setup(t),a={x:0};
 tool.down=false;tool.aim=0;
 for(let i=0;i<30;i++)tick(a);
 assert.equal(scene.bowFocus,undefined);
 tool.down=true;tool.aim=1;
 for(let i=0;i<4;i++)tick(a);
 assert.equal(scene.bowFocus,undefined);
 for(let i=0;i<15;i++)tick(a);
 assert.equal(scene.bowFocus,a);
 tool.cursor.x+=130;tick(a);
 assert.equal(scene.bowFocus,undefined);
 tool.cursor.x=600;
 for(let i=0;i<35;i++)tick(a);
 assert.equal(scene.bowFocus,a);
 a.x=10;
 for(let i=0;i<55;i++)tick(a);
 const old=state.follow.heading;
 manager.manual();
 assert.equal(scene.bowFocus,undefined);
 assert.ok(orbitBow(tool,6,2));
 assert.ok(abs(bowView(tool,state.heading,.2).yaw-old+.03)<1e-5);
 manager.reset();assert.equal(tool.assist,undefined);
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
