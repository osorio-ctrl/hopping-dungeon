import test from 'node:test';
import assert from 'node:assert/strict';
import '../web/leviatham/v7/gabinete/food.js';
import '../web/leviatham/v7/gabinete/kitchen.js';
import '../web/leviatham/v7/gabinete/interaction.js';
import '../web/leviatham/v7/gabinete/native.js';
import {locomotion} from '../web/mage/motion.js';
import {meals} from '../web/leviatham/v7/meals.js';
const {recipes,pantry}=V7Food;
test('A picked tomato grants an effect once and stays consumed when rebuilding the room',()=>{
 const state={body:locomotion()};
 const step=meals(state,{actors:[]},{},()=>0);
 const store={},data=new Float32Array(16).fill(1);
 function create(){
  const parts=[];
  V7Kit.pin(parts,0,16,'obj:Tomate',0,1,0,.3,.3,.3,0,0);
  return V7Kit.create(data,parts,store);
 }
 const kit=create(),tomato=kit.choices[0];
 assert.ok(kit.use(tomato));
 assert.equal(kit.snack()[0],'Comer');
 assert.ok(kit.consume(state));kit.tick(.01);
 assert.ok(!kit.consume(state)&&!kit.grip);
 assert.equal(kit.live[3],0);
 assert.equal(create().choices.length,0);
 assert.equal(state.mealEffects[0][0],0);step(13);
 assert.equal(state.mealEffects.length,0);
});
function setup(){
 const parts=['Tabla de corte','Grifo alto','Horno de pan','Placa de cocción','Cuchillo de chef'].map(k=>({k:'obj:'+k,state:{on:false},x:0,y:0,z:0,h:1,d:1}));
 const kit={parts,store:{},physics:{liquid:10},use(o){if(o===parts[4])this.grip=o;o.state.on=!o.state.on},releaseGrip(){this.grip=null}};
 return {kit,k:V7Kitchen.make(kit)};
}
function prepare(k,id,extra=''){
 assert.ok(k.action('select',id));
 assert.ok(k.action('start',extra));
 k.tick(1.4);
 for(let i=0;i<20&&k.state.phase==='tabla';i++)assert.ok(k.action('cut'));
 assert.equal(k.state.phase,'listo');
 assert.ok(k.action('heat'));
}
test('All country menus can be cooked, served and washed. Finite voxel runs and unique profiles',()=>{
 const {kit,k}=setup(),countries=new Map(),effects=new Set(),buffer=new Float32Array(3800*16);
 assert.equal(Object.keys(pantry).length,36);
 assert.equal(recipes.length,585);
 for(const [i,r] of recipes.entries()){
  const [country,name]=r;
  countries.set(country,1+(countries.get(country)||0));
  prepare(k,i,Object.keys(pantry)[i%36]);
  assert.ok(!kit.grip);
  k.tick(k.target());
  const size=k.paint(buffer,0);
  assert.ok(size>16&&size<buffer.length&&buffer.subarray(0,size).every(Number.isFinite),name);
  const plate=k.action('plate');
  assert.equal(plate.quality,1);
  assert.ok(plate.effects.every(([id,p,t],j)=>id<(j?10:17)&&p>0&&t>0));
  effects.add(JSON.stringify(V7Kitchen.result(r,'',1).effects));
  assert.equal(k.action('start'),false);
  for(let n=0;n<2;n++){k.action('clean');k.tick(1.05)}
  assert.equal(k.state.phase,'libre');
 }
 assert.equal(effects.size,585);
 assert.equal(countries.size,195);
 assert.ok([...countries.values()].every(v=>v===3));
});
test('No dry washing, no cold oven progress, underdone and burnt food cannot be served',()=>{
 const {kit,k}=setup();
 kit.physics.liquid=0;
 k.action('start');k.tick(4);
 assert.equal(k.state.phase,'lavar');
 kit.physics.liquid=4;k.tick(2);
 while(k.state.phase==='tabla')assert.ok(k.action('cut'));
 k.action('heat');kit.use(k.oven);k.tick(8);
 assert.equal(k.state.elapsed,0);
 assert.equal(k.action('plate'),false);
 kit.use(k.oven);k.tick(2*k.target());
 assert.equal(k.state.phase,'quemado');
 assert.equal(k.oven.state.on,false);
 assert.equal(k.action('plate'),false);
 k.action('clear');k.action('clean');k.tick(4);
 assert.equal(k.state.phase,'fregar');
});
test('Temporary powers expire, refresh without stacking, and teleport respects steep terrain',()=>{
 const s={body:locomotion(),lon:0,lat:0,bearing:0,walkZ:0};
 const step=meals(s,{actors:[]},{},(x,y)=>y>.00003?20:0);
 for(let i=0;i<2;i++)s.serveMeal({effects:[[5,1,2],[6,.5,2],[1,.4,2]]});
 step(.1);
 assert.equal(s.mealEffects.length,3);
 assert.ok(s.swordScale>1&&s.bowScale>1&&s.body.nutrition.swim>0);
 step(3);
 assert.equal(s.swordScale,1);assert.equal(s.bowScale,1);assert.equal(s.body.nutrition,null);
 assert.ok(s.serveMeal({effects:[[10,1,5]]}));assert.ok(s.lat>0&&s.lat<=.00003);
 assert.equal(s.serveMeal({effects:[[12,1,30]]}),false);
});
test('A thrown status travels to the facing predator and expires without persistence',()=>{
 const s={body:locomotion(),lon:0,lat:0,bearing:0,walkZ:0};
 const a={kind:'orca',lon:0,lat:.0001,z:0};
 const step=meals(s,{actors:[a]},{},()=>0);
 assert.equal(s.serveMeal({effects:[[12,1,30]]}),true);
 step(.1);assert.ok(s.foodShot.pos);assert.ok(!a.mealStatus);
 step(.5);assert.equal(a.mealStatus.id,12);
 assert.equal(JSON.parse(JSON.stringify(a)).mealStatus,undefined);
 step(4);assert.equal(a.mealStatus,undefined);
});
test('Confusion damages a nearby rival, fire and thunder also reach the native field',()=>{
 for(const id of [11,13,14,15,16]){
  const s={body:locomotion(),lon:0,lat:0,bearing:0,walkZ:0};
  const a={kind:'orca',lon:0,lat:.0001,z:0,heading:0},b={...a,lat:.00011};
  const spells=[];
  const step=meals(s,{actors:[a,b]},{impact(q,p){spells.push(p.op)}},()=>0);
  assert.ok(s.serveMeal({effects:[[id,1,70]]}));
  for(let j=0;j<40;j++)step(.02);
  if(id===13)assert.ok(b.wound.holes.size);
  if(id<15)assert.equal(a.mealStatus.id,id);
  else{
   assert.deepEqual(spells,[id===15?'thunder':'fire']);
   assert.ok(a.wound.holes.size);
  }
  step(15);assert.equal(a.mealStatus,undefined);
 }
});
