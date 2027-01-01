import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {loadDorsal} from '../web/leviatham/wild.js';
import {build} from '../web/leviatham/geometry.js';
import {streetMap,streetFrame,strideOnDeck,deckImmersion} from '../web/leviatham/footing.js';
import {crown} from '../web/leviatham/v7/crown.js';
import {session} from '../web/leviatham/v7/runtime.js';
import {survey} from '../web/leviatham/v7/survey.js';
import {migration} from '../web/leviatham/migration.js';
import {migratingSpine} from '../web/leviatham/motion.js';
import {toWhaleFrame} from '../web/leviatham/gaze.js';
import {localPoint,contact} from '../web/leviatham/traversal.js';
import {locomotion} from '../web/mage/motion.js';
import {size} from '../web/moth/range.js';
import {approach,globePoint,walkPin,pilotPin,course} from '../web/passage.js';
const C=createRequire(import.meta.url)('cesium'),V=C.Cartesian3,M=C.Matrix4;
const map=streetMap(build(await loadDorsal(path=>new Response(readFileSync('web/'+path)).body)),crown);
const {chart}=map,solve=migratingSpine();
function fly(hz,utc){
 const a={giant:{age:2400,genes:1},lon:6.911,lat:45.926,altitude:2500,heading:0};
 const state={scout:a,routePin:{kind:"whale"},body:locomotion()},boss={prepare:async()=>{},streets:map};
 for(let i=1;i<=30*hz;i++){
   boss.pose=migration(utc+i*1000/hz);
   const input={boost:true,x:0,y:0};
   pilotPin(state,input,boss);
   assert.ok(input.guided);
   const prev={lon:a.lon,lat:a.lat};
   approach(state,boss,1/hz,(p,v)=>globePoint(C,p,v),()=>0);
   assert.ok(course(prev,a).d<1600000/hz);
   assert.ok(Number.isFinite(state.walkZ+a.heading));
 }
 const p=boss.pose;
 const inv=M.inverseTransformation(C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(p.lon,p.lat,p.z)),new M());
 const target=M.multiplyByPoint(inv,V.fromDegrees(a.lon,a.lat,a.altitude),new V());
 const observer=toWhaleFrame(target,new C.Cartesian4(Math.sin(p.heading),Math.cos(p.heading),Math.sin(p.pitch),Math.cos(p.pitch)));
 const local=localPoint(solve(p.beat,p.pitch,p),observer,streetFrame);
 local.y-=13*size(a.giant);
 assert.ok(Math.abs(a.approach.time-30)<1e-8);
 const hit=contact(chart,local);assert.ok(hit&&!hit.flank,JSON.stringify(local));
 return hit;
}
test('guided boost tracks moving spine on WGS84 at 30, 60 and 120 Hz',()=>{
 for(const hz of [30,60,120])fly(hz,1798782403427+hz*600000);
});
test('landing, both directions across the shore and the atlas handoff retain world position',async()=>{
 const q={...fly(30,1798782403427),placed:true,travel:0};
 const s={deck:q,heading:0,bearing:0,body:locomotion(),range:14,tilt:37};
 const dt=1/60,sim=session(await survey(readFileSync('web/leviatham/v7/atlas.html','utf8')));
 function step(input){
   strideOnDeck(q.v7||map,q,s.body,{factor:1.48,run:true,mobility:1,canGrip:true,...input},dt);
   chart.town.tick(s,dt);
   if(q.v7)q.v7.step(dt,input);
   deckImmersion(q,s.body,0,7000,dt);
 }
 for(const z of [-786,-928,-780]){
   for(let j=0;j<2500&&Math.abs(q.z-z)>.32;j++){
     step({strength:1,direction:z>q.z?Math.PI:0});
   }
   assert.ok(Math.abs(q.z-z)<.4,JSON.stringify([q.x,q.y,q.z,z]));
   assert.equal(s.body.swimming,z!==-928);
 }
 for(let j=0;j<6000&&!q.v7;j++){
   step({strength:0,direction:0,dive:true});
   if(q.inside&&q.y< -270){
     const pos=q.y+s.body.lift;
     sim.start(s,'dive');
     assert.ok(Math.abs(q.y+s.body.lift-pos)<.001);
   }
 }
 assert.ok(q.v7?.natural);
 for(let j=0;j<300;j++)step({strength:0,direction:0});
 assert.ok(!s.body.lift&&Number.isFinite(q.y));
});
test('pin follows bearing across the date line, manual input cancels',()=>{
 const routePin={lon:-179.99,lat:0},p={lon:179.99,lat:0,heading:0},s={...p,routePin};
 assert.ok(Math.abs(walkPin(s,{},false).yaw-Math.PI/2)<1e-6);
 for(const giant of [null,{rabbit:true},{rabbit:false}]){
   const input={x:0,y:0};s.scout={...p,giant};
   pilotPin(s,input,{});assert.ok(input.x>0);
 }
 pilotPin(s,{x:1,y:0},{});assert.ok(!s.routePin);
});

