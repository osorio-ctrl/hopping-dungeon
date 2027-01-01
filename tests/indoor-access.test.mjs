import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {survey,building} from '../web/leviatham/v7/survey.js';
import {session} from '../web/leviatham/v7/runtime.js';
import {Trial} from '../web/leviatham/v7/sim.js';
import {cabinet,voxelRuns} from '../web/leviatham/v7/gabinete.js';
import {fitStairs,acrossLanding} from '../web/leviatham/v7/stairs.js';
import '../web/leviatham/v7/gabinete/interaction.js';
import '../web/leviatham/v7/gabinete/native.js';
import '../web/leviatham/v7/gabinete/light.js';
import {whistle} from '../web/mage/whistle.js';
import {locomotion} from '../web/mage/motion.js';

const read=n=>readFileSync('web/leviatham/v7/'+n,'utf8');
const data=await survey(read('atlas.html'),false);
const cab=cabinet(async n=>read('gabinete/datos/'+n));
test('No animal calls or remaining popover inside a building or in the whale',t=>{
 function element(){
   return {children:[],style:{},classList:{toggle(){}},append(n){this.children.push(n)},
     setAttribute(){},addEventListener(){},setPointerCapture(){},closest(){return this},click(){this.onclick()}};
 }
 const original=globalThis.document;
 globalThis.document={body:element(),head:element(),createElement:element};
 t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document});
 let calls=0;
 const state={body:{}},menu=whistle({}, {giantPrey:{request(){calls++}}},state,{id:'flute'},{call(){calls++}});
 const list=document.body.children[0];list.hidden=false;
 for(const deck of [{inside:true},{v7:{room:{},dorsal:true}},{crown:{room:{}}},{v7:{dorsal:false}}]){
  state.deck=deck;menu.tick(.1);menu.show(1,20);menu.call();menu.select(2);menu.call();
  assert.ok(list.hidden);assert.equal(calls,0);menu.select(0);
 }
 delete state.deck;menu.call();assert.equal(calls,1);
});
test('Real cabinet curtains stop rays even when the sash opens behind them',async()=>{
 const pins=[],raw=voxelRuns(await cab.model('V0030'),{interior:true,contents:true,pins});
 const w=pins.find(o=>o.type==='window'),cloth=pins.find(o=>o.type==='cloth'&&Math.hypot(w.x-o.x,w.z-o.z)<1);
 const runs=[];
 for(const o of [w,cloth]){
  const start=runs.length;
  for(let i=o.start;i<o.end;i++)runs.push(raw[i]);
  o.start=start;o.end=runs.length;
 }
 const kit=V7Kit.create(runs,[w,cloth]);
 const bake=()=>V7Light.bake(kit.lighting(),true,[-Math.sin(w.a),.15,Math.cos(w.a)]);
 const toggle=o=>{assert.ok(kit.use(o));for(let i=0;i<180;i++)kit.tick(1/60)};
 kit.tick(0);assert.ok(bake().windows.length>0);
 toggle(cloth);assert.ok(kit.relight());assert.equal(bake().windows.length,0);
 toggle(w);assert.equal(bake().windows.length,0);
 toggle(cloth);assert.ok(bake().windows.length>0);
});
test('Fixed tables and shelves cannot be pushed, loose chairs and plates retain impulse physics',()=>{
 const seen=new Set();
 for(const p of data.plots.slice(0,25)){
  const m=building(p);
  for(const f of m.floors){
   const s=Trial.scene(m,f),phy=Trial.physical(s);
   for(const b of s.things){
    if(b.stored||b.displayOnly||!['Plato','Silla','Mesa de comedor','Estantería'].includes(b.name))continue;
    assert.ok(b.walkThrough);seen.add(b.name);
    assert.equal(!!phy.push(b,1,0,2),['Silla','Plato'].includes(b.name),b.name);
   }
  }
 }
 assert.equal(seen.size,4);
});
test('Both ends of a spiral flight and its approach stay clear',()=>{
 for(const id of ['V0097','V1177','V0891']){
  const m=building(data.plots.find(p=>p.id===id));
  for(const f of m.floors)f.scene=Trial.scene(m,f);
  fitStairs(m);
  for(const f of m.floors){
   assert.ok(f.stair);
   for(const o of f.scene.things)if(!o.parent&&!o.stored&&o.h>.14)assert.ok(!acrossLanding(f.stair,o),id+' '+o.name);
   for(const p of f.stair.ports)for(const [x,y,z] of p.path)assert.ok(f.scene.valid(x,z));
  }
 }
});
test('Natural descent renders the underground registry before reaching a floor, without moving the swimmer',()=>{
 const sim=session(data);
 for(const [x,z] of [[7310,-780],[7200,-500],[7480,420],[7310,-339]]){
  const q={placed:true,x,y:780,z,lake:948,inside:true},state={deck:q,body:locomotion()};
  const view=sim.start(state,'column');
  assert.ok(view.near.length&&view.atlas.plots===data.plots);assert.equal(q.y,780);
  for(;q.y> -830;q.y-=2){
   const before=q.y;
   if(view.descend(true)){
    assert.equal(q.v7,view);assert.ok(q.v7.natural&&q.v7.near.length);
    assert.ok(Math.abs(q.y+state.body.lift-before)<.0001);break;
   }
   assert.equal(q.y,before);
  }
  if(x===7310)assert.ok(q.v7);
 }
});
