import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {build} from '../web/leviatham/geometry.js';
import {loadDorsal} from '../web/leviatham/wild.js';
import {streetMap} from '../web/leviatham/footing.js';
import {crown} from '../web/leviatham/v7/crown.js';
import {crownPlan} from '../web/leviatham/v7/crownPlan.js';
import {cabinet,voxelRuns,compatible} from '../web/leviatham/v7/gabinete.js';
import {building} from '../web/leviatham/v7/survey.js';
import {Trial} from '../web/leviatham/v7/sim.js';
const readKit=dir=>async n=>read('web/leviatham/v7/gabinete/'+dir+'/'+n,'utf8');
test('Crown uses original V7 assets with distinct parcels, shops and valid rooms',async()=>{
 const base=cabinet(readKit('datos')),kit=cabinet(readKit('crown'),base);
 const sold=new Set([...(await base.ready()).values()].map(e=>e.p[4]).filter(Boolean));
 const {plots,towns}=crownPlan(),footprints=new Set();
 assert.equal((await kit.ready()).size,plots.length);
 assert.equal(towns.length,24);
 let levels=0,shops=0;
 for(const p of plots){
  const m=building(p),a=await kit.model(p.id);
  assert.ok(compatible(m,a),p.id);
  const key=JSON.stringify(m.footprint.map(pt=>pt.map(x=>x.toFixed(3))));
  assert.ok(!footprints.has(key),p.id);footprints.add(key);
  if(p.product){assert.equal(a.p[4],p.product[1]);assert.ok(!sold.has(a.p[4]),a.p[4]);sold.add(a.p[4]);shops++}
  assert.ok(voxelRuns(a).every(Number.isFinite),p.id);
  assert.ok(m.floors[0].openings.some(o=>o.kind==='entrada'),p.id);
  for(const [level,f] of m.floors.entries()){
   const scene=Trial.scene(m,f),spawn=scene.spawn(f.rooms[0]);
   assert.ok(spawn&&scene.valid(...spawn),p.id+' '+level);
   assert.ok(voxelRuns(a,{interior:true,level}).every(Number.isFinite),p.id);
   levels++;
  }
 }
 console.log({levels,shops,buildings:plots.length});
});
test('Real dorsal terrain, entry, exit, destruction, climb and dismount',async()=>{
 const model=build(await loadDorsal(path=>new Response(read('web/'+path)).body));
 const {chart}=streetMap(model,crown),city=chart.town;
 assert.equal(city.layers.length,0);
 const q={placed:false},state={deck:q,heading:0,body:{}};
 city.tick(state,.016);assert.equal(q.crown,undefined);
 q.placed=true;q.wall={};city.tick(state,.016);assert.equal(q.crown,undefined);
 q.wall=null;q.flank=1;city.tick(state,.016);assert.equal(q.crown,undefined);
 q.flank=0;Object.assign(q,city.spawn);
 for(const t of city.towns){
  city.travel(state,'D'+t.i);
  assert.ok(!q.v7,t.name);
  for(const p of t.plots){
   for(const [x,z] of [p.center,...p.foot]){
    let g=chart.groundAt(x,z);
    assert.ok(g.terrain&&!g.opening&&g.level===undefined&&Math.abs(g.height-p.floor)<.27,p.id+' '+g.height+' '+p.floor)
   }
   city.travel(state,p.id);
   assert.equal(q.v7?.room?.m.plotId,p.id);
   q.v7.leave();city.tick(state,.016);
   assert.ok(!q.v7,p.id+' exit');
   assert.ok(Number.isFinite(city.sample(q.x,q.z,q.y,chart.groundAt(q.x,q.z)).height),p.id)
  }
 }
 city.travel(state,'S0035');q.v7.fall();city.tick(state,1.8);
 assert.ok(!q.v7);assert.ok(q.crown.loaded.get('S0035').fall);
 city.travel(state,'S0035');assert.ok(!q.v7);
});
