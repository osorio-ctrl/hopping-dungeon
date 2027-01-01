import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {survey} from '../web/leviatham/v7/survey.js';
import {session} from '../web/leviatham/v7/runtime.js';
import {rideAlong,stopId} from '../web/leviatham/v7/connections.js';
import {Trial} from '../web/leviatham/v7/sim.js';
import {cabinet,voxelRuns} from '../web/leviatham/v7/gabinete.js';
import '../web/leviatham/v7/gabinete/food.js';
import '../web/leviatham/v7/gabinete/kitchen.js';
import '../web/leviatham/v7/gabinete/interaction.js';
import '../web/leviatham/v7/gabinete/native.js';
const read=p=>readFileSync('web/leviatham/v7/'+p,'utf8');
const data=await survey(read('atlas.html')),map=data.transit;
function game(id){
 const q={placed:true,x:7336,y:948,z:-792,travel:0},state={deck:q,heading:0,bearing:0,range:16,tilt:39};
 session(data).start(state,id);
 const v=q.v7;
 function finish(){
  assert.ok(v.ride);
  let n=0;
  const body=state.body;
  while(v.ride&&n++<3000){
   v.step(1/10);
   assert.ok(Number.isFinite(q.x+q.y+q.z));
  }
  assert.equal(state.body,body);
  assert.ok(!v.ride);
  assert.ok(Number.isFinite(v.sample(q.x,q.z,q.y).height),v.place+' at '+[q.x,q.y,q.z])
 }
 return {q,v,state,finish}
}
test('Source graph, public lots and routes stay in one coordinate system',()=>{
 const visited=new Set(),todo=[map.stops[0].top];
 while(todo.length){
  const n=todo.pop();if(visited.has(n))continue;
  visited.add(n);for(const e of n.exits)todo.push(e.to)
 }
 assert.equal(visited.size,map.nodes.size);
 for(const e of map.edges)assert.ok(visited.has(e.a)&&visited.has(e.b),e.id);
 assert.equal(map.edges.filter(e=>e.type==='Calle').length,1053);
 for(const {top,platform,s} of map.stops){
  assert.ok(visited.has(top)&&visited.has(platform));
  assert.deepEqual(top.p,s.entry);assert.deepEqual(platform.p,s.platform);
  assert.ok(platform.exits.some(e=>e.edge.type==='Metro'))
 }
 for(const n of map.nodes.values())if(n.id?.match(/^(org|barrio|sitio|portal)-/))assert.ok(visited.has(n),n.id);
 assert.equal(map.stops.length,45);
 assert.equal(data.plots.length,2247);
 const lots=new Set(data.plots);
 for(const p of data.city.plots)if(!lots.has(p))
  assert.ok(data.plazas(...p.center,32).has(p),p.id);
 for(const e of map.edges)for(const reverse of [false,true]){
  const [x,y,z]=reverse?e.b.p:e.a.p,q={x,y,z};
  const t=rideAlong(q,{edge:e,to:reverse?e.a:e.b,reverse});
  let n=0;
  do{
   const last=[q.x,q.y,q.z],done=t.step(.15);
   assert.ok(Math.hypot(q.x-last[0],q.y-last[1],q.z-last[2])<=.15*t.speed*76+.001,e.id);
   if(done)break
  }while(n++<4000);
  assert.ok(Math.hypot(q.x-t.to.p[0],q.y-t.to.p[1],q.z-t.to.p[2])<1e-5,e.id);
 }
});
test('All platforms accept the player, lifts go both ways and all metro runs reach a real platform',()=>{
 const {v,q,finish}=game('EST-01');
 for(const {s} of map.stops){
  v.goto(stopId(s.id));
  assert.ok(Number.isFinite(v.sample(q.x,q.z,q.y).height),v.place);
  assert.ok(v.depart(v.options().find(e=>e.edge.type==='Ascensor')));
  finish();
  assert.ok(v.depart(v.options().find(e=>e.edge.id==='A-'+s.id)),s.name);
  finish();assert.equal(v.place,stopId(s.id))
 }
 let count=0;
 for(const r of data.routes.filter(r=>r.kind==='Metro')){
  v.goto(stopId(r.ref.from));
  assert.ok(v.depart(v.options().find(e=>e.edge.id===r.id)));
  finish();assert.equal(v.place,stopId(r.ref.to));count++
 }
 assert.equal(count,50);
});
test('Lift, cave entrance and transit keep the active player and permit return',()=>{
 const {v,q,finish}=game('V0891');
 assert.ok(v.lift(1));finish();assert.equal(v.level,1);
 assert.ok(v.lift(0));finish();assert.equal(v.level,0);
 v.goto('barrio-17');assert.ok(v.approach(17));finish();
 assert.ok(v.passage(0));finish();assert.ok(v.cave);
 assert.ok(v.passage(0,true));finish();assert.ok(!v.cave);
 assert.ok(v.plazas.some(p=>p.id==='C0001'));
 assert.ok(v.near.some(p=>p.id==='C0002'));
 assert.ok(v.options().some(e=>e.edge.id==='A-17'));
});
test('A moved body binds again after eviction and a broken cabinet releases stored items via cityDamage',async()=>{
 const {v}=game('V0030'),r=v.room,f=r.m.floors[0],s=f.scene;
 const model=await cabinet(async p=>read('gabinete/datos/'+p)).model(r.p.id);
 function reload(){
  const pins=[],buffer=voxelRuns(model,{pins,interior:true,contents:true});
  const k=V7Kit.create(buffer,pins,f.usage??={},s);k.tick(0);return k
 }
 const k=reload(),child=k.parts.find(o=>o.body?.stored),b=child.body;
 const parent=s.things.find(o=>o.id===b.parent);
 assert.ok(parent&&!parent.mobile);
 assert.ok(!k.use(child));
 assert.ok(f.phy.strike(parent,1.7));k.tick(.02);
 assert.ok(parent.dead&&!b.stored&&f.phy.moving.includes(b));
 assert.ok(f.phy.engine.version>0&&f.phy.engine.bits.length>0);
 for(let i=0;i<30;i++)f.phy.step(.016);
 assert.ok(reload().parts.some(o=>o.body===b));
});


