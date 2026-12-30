import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {balls,recipe} from './fixtures/elemental/book.js';
import {landscape,point,offset} from '../web/magic/field.js';
import {elements,waterSource} from './fixtures/elemental/elements.js';
import {liquid,velocity,airVolume} from '../web/magic/flow.js';
import {ignite,burn} from '../web/magic/combustion.js';
import {levels,bedFiles} from '../web/rocks/relief.js';
import {decodeScree,stoneTop} from '../web/rocks/scree.js';

const focus={lon:6.911,lat:45.926,air:{u:0,v:0,w:0,rh:55}};
const land=()=>600, dry=()=>false;
function setup(heights=land,lake=dry,fields){
  let saved,seed=1;
  const storage={setItem:(k,data)=>{saved=data},getItem:()=>saved};
  const field=landscape(storage,fields),casts=[];
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const floor=(x,y)=>heights(x,y)+field.delta({lon:x,lat:y});
  const sim=elements(field,floor,floor,lake,random);
  field.tick(0,focus,focus.air,()=>true);
  function cast(i,distance=14){
    const e={spell:balls[i],level:2,dir:0,target:point(focus,0,distance),age:0};
    if(!sim.begin(e,focus))return;
    casts.push(e);return e;
  }
  function run(n,dt=1/60){
    for(let i=0;i<n;i++){
      for(const e of casts)e.age+=dt;
      sim.tick(dt,focus,casts,e=>{
        e.hits=(e.hits||0)+1;
        if(!e.ball.rock)field.impact(e.target,e.spell,e.level,0,heights(e.target.lon,e.target.lat)<.2);
      });
      field.tick(dt,focus,focus.air,()=>true);
      for(const p of sim.particles)assert(Number.isFinite(p.x+p.y+p.z+p.u+p.v+p.w));
    }
  }
  return {cast,run,field,sim,storage};
}

test('All four projectiles stop at the intervening cliff before the aim point',()=>{
  const wall=(x,y)=>offset(focus,{lon:x,lat:y})[1]>6&&offset(focus,{lon:x,lat:y})[1]<8?615:600;
  for(let i=0;i<4;i++){
    const {cast,run}=setup(wall),e=cast(i);
    run(25,1/30);assert(!e.struck);
    run(60,1/30);
    assert.equal(e.hits,1);
    assert(e.ball.y>=6&&e.ball.y<6.6);
  }
});
test('Spark burns fuel, rises, cools and ignites dry land. Water extinguishes it',()=>{
  const f=ignite(()=>.4,{x:0,y:0,z:0},1);
  const u=f.w;
  burn(f,.05,2,.3);assert(f.w>u&&f.fuel<.58);
  for(let i=0;i<90;i++)burn(f,1/60,2,.3);
  assert.equal(f.kind,'smoke');
  const {cast,run,field,sim}=setup();
  const fire=cast(0);run(31);
  assert(sim.particles.some(p=>p.kind==='flame'));
  run(90);assert(field.fires.length);
  const water=cast(1);
  assert.equal(water.ball.source,'air');
  run(125);assert(water.struck&&fire.struck);
  assert(field.cell(fire.target).wet>.7);
  assert(!field.cell(fire.target).heat);
  assert(sim.particles.some(p=>p.kind==='drop'&&!p.owner));
});
test('Liquid uses shoreline, lake, humidity or wet soil, skipping frozen water',()=>{
  const {field}=setup();
  assert.equal(waterSource(focus,0,land,dry,field),undefined);
  const bank=(lon,lat)=>offset(focus,{lon,lat})[1]>4;
  const q=waterSource(focus,0,land,bank,field);
  assert(q&&bank(q.lon,q.lat));
  field.impact(focus,recipe(1),2,0);
  assert(waterSource(focus,0,land,dry,field));
  field.impact(focus,recipe(1,2),3,0,true);
  assert(field.cell(focus).heat<-.1);
  const source=waterSource(focus,0,land,()=>true,field);
  assert(!source||field.cell(source).heat>=-.1);
  const sea=setup(()=>0);
  assert.equal(sea.cast(1).ball.source,'surface');
  assert.equal(sea.cast(2),undefined);
});
test('Pairwise liquid forces conserve momentum and separate compressed drops',()=>{
  const a={x:0,y:0,z:0,u:0,v:1,w:2},b={...a,x:.08,v:-1};
  liquid([a,b],.5,1/60);
  assert(a.u<0&&b.u>0);assert.equal(a.u+b.u,0);assert.equal(a.v+b.v,0);
  assert.equal(a.w+b.w,4);
});
test('Excavation and the deposited mesh survive reload and are restored by healing',()=>{
  const fields=bedFiles.map(f=>levels(new Uint16Array(Uint8Array.from(gunzipSync(readFileSync('web/'+f))).buffer)));
  const meshes=decodeScree(Uint8Array.from(readFileSync('web/rocks/scree.bin')).buffer);
  const {cast,field,run,storage}=setup(land,dry,fields);
  const e=cast(2);run(40);
  assert(field.delta(field.edits[0])<-.25);
  assert.equal(field.flying.length,1);
  const mesh=field.flying[0].rock.mesh;
  assert(stoneTop(meshes[mesh],0,0)>.1);
  run(100);assert.equal(field.flying.length,0);
  assert.equal(field.edits[1].rock.mesh,mesh);
  assert.equal(field.edits[1].shape,'bed');
  field.save();
  const second=landscape(storage,fields);
  second.tick(.05,focus,focus.air,()=>true);
  assert.deepEqual(field.edits,second.edits);
  assert.equal(field.delta(e.target),second.delta(e.target));
  second.impact(e.target,recipe(9),2,0);
  assert(!second.edits.some(q=>q.rock));
});
test('Wind impulse changes direction with position and leaves a transported wake',()=>{
  const grid=airVolume(),src={x:0,y:0,z:0,spin:14,pulse:0,jet:5,ax:0,ay:0,az:1,r:3};
  assert(velocity(2,0,0,null,[src])[1]>0&&velocity(-2,0,0,null,[src])[1]<0);
  grid.update(.05,src,null,[src],[]);
  grid.update(.05,src,null,[],[]);
  assert(grid.sample(2,0,0,null,[])[1]>.01);
  const {cast,run,sim}=setup();cast(3);run(60);
  assert(sim.particles.some(p=>p.path?.length===6));
  run(60);assert(sim.sources.some(s=>s.spin>0&&!s.transient));
  run(90,.075);assert.equal(sim.particles.length,0);
});
test('Fixed-step impact is repeatable across display frame rates',()=>{
  const positions=[30,60,120].map(fps=>{
    const {cast,run}=setup(),e=cast(0);run(fps*2,1/fps);assert(e.struck);
    return [e.ball.x,e.ball.y,e.ball.z];
  });
  assert.deepEqual(positions[0],positions[1]);assert.deepEqual(positions[1],positions[2]);
});

