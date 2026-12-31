import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from '../web/leviatham/geometry.js';
import {loadDorsal} from '../web/leviatham/wild.js';
import {streetMap} from '../web/leviatham/footing.js';
import {hullIndex} from '../web/leviatham/impact.js';
import {leviathamGrid} from '../web/combat/volume.js';
import {bindBody,damage} from '../web/combat/injury.js';
import {fly,shot,add,arrowRest,forward,heldBow,mountedRange} from '../web/mage/weapons.js';
import {bowPose,bowAxis} from '../web/mage/bow-aim.js';
import {followTarget} from '../web/mage/bow-tracking.js';
import {visit,flyBeside} from '../web/moth/expedition.js';
import {pose} from '../web/mage/procedural.js';
import {decode} from '../web/mage/skin.js';
import {errantGlb} from '../web/mage/errant.js';
import Matrix4 from '@cesium/engine/Source/Core/Matrix4.js';

const model=build(await loadDorsal(path=>new Response(readFileSync('web/'+path)).body));
const {chart}=streetMap(model),grid=leviathamGrid(model),hit=hullIndex(model,grid);
const edge=chart.side(7310,530,1);
function pass(hz,distance,mounted=true){
 const q={visit:'escort'},boss={},dt=1/hz;
 visit(q,chart,{});q.z=edge+distance;q.escort.heading=Math.PI/2;
 const frame=bindBody(boss,grid,{lon:0,lat:0,z:0},1,c=>[c.x,c.y,c.z]);
 const grip=[0,0,1.55],target={bearing:0,surface:true,air:mounted,point:[0,distance,1.55]};
 const dir=bowAxis(grip,target,1,{locked:true,point:target.point,weight:1});
 const a=shot(add(grip,dir,arrowRest),dir,1,mounted);
 let frames=0;
 while(!a.stuck&&!a.expired&&a.age<8){
   const {x,y,z}=q;
   flyBeside(q,chart,{x:.12,y:1,rise:true,dive:false,aim:true},dt);
   a.p=add(a.p,[x-q.x,q.z-z,y-q.y]);
   fly(a,dt,[0,0,0],p=>{
     const X=q.x+p[0],Z=q.z-p[1],Y=q.y-.765+p[2];
     const floor=chart.groundAt(X,Z);
     if(floor.terrain&&Y<=floor.height+.057&&Y>=floor.base-.057)return true;
     const cell=hit(X,Y,Z,.057);
     if(!cell)return false;
     damage(boss,{frame,cell},mounted?.54:.22);
     return true;
   });
   frames++;
   assert.ok(a.p.every(Number.isFinite));
   if(!mounted&&Math.hypot(...a.p)>370)break;
 }
 return {frames,cells:boss.wound?.holes.size||0,hp:boss.hp,expired:a.expired};
}
test('Moving mounted archer, moving whale chart, first solid voxel at every tick rate',()=>{
 for(const d of [107,320,600,1000,1200]){
   const old=pass(60,d,false),rows=[15,30,60,120].map(hz=>pass(hz,d));
   console.log(d,old.cells,rows.map(r=>r.frames),rows.map(r=>r.cells));
   if(d>=320)assert.equal(old.cells,0);
   for(const r of rows){
     assert.ok(r.cells>0&&r.hp<1&&r.hp>0);
     assert.equal(r.cells,rows[0].cells);
   }
 }
 const miss=pass(30,mountedRange+150);
 assert.ok(miss.expired&&!miss.cells);
});
test('Boost slides along a ledge instead of snapping through a wall',()=>{
 const wall={side:x=>x>7314?900:400};
 const q={visit:'escort'};visit(q,wall,{});q.escort.heading=Math.PI/2;
 for(let i=0;i<80;i++){
   const old={...q};flyBeside(q,wall,{boost:true,x:0,y:1,dive:false,rise:true},1/15);
   assert.ok(q.x<=7314&&q.z>=467);
   assert.ok(Math.hypot(q.x-old.x,q.y-old.y,q.z-old.z)<12);
 }
 assert.ok(q.y>530);
});
test('Locked camera takes the shortest arc at the seam without steering the mount',()=>{
 for(const hz of [15,30,60,120]){
   const tool={tracking:{yaw:3,pitch:0,facing:3}},state={deck:{travel:1}},dt=1/hz;
   for(let i=0;i<3*hz;i++){
     const before={...tool.tracking};
     followTarget(tool,state,{point:[-80,-320,25]},dt);
     assert.ok(Math.abs(tool.tracking.yaw-before.yaw)<=1.56*dt+1e-8);
     assert.ok(Math.abs(tool.tracking.pitch-before.pitch)<=.62*dt+1e-8);
     assert.equal(state.deck.travel,1);
   }
   assert.ok(Math.abs(tool.tracking.yaw-Math.PI-Math.atan(.25))<.02);
 }
});
test('Rider hand alignment while banking and hopping',()=>{
 const bytes=errantGlb(readFileSync('web/mage/maga.glb'));
 for(const rabbit of [false,true]){
   const step=pose({Matrix4},{getNode:()=>({})},decode(bytes));
   const tool={id:'bow',down:true,pull:1,aim:1},a={rabbit,speed:75};
   const state={tool,lon:0,lat:0,range:58,scout:{seated:true,giant:a}};
   for(let i=0;i<120;i++){
     a.turn=Math.sin(i*.1);a.leap=i/120;a.clock=i/60;
     const axis=forward(.5*a.turn,.4*Math.sin(i*.15));
     bowPose(tool,0,axis);
     const {joints}=step('Sit',0,1/60,state,Math.PI/2,0,()=>0,{},null,null);
     const {dir}=heldBow(joints,0,0);
     assert.ok(dir.reduce((s,x,k)=>s+x*axis[k],0)>.9999);
   }
 }
});

import {boardSummon,boardStep} from '../web/leviatham/boardBattle.js';
test('Air encounter warns before contact, allows a climb and never redirects a marked meteor',()=>{
 for(const hz of [15,30,60,120])for(const id of ['meteors','legion','dragons'])for(const dodge of [false,true]){
   const player={body:{},deck:{x:7310,y:530,z:edge+320,escort:{heading:Math.PI/2,speed:id==='meteors'?35:0}}};
   const env={onDeck:p=>p},arena={entities:[]},dt=1/hz;
   boardSummon({arena,id,random:()=>.31,seed:1,cast:{}},player,env);
   const b=arena.entities[0],mark=b.goal?.slice();
   let hits=0,notice=0;
   for(let i=0;i<12*hz;i++){
     b.age+=dt;player.deck.x+=dt*player.deck.escort.speed;
     if(dodge&&notice)player.deck.y+=dt*18;
     if(!boardStep(b,player,dt,env,(_,left)=>notice=Math.max(notice,left),()=>hits++))break;
     assert.deepEqual(b.goal,mark);
     assert.ok(b.at.every(Number.isFinite));
   }
   assert.ok(notice>1);
   assert.equal(hits,dodge?0:1);
 }
});
