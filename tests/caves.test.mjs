import test from 'node:test';
import assert from 'node:assert/strict';
import {network,stops,nearby,fracture} from '../web/caves/network.js';
import {shell} from '../web/caves/mesh.js';
import {destination} from '../web/caves/world.js';
import {weatherParticles} from '../web/water/weatherParticles.js';
import {landscape} from '../web/magic/field.js';

const system=kind=>network({...stops[kind],kind},(x,y)=>(kind==='marina'?-18:270)+.01*y);
for(const kind of Object.keys(stops))test(kind+' has a connected, traversable spine under the original relief',()=>{
  const n=system(kind),m=shell(n),cells=[...n.cells.values()];
  assert.equal(nearby(destination(kind),n.marine).kind,kind);
  assert.ok(m.vertices.every(Number.isFinite)&&m.indices.every(i=>i<m.vertices.length/6));
  assert.ok(m.drips>0);
  assert.ok(cells.some(c=>c.light<.12));
  assert.equal(n.sample(1024*n.step,0),undefined);
  const entry=n.sample(0,.1),seen=new Set([entry]);
  for(const c of seen){
    assert.ok(c.ceiling-c.floor>=3.5);
    assert.ok(c.open||c.ceiling<=c.ground-1);
    assert.equal(c.spire,0);
    for(const d of [1,-1,1024,-1024]){
      const a=n.neighbour(c,d);
      if(a?.core&&Math.abs(c.floor-a.floor)<=.751)seen.add(a);
    }
  }
  assert.ok([...seen].some(c=>c.j===n.rows-1),kind);
  if(n.marine)assert.equal(m.pools,0);
  if(kind==='gigante'){
    assert.equal(cells.filter(c=>c.j===0).length*n.step,300);
    assert.ok(n.rows*n.step>1000);
  }
  if(kind==='barranco')assert.ok(new Set(n.centres.slice(0,n.run)).size>4);
});
test('same coordinates give the same network, not the same network everywhere',()=>{
  const a=system('gruta'),b=system('gruta');
  assert.deepEqual(a.cells,b.cells);
  assert.notDeepEqual(a.centres,network({kind:'gruta',lon:14,lat:21},()=>42).centres);
  assert.equal(network({kind:'marina',lon:15,lat:20},()=>70),undefined);
});
test('strong shocks change fragile floors once, remove spires and spare the escape route',()=>{
  const n=system('karst');
  shell(n);
  const c=[...n.cells.values()].find(c=>c.risk>.65&&c.spire>0);
  const z=c.floor,h=c.ceiling;
  assert.equal(fracture(c,3),false);
  assert.equal(fracture(n.sample(0,0),100),false);
  assert.equal(fracture(c,13),true);
  assert.equal(fracture(c,13),false);
  assert.ok(c.floor>z&&c.ceiling>=h);
  assert.equal(shell(n).breakdown,1);
  assert.equal(c.radius,0);
});
test('water displaced by diving returns to the ocean without a spell or wizard simulator',()=>{
  const field=landscape(),q=stops.marina;
  const sim=weatherParticles(field,()=>0,()=>false,()=>0,undefined,()=>.4);
  sim.tick(.01,q);
  sim.displace(q,.075,6);
  assert.ok(sim.particles.length>0);
  for(let i=0;i<200;i++)sim.tick(.02,q);
  assert.equal(sim.particles.length,0);
  assert.ok(Math.abs(sim.water.budget.ocean)<1e-6);
});
