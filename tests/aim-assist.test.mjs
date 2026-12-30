import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import Cartesian2 from '@cesium/engine/Source/Core/Cartesian2.js';
import Cartesian3 from '@cesium/engine/Source/Core/Cartesian3.js';
import Matrix4 from '@cesium/engine/Source/Core/Matrix4.js';
import Transforms from '@cesium/engine/Source/Core/Transforms.js';
import {hostile,selectAim,weaponAssist} from '../web/mage/assist.js';
import {bowAxis} from '../web/mage/bow-aim.js';
import {heldSword,shot,fly,add,arrowRest,sweep} from '../web/mage/weapons.js';
import {pose} from '../web/mage/procedural.js';
import {decode} from '../web/mage/skin.js';
import {errantGlb} from '../web/mage/errant.js';
import {locomotion} from '../web/mage/motion.js';

test('Nearby threats win close ties but the cursor wins at the edge and can switch immediately',()=>{
 const player={},wild={},foe={huntPlayer:true};
 const animal={x:10,y:0,distance:2,actor:wild},enemy={x:22,y:0,distance:2,actor:foe,enemy:true};
 const pick=(x,prior,visible=()=>true)=>selectAim([animal,enemy],{x,y:0},40,3.1,prior,visible);
 assert.equal(pick(10).row.actor,foe);
 assert.equal(pick(10,null,r=>!r.enemy).row.actor,wild);
 enemy.x=40;
 assert.equal(pick(10,foe).row.actor,wild);
 assert.equal(pick(41,wild).row.actor,foe);
 assert.ok(pick(84).weight<.05);
 assert.equal(pick(87,foe),undefined);
 foe.dead=true;assert.equal(pick(40).row.actor,wild);
 animal.distance=3.2;assert.equal(pick(10),undefined);
 for(const a of [foe,{retaliate:1},{attack:{hostile:true}},{pursuing:true},{summoned:true},{mode:'chase',target:player}])
   assert.ok(hostile(a,player));
 assert.ok(!hostile({mode:'chase',target:wild},player));
});
test('A moving cursor can cross almost overlapping animals without oscillation',()=>{
 const left={x:50,y:0,distance:6,actor:{}},right={...left,x:68,actor:{}};
 let prior=left.actor;
 for(const [i,x] of [58,60,59,58,60,60,58,62,60,58,59].entries()){
   prior=selectAim([left,right],{x,y:0},40,46,prior,()=>true).row.actor;
   assert.equal(prior,i>=7?right.actor:left.actor);
 }
 assert.equal(prior,right.actor);
});
test('Posed target on land and underwater, orbit, last instant dodge, depth occlusion and real arrow flight',()=>{
 const save=globalThis.document;
 globalThis.document={createElement:()=>({style:{}}),body:{append(){}}};
 try{
 for(const fps of [30,60,120])for(const z of [-55,800]){
   const frame=Transforms.eastNorthUpToFixedFrame(Cartesian3.fromDegrees(0,0,z));
   const actor={},state={bearing:0},tool={guardMix:0,id:'bow',cursor:{x:317,y:200}};
   const eye=new Cartesian3(frame[12]+1.65,0,-6);
   const C={Cartesian2,Cartesian3,Matrix4,SceneTransforms:{worldToWindowCoordinates:()=>({x:600,y:400})}};
   const scene={camera:{directionWC:Cartesian3.UNIT_Z,positionWC:eye},canvas:{clientWidth:1200,clientHeight:800,
     getBoundingClientRect:()=>({left:10,top:0,width:600,height:400})},
     useDepthPicking:true,pickPositionSupported:true,pickPosition:()=>undefined};
   const manager=weaponAssist(C,scene,state,tool);
   const tick=()=>{
     manager.begin(1/fps);
     scene.aimTarget(actor,{grid:{heart:{}},anchor:{lon:0,lat:0,z},scale:1,transform:()=>[0,22,1.65]});
     manager.update(frame);
   };
   for(let i=0;i<fps*.2;i++)tick();
   assert.ok(tool.assist.weight>.99);
   const assist=manager.release({x:614,y:400});
   const grip=[.27,.7,2.1],raw={point:[.72,24,1.65]},axis=bowAxis(grip,raw,1,assist);
   const arrow=shot(add(grip,axis,arrowRest),axis,1);
   for(let i=0;i<fps;i++)fly(arrow,1/fps,[0,0,0],p=>Math.hypot(...add(p,assist.point,-1))<.09);
   assert.ok(arrow.stuck);
   assert.deepEqual(tool.cursor,{x:317,y:200});assert.equal(state.bearing,0);
   assert.equal(manager.release({x:710,y:400}),undefined);
   tick();scene.pickPosition=()=>Cartesian3.add(eye,Cartesian3.UNIT_Z,new Cartesian3());
   assert.equal(manager.release({x:600,y:400}),undefined);
   tool.orbiting=true;tick();assert.equal(tool.assist,undefined);
 }
 }finally{globalThis.document=save}
});
test('The posed sword reaches the indicated body with both grips without extending the edge',()=>{
 const C={Matrix4:{fromArray:v=>v}},actor={getNode:()=>({})};
 for(const shield of [false,true])for(const heading of [0,1.2,-2]){
   const rig=decode(errantGlb(readFileSync('web/mage/maga.glb'))),step=pose(C,actor,rig);
   const body={...locomotion(),action:'Idle'};
   const point=[Math.sin(heading)*2.1,Math.cos(heading)*2.1,1.48];
   const tool={id:'sword',shield,x:.1,y:-.18,vx:0,vy:0,force:0,assist:{point,weight:1},swordTarget:[0,1.48/2.15,2.1/2.15]};
   const focus={lon:0,lat:0,range:8,tool};
   let joints;
   for(let i=0;i<28;i++)joints=step('Idle',0,1/60,focus,Math.PI/2-heading,0,()=>0,{u:0,v:0},null,body).joints;
   const blade=heldSword(joints,heading,0,tool);
   assert.ok(Math.abs(Math.hypot(...add(blade.tip,blade.hand,-1))-1.99)<.001);
   assert.ok(sweep(blade,blade,(p,r)=>Math.hypot(...add(p,point,-1))<.17+r),JSON.stringify({shield,point,blade}));
 }
});