import {pickups,stock,trade} from '../web/items/world.js';
import {receive} from '../web/items/yields.js';
import {cabinet,voxelRuns} from '../web/leviatham/v7/gabinete.js';
import '../web/leviatham/v7/gabinete/food.js';
import '../web/leviatham/v7/gabinete/kitchen.js';
import '../web/leviatham/v7/gabinete/interaction.js';
import '../web/leviatham/v7/gabinete/native.js';

test('physical hit, fragment simulation, local coin pickup, provisions and one paid preparation',async t=>{
 const storage=new Map();
 globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 const pool=pickups(()=>.35);receive(pool.add);
 t.after(()=>{receive(null);delete globalThis.localStorage});
 const read=n=>readFileSync('web/leviatham/v7/'+n,'utf8');
 const sim=session(await survey(read('atlas.html')));
 const q={placed:true,x:7336,y:948,z:-792,travel:0};
 const s={deck:q,heading:0,bearing:0,body:locomotion(),range:14,tilt:37};
 sim.start(s,'V0030');
 const v=q.v7,rec=v.room,f=rec.m.floors[0],scene=f.scene;
 const model=await cabinet(async p=>read('gabinete/datos/'+p)).model(rec.p.id);
 function render(interior){
   const pins=[],data=voxelRuns(model,{pins,interior,contents:true});
   const kit=V7Kit.create(data,pins,f.usage??={},interior?scene:{doors:scene.doors,blocks:scene.blocks,solids:scene.solids,things:[],exterior:true});
   kit.tick(0);return kit;
 }
 const kit=render(true),outside=render(false),door=kit.parts.find(o=>o.bar?.leaf&&outside.parts.some(a=>a.bar===o.bar));
 assert.ok(door);
 const b=door.bar,[u,h,w]=rec.m.originXYZ;
 const args=[u+b.x,h+b.y+1.7,w+b.z,.8];
 assert.ok(v.hit(...args,true));assert.equal(pool.items.length,0);
 assert.ok(v.hit(...args));assert.ok(b.dead);
 assert.ok(f.phy.engine.bits.length&&f.phy.engine.version);
 for(const k of [kit,outside,render(false)]){
   k.tick(.02);const piece=k.parts.find(o=>o.bar===b);
   assert.ok(piece);assert.equal(k.live[piece.start+3],0);
 }
 assert.ok(pool.items.some(o=>o.id==='coin'&&o.deck));
 assert.equal(trade(),false);
 for(let i=0;i<180;i++)pool.tick(1/60,{x:args[0],y:-args[2],z:h},()=>h);
 const before=stock().coin;assert.ok(before>=1);
 assert.ok(trade());assert.equal(stock().provisions,1);
 assert.equal(stock().coin||0,before-1);
 kit.market={stock,pay:()=>trade(true)};
 const K=kit.kitchen;
 assert.ok(K.action('start'));assert.equal(stock().provisions||0,0);
 assert.equal(K.action('start'),false);assert.equal(stock().coin||0,before-1);
});
