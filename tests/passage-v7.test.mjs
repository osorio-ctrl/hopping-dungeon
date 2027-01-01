import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import test from 'node:test';
import assert from 'node:assert/strict';
import {survey,building} from '../web/leviatham/v7/survey.js';
import {session} from '../web/leviatham/v7/runtime.js';
import {Trial} from '../web/leviatham/v7/sim.js';
import {cabinet,voxelRuns} from '../web/leviatham/v7/gabinete.js';
import {carveRuns} from '../web/leviatham/v7/breach.js';
import {strideOnDeck} from '../web/leviatham/footing.js';
import {crownPlan} from '../web/leviatham/v7/crownPlan.js';
import '../web/leviatham/v7/gabinete/food.js';
import '../web/leviatham/v7/gabinete/kitchen.js';
import '../web/leviatham/v7/gabinete/interaction.js';
import '../web/leviatham/v7/gabinete/native.js';
import '../web/leviatham/v7/gabinete/tracks.js';
import '../web/leviatham/v7/gabinete/replays.js';
const read=n=>readFileSync('web/leviatham/v7/'+n,'utf8');
const data=await survey(read('atlas.html')),base=cabinet(async n=>read('gabinete/datos/'+n)),deck=cabinet(async n=>read('gabinete/crown/'+n),base);
function start(id){
 const q={placed:true,x:7336,y:948,z:-792,travel:0},s={deck:q,heading:0,range:16,tilt:39};
 session(data).start(s,id);
 return {v:q.v7,q,s};
}
async function kit(rec,interior=true){
 const pins=[],model=await (rec.p.station!=null?deck:base).model(rec.p.id);
 const runs=voxelRuns(model,{interior,pins}),f=rec.m.floors[0],scene=interior?f.scene:{doors:f.scene.doors,solids:[],things:[]};
 const k=V7Kit.create(runs,pins,f.usage??={},scene);k.tick(0);return k;
}
test('Four organ fields, city entrances, vaults and districts resolve in the live sampler',()=>{
 const {v,q}=start('barrio-5');
 assert.ok(!v.room&&v.near.length>50&&Number.isFinite(v.sample(q.x,q.z).height));
 for(const [j,o] of data.atlas.org.entries())for(const i in o.rooms){
  v.goto('org-'+j+'-'+i);assert.ok(Number.isFinite(v.sample(q.x,q.z).height),v.place);
 }
 for(let i=0;i<data.city.districts.length+data.extra.towns.length;i++){
  v.goto('barrio-'+i);assert.ok(!v.room&&v.near.length&&Number.isFinite(v.sample(q.x,q.z).height),v.place);
 }
});
test('All replay tracks are aligned with the recipe, projectile, status and actual damage',()=>{
 const d=JSON.parse(gunzipSync(Buffer.from(V7Tracks,'base64')));
 assert.equal(d.captures.length,585);
 for(const [i,r] of V7Food.recipes.entries()){
  const a=d.captures[i],id=r[4];
  assert.equal(d.names[i],r[1]);assert.equal(a.length,55);assert.ok(a.flat().every(Number.isFinite));
  if(id>=11){assert.ok(a.some(f=>f[5]>=0));assert.ok(a.some(f=>f[7]===id||f[10]))}
  if(id>=15)assert.ok(a.some(f=>f[8]>0));
  if(id===13)assert.ok(a.some(f=>f[9]>0));
 }
});
test('Kitchen landings use the real cabinet, reachable bench, faucet, knife and oven',async()=>{
 const {v,q}=start('barrio-5');
 for(const [id] of V7Replay.places){
  v.goto('cocina-'+id);
  const r=v.room,k=await kit(r),b=k.kitchen.board;
  assert.ok(Math.hypot(q.x-r.m.originXYZ[0]-b.x,q.z-r.m.originXYZ[2]-b.z)<7);
  assert.ok(Number.isFinite(v.sample(q.x,q.z).height));
  assert.ok(k.kitchen.action('start'));
  for(let i=0;i<100;i++)k.tick(.02);
  assert.equal(k.kitchen.state.phase,'tabla');
  while(k.kitchen.state.phase==='tabla')assert.ok(k.kitchen.action('cut'));
  assert.ok(k.kitchen.action('heat'));
  for(let i=0;i<Math.round(k.kitchen.target()*30);i++)k.tick(1/30);
  assert.ok(k.kitchen.action('plate').quality>.98);
 }
});
test('Closed door, open, walk through, change camera without changing floor, then cross a partition',async()=>{
 const {v,q,s}=start('V0030'),r=v.room,m=r.m,f=m.floors[0],ex=await kit(r,false);
 v.leave();v.kits=[{rec:r,kit:ex,level:null}];v.step(.02);
 const door=f.scene.doors.find(d=>d.kind==='entrada');
 const X=m.originXYZ[0]+door.center[0],Z=m.originXYZ[2]+door.center[1];
 assert.equal(v.sample(X,Z).height,Infinity);
 assert.ok(v.actions.some(a=>a.o.type==='door'));assert.ok(v.operate());
 for(let i=0;i<90;i++)v.step(1/60);
 assert.ok(Number.isFinite(v.sample(X,Z).height));
 const input={strength:1,direction:Math.atan2(X-q.x,q.z-Z),remaining:200};
 for(let i=0;i<70;i++){strideOnDeck(v,q,s.body,input,1/60);v.step(1/60,input)}
 assert.equal(v.room?.p.id,'V0030');assert.equal(v.level,0);assert.equal(q.y,r.p.floor);
 const k=await kit(r);
 assert.ok(k.choices.find(o=>o.type==='door').state.on);
 v.kits=[{rec:r,kit:k,level:0}];
 const slide=f.scene.doors.find(d=>d.kind==='corredera'),[a,b]=slide.axis;
 const sx=m.originXYZ[0]+slide.center[0],sz=m.originXYZ[2]+slide.center[1];
 q.x=sx-1.8*b;q.z=sz+1.8*a;
 assert.equal(v.sample(sx,sz).height,Infinity);
 const walk={strength:1,direction:Math.atan2(b,a),remaining:200};
 for(let i=0;i<100;i++){v.input=walk;v.step(1/60,walk);strideOnDeck(v,q,s.body,walk,1/60)}
 assert.ok((q.x-sx)*b-(q.z-sz)*a>.35);assert.equal(q.y,r.p.floor);
});
test('Local wall strike keeps upper material and removes the same region on both views',async()=>{
 const {v}=start('V0030'),r=v.room,f=r.m.floors[0],block=f.scene.supports.find(b=>b.w>5);
 const [x,h,z]=r.m.originXYZ;
 assert.ok(v.hit(x+block.x,h+1,z+block.z,1.1));
 assert.ok(block.dead&&r.damage&&!r.fall);
 assert.ok(f.scene.blocks.some(b=>!b.dead&&b.y>=2&&Trial.hit(b,block.x,block.z,.05)));
 for(const interior of [false,true]){
  const k=await kit(r,interior),cut=carveRuns(k.live,r.m,interior?0:null);
  assert.ok(cut.length>1000&&cut.every(Number.isFinite));assert.notDeepEqual(cut,k.live);
  assert.ok(k.use(k.choices.find(o=>o.type==='door')));
 }
});


