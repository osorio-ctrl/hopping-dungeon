import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeRabbit,coats,rabbit} from '../web/moth/rabbit.js';
import {behavior,Runner} from '../web/moth/bounds.js';
import {wounds,mothOrgans} from '../web/moth/anatomy.js';
import {habits,idleUniforms,clean} from '../web/moth/habits.js';
import {Climber,pick,sample} from '../web/moth/grip.js';
import {boxes,buildMoth, dressLeg,varieties} from '../web/moth/model.js';
import {legs,norm,minus,terrain,castBoxes,legBounds} from '../web/moth/steps.js';
import {skeleton} from '../web/moth/rider.js';
const camera={eye:[0,0,1],right:[1,0,0],up:[0,1,0],focus:[0,19,0],radius:40,aspect:1};
function scene(k=0,t=0,mode=0,sim){
 const m=behavior(mode,t,sim);
 return {...makeRabbit(k,t,m),rabbit:true,legs:[],breath:0,clock:t,flight:0};
}

test('Rabbit proportions, six coats and stable grip topology through all poses',()=>{
 const ref=scene(),g=pick(ref,camera,0,0);
 assert.equal(rabbit.shoulderHeight,150);
 assert.equal(coats.length,6);assert.ok(g);
 for(const mode of [0,1,2,3,4,6,7])for(const t of [.22,.67,1.5,2.23,4.12,6.21]){
   const s=scene(mode%6,t,mode);
   assert.equal(s.model.length,ref.model.length);
   assert.ok(s.model.every(Number.isFinite));
   assert.ok(sample(g,s).p.every(Number.isFinite));
   assert.ok(sample(s.home,s).n.every(Number.isFinite));
 }
});
test('Jump contacts, alternating walk, scratch and jaw motion',()=>{
 const launch=behavior(1,.14*1.43),apex=behavior(1,.49*1.43),land=behavior(1,.79*1.43);
 assert.ok(launch.toe(1,true)[1]<launch.toe(1,false)[1]);
 assert.ok(apex.air>.99&&apex.toe(-1,true)[1]>22);
 assert.ok(land.toe(1,true)[1]>land.toe(1,false)[1]);
 const walk=behavior(2,.22);
 assert.ok(walk.toe(1,false)[1]!==walk.toe(-1,false)[1]);
 const scratch=behavior(3,2);
 assert.ok(scratch.toe(1,true)[1]>12&&scratch.toe(-1,true)[1]===2);
 assert.ok(behavior(4,2).head[1]<behavior(0,2).head[1]);
});
test('The hand stays attached at different points as the rider steers and jumps',()=>{
 const bytes=readFileSync(new URL('../web/mage/maga.glb',import.meta.url));
 const rig=skeleton(JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12))));
 const p=new Runner(),ref=scene();
 const anchors=[ref.home,pick(ref,camera,.18,.02),pick(ref,camera,-.12,.42)];
 assert.ok(anchors.every(Boolean));
 p.toggle();
 for(let i=0;i<42;i++){
   p.step(1/24,{pitch:.89,turn:.6});
   const s=scene(0,i/24,5,p);
   for(const g of anchors){
     const hit=sample(g,s);
     const r=rig.pose({...hit,k:0,side:1},p,1/24,i/24);
     assert.ok(norm(minus(hit.p,r.palm))<.00001);
   }
 }
 assert.ok(p.yaw>.4&&p.position[2]>2&&p.speed<=17.5/rabbit.metresPerUnit);
 assert.equal(p.position[1],0);
});
test('Grooming alternates the forelegs and sleep lowers both antennae',()=>{
 const rocks=terrain(false),body=[0,13,0];
 for(const t of [1.2,4.8]){
   const h=habits(6,t),f=legs()(.03,body,0,(...a)=>castBoxes(rocks,...a),t);
   clean(f,body,h);
   assert.equal(f.filter(l=>l.contact).length,5);
   assert.equal(f[t<3?5:2].contact,false);
   const g=boxes();
   for(const x of f){
     assert.ok(Math.abs(norm(minus(x.knee,x.hip))-11.5)<1e-5);
     dressLeg(g,x.hip,x.knee,x.foot,x.n,varieties[0].palette);
   }
   assert.ok(legBounds(g.data,0).every(Number.isFinite));
 }
 const [nod,a,b]=idleUniforms(habits(7,3));
 assert.ok(nod<0&&a>.8&&a===b);
});
test('Damage follows the voxel, supports both interiors and heals',()=>{
 const body=scene(),cuts=wounds();
 cuts.update(body,camera,false);
 assert.ok(cuts.strike(0,0));
 const before=cuts.update(body,camera,false),after=cuts.update(scene(0,.69,1),camera,true);
 assert.equal(before.impacts,1);assert.ok(after.holes[1]>before.holes[1]+15);
 cuts.reset();assert.equal(cuts.count,0);
 const g=boxes();
 mothOrgans(g,{breath:0,pitch:0,clock:1,habit:[0,0,0]});
 const b=makeRabbit(0,0,behavior(0,0),true);
 assert.ok(g.data.length>1600&&g.data.every(Number.isFinite));
 assert.ok(b.model.length>body.model.length&&b.model.every(Number.isFinite));
 const moth={model:buildMoth(),legs:[],breath:0,pitch:0,flight:0,clock:1,perched:1,guard:[24,6,29]};
 const cam={...camera,focus:[0,4,0]};
 cuts.update(moth,cam,false);
 assert.ok(cuts.strike(0,0));assert.equal(cuts.update(moth,cam,false).impacts,1);
});