test('Portal boarding resolves at actual floor level in every organ room and site',()=>{
 const {v}=game('sitio-1');
 for(const n of map.nodes.values())if(n.id?.match(/^(org|sitio|acceso)-/)&&n.id!=='sitio-0'){
  v.goto(n.id);assert.ok(v.options().some(e=>n.exits.includes(e)),n.id)
 }
});
test('Crossings, collectors and shafts have finite landings at both ends',()=>{
 const {v,q}=game('P-1');
 for(const route of data.routes){
  v.goto(route.id);
  assert.ok(Number.isFinite(v.sample(q.x,q.z,q.y).height),route.id);
  if(!['Puente','Cloaca'].includes(route.kind))continue;
  for(const end of [true,false]){
   v.goto(route.id);assert.ok(v.station(end));let steps=0;
   while(v.ride&&steps++<600){v.ride.speed=4;v.step(.12)}
   assert.ok(!v.ride&&Number.isFinite(v.sample(q.x,q.z,q.y).height),route.id);
   const [x,y,z]=route.axis.at(end?-1:0);
   assert.ok(Math.hypot(x-q.x,z-q.z)<.001&&Math.abs(y-q.y)<3.1,route.id);
  }
 }
});
test('The original cave generator and the district share a return path at all 24 entrances',()=>{
 const {v,q}=game('barrio-17');
 for(const [i,t] of data.city.towns.entries()){
  v.goto('barrio-'+t.district);
  for(const reverse of [false,true]){
   assert.ok(v.passage(i,reverse));let n=0;
   while(v.ride&&n++<600){v.ride.speed=4;v.step(.12)}
   assert.equal(!!v.cave,!reverse,t.name);
   assert.ok(!v.ride&&Number.isFinite(v.sample(q.x,q.z,q.y).height),t.name);
   if(v.cave)assert.ok(v.cave.path.length>1);
  }
 }
});