import {prepareTrial,capture} from '../web/leviatham/v7/trialMeal.js';
test('Serving an actual dish reuses the game simulator and isolates the bag, preparation and random stream',()=>{
 const grid=prepareTrial(readFileSync('web/mage/maga.glb'));
 const archive=JSON.parse(gunzipSync(Buffer.from(V7Tracks,'base64')));
 const random=Math.random;
 let varied=0;
 for(const [i,r] of V7Food.recipes.entries()){
  const standard=V7Kitchen.result(r,'',1);
  assert.deepEqual(capture(grid,standard),archive.captures[i],r[1]);
  const custom=V7Kitchen.result(r,'f',.48),saved=structuredClone(custom);
  const trial=capture(grid,custom);
  assert.equal(Math.random,random);
  assert.deepEqual(custom,saved);
  assert.ok(trial.flat().every(Number.isFinite));
  if(r[4]===5&&trial.some((f,t)=>f[2]!==archive.captures[i][t][2]))varied++;
 }
 assert.ok(varied>0);
});
test('All 585 recipes can start in each kitchen, with a complete serving and wash cycle per technique',async()=>{
 const {v}=start('barrio-5');
 for(const [id] of V7Replay.places){
  v.goto('cocina-'+id);
  const k=await kit(v.room),K=k.kitchen,methods=new Set();
  for(const [i,r] of V7Food.recipes.entries()){
   assert.ok(K.action('select',i));
   assert.ok(K.action('start'),id+' '+r[1]);
   if(methods.has(r[2])){
    assert.ok(K.action('clear'));
   }else{
    methods.add(r[2]);
    for(let j=0;j<95;j++)k.tick(.02);
    while(K.state.phase==='tabla')assert.ok(K.action('cut'));
    assert.ok(K.action('heat'));
    for(let j=0;j<Math.round(K.target()*30);j++)k.tick(1/30);
    assert.ok(K.action('plate').quality>.98);
   }
   for(let j=0;j<3&&K.state.dirty;j++){
    K.action('clean');
    if(k.physics.liquid===0)k.tick(.08);
    for(let t=0;t<13;t++)K.tick(.1);
   }
   assert.equal(K.state.phase,'libre',id+' '+r[1]);
  }
  assert.equal(methods.size,5);
 }
});