test('Cancelling before release restores the cut and removes confined water',()=>{
  const {field,sim,cast}=setup();
  field.impact(point(focus,22,0),recipe(0),1,0);
  const original=field.edits[0],rock=cast(2);
  assert.equal(field.edits.length,2);
  sim.cancel(rock);
  assert.deepEqual(field.edits,[original]);
  const water=cast(1);
  assert.ok(sim.particles.some(p=>p.owner===water.ball));
  sim.cancel(water);
  assert.ok(!sim.particles.some(p=>p.owner===water.ball));
});

test('Area modifies the actual impact, spray and wind footprint at fixed level',()=>{
  const {field,sim}=setup();
  for(const area of [.5,1,2]){
    const r=field.impact(focus,recipe(0),2,0,false,false,area);
    assert.equal(r,6*area);
    assert.equal(field.edits.at(-1).r,r);
    assert.equal(field.impact(focus,recipe(1),2,0,false,true,area),1.45*area);
    const e={spell:balls[2],level:2,dir:0,target:point(focus,0,14),age:0,area};
    assert.ok(sim.begin(e,focus));
    assert.ok(Math.abs(e.ball.radius-1.04*1.03*area)<1e-6);
    sim.cancel(e);
    sim.wind(focus,'vortex',0,2,area);
    assert.equal(sim.sources.at(-1).r,(1.7+2*.57)*area);
  }
});

test('A fireball reaches both ends of the drag range in calm air',()=>{
  for(const distance of [2,40]){
    const {cast,run}=setup(),e=cast(0,distance);
    run(208);
    assert.ok(e.struck);
    assert.ok(Math.abs(offset(focus,e.target)[1]-distance)<.5);
  }
});

test('Even a short swipe launches forward when the orb was beyond its target',()=>{
  for(const spell of balls){
    const {sim}=setup();
    const e={spell,level:2,dir:Math.PI/2,age:0,target:point(focus,2,0),
      orb:{...point(focus,2.1,.3),h:603},launchPoint:{...point(focus,.8,0),h:603}};
    assert.ok(sim.begin(e,focus));
    while(!e.ball.launched&&e.age<2){
      e.age+=1/60;sim.tick(1/60,focus,[e],()=>{});
    }
    assert.ok(e.ball.launched);
    assert.ok(e.ball.u>0);
    assert.ok(Math.abs(e.ball.v)<1e-6);
  }
});
