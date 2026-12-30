import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Basin,submerged,entry} from '../web/water/basin.js';
import {project} from '../web/water/density.js';
import {runoff} from '../web/magic/runoff.js';
import {elements} from './fixtures/elemental/elements.js';
import {recipe,book,balls} from './fixtures/elemental/book.js';
import {traits} from '../web/magic/materials.js';
import {landscape,point} from '../web/magic/field.js';
import {surf} from '../web/weather/surf.js';
import {hydraulics} from '../web/leviatham/hydraulics.js';
import {build} from '../web/leviatham/geometry.js';
import {loadDorsal} from '../web/leviatham/dorsal.js';
import {migratingSpine} from '../web/leviatham/motion.js';

const close=(a,b,e=1e-7)=>assert(Math.abs(a-b)<e,a+' != '+b);
const origin={lon:0,lat:0,air:{u:0,v:0,w:0,temp:15}};
const dry=()=>false,ground=()=>110;
const create=()=>{const f=landscape(null);f.tick(0,origin,origin.air,dry);return f};
test('A closed basin contains a pulse until a sill is overtopped or breached',()=>{
 const a=new Basin(15,5,1);
 for(let y=0;y<5;y++)a.bed[7+15*y]=2;
 const downstream=()=>a.h.reduce((n,v,i)=>n+(i%15>7?v:0),0);
 for(let i=0;i<a.h.length;i++)if(i%15<7)a.add(i,1);
 for(let k=0;k<120;k++)a.step(1/30);
 close(downstream(),0);
 a.add(36,80);
 for(let k=0;k<240;k++)a.step(1/30);
 assert(downstream()>1);
 close(a.volume(),115);
 const before=downstream();a.bed[37]=0;
 for(let k=0;k<300;k++)a.step(1/30);
 assert(downstream()>before);
 assert(a.h.every(x=>x>=0));close(a.volume(),115);
});
test('Ice, drainage, evaporation, wind and sleeping patches share one inventory',()=>{
 const storage=new Map(),disk={setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)};
 const w=runoff(create(),ground,dry,disk);
 w.interact(origin,recipe(1,2),2,0,1,4);
 assert(w.at(origin).ice>0);
 w.interact(origin,recipe(0),3,0,1,0);
 for(let i=0;i<50;i++)w.tick(1/30,origin);
 assert(w.budget.vapour>0);
 w.deposit(origin,1);
 w.interact(origin,recipe(2),2,0,1,0);
 assert(w.at(origin).v>0);
 w.interact(origin,recipe(1,5),2,0,1,0);
 assert(w.budget.drained>0);
 close(w.volume()+w.budget.drained+w.budget.vapour,5);
 w.deposit(origin,12);const mass=w.volume();
 w.move(point(origin,120,0));w.save();
 const second=runoff(create(),ground,dry,disk);second.move(origin);
 close(second.volume(),mass);assert(second.at(origin).depth>10);
 second.clear();close(second.volume(),0);
});
test('Every water recipe reaches the common phase or discharge path',()=>{
 for(const p of book.filter(p=>traits(p).water)){
   const w=runoff(create(),ground,dry);
   w.interact(origin,p,2,0,1,4);
   if(p.op==='drain')close(w.volume(),0);
   else close(w.volume()+w.budget.vapour,4);
 }
});
test('Pressure projection separates overlapping parcels and leaves free spray alone',()=>{
 const a=[0,.01,.02,.03,.04,.05,2].map(x=>({x,y:0,z:0,u:0,v:0,w:0,m3:.01}));
 project(a,1/60);assert(a[0].u<0&&a[5].u>0);close(a[6].u,0);
});
test('A sustained jet reaches the ground and can be picked up again without duplicating mass',()=>{
 const field=create(),s=elements(field,ground,ground,dry,()=>.51);
 const jet={origin:{...origin,h:112},aim:{...point(origin,0,8),h:110},target:origin,level:2,
   area:1,age:1,release:.5,spell:recipe(1),jet:true,emitting:true,dir:0};
 for(let i=0;i<270;i++){
   jet.emitting=i<30;
   s.tick(1/60,origin,[jet],()=>{});field.tick(1/60,origin,origin.air,dry);
 }
 const w=s.water;
 assert(w.volume()>4);
 const flight=s.particles.reduce((a,p)=>a+(p.m3||0),0);
 close(w.volume()+w.budget.vapour+flight,w.budget.source);
 const start=w.volume();assert(w.take(point(origin,0,8),.01)>0);close(start-w.volume(),.01);
});
test('Ocean exchange reaches the shoreline and conserves volume in a closed step',()=>{
 const w=surf(new Float32Array(81),new Uint8Array(324),9,3);
 const total=()=>9*w.depth.reduce((s,x)=>s+x,0);
 const initial=total();w.inject([[40,1,3,0]]);w.step(false);
 close(total()-initial,1,1e-5);assert(w.east[40]>0);
});
test('Displacement and impact energy vary with immersion and speed',()=>{
 close(submerged(3,4,3,2),0);
 close(submerged(0,4,3,2),12*Math.PI);
 close(submerged(-3,4,3,2),24*Math.PI);
 close(entry(0,50).launch,0);close(entry(4,0).launch,0);
 close(entry(4,10).height,4*entry(4,5).height);
});
test('The AccuCities waterway exchanges water with the sea, drains on ascent and settles',async()=>{
 const model=build(await loadDorsal(async f=>new Blob([await readFile('web/'+f)]).stream()));
 const flow=hydraulics(model),spine=migratingSpine()(0,0);
 const tick=z=>flow.update(.08,spine,{z,pitch:0,speed:10});
 const wet=model.landscape.filter(p=>p.mesh.points[6]===4);
 tick(2000);
 assert(wet.length===4&&wet.every(p=>p.dynamic&&p.count>0));
 const river=flow.patches.find(a=>a.p.name==='river');
 const initial=river.grid.volume();
 for(let z=2000;z>=-2600;z-=80)tick(z);
 for(let t=0;t<20;t++)tick(-2600);
 assert(flow.stats.spray>0&&flow.stats.displaced>0);
 assert(wet.every(p=>p.count===0));
 assert(river.grid.volume()>initial);
 const before=flow.stats.discharge;
 const overflow=model.landscape.find(p=>p.name==='overflow');
 let visible=false;
 for(let z=-2600;z<=2000;z+=80){tick(z);visible||=overflow.count>0}
 assert(visible);
 assert(flow.stats.discharge>before);
 assert(wet.some(p=>p.count>0));
 assert(flow.parts.some(p=>p.kind===1&&p.v<0));
 assert(flow.sea.h.every(v=>Number.isFinite(v)&&v>=0));
 for(const p of model.landscape)if(p.dynamic)assert(p.mesh.points.every(Number.isFinite),p.name);
 const old=flow.stats.spray;
 for(let t=0;t<20;t++)tick(2000);
 close(flow.stats.spray,old);
 close(flow.inventory(),0,.01);
 assert.equal(flow.receive(1e5,0,8),false);
 assert(flow.receive(0,0,8));
 close(flow.inventory(),8,.01);
});

test('A water ball draws nearby liquid before condensation and refunds it on cancel',()=>{
 const field=create(),sim=elements(field,ground,ground,dry,()=>.5);
 const q=point(origin,4,2);
 sim.water.move(origin);sim.water.deposit(q,7);
 const e={spell:balls[1],target:point(origin,0,15),dir:0,level:2,age:0};
 assert(sim.begin(e,origin));
 assert.equal(e.ball.source,'surface');
 close(sim.water.volume()+e.ball.m3,7);
 close(sim.water.budget.source,0);
 sim.cancel(e);
 close(sim.water.volume(),7);
 assert.equal(sim.particles.filter(p=>p.m3).length,0);
});
test('Jumping into a pool transfers only existing mass and a stationary body throws none',()=>{
 const sim=elements(create(),ground,ground,dry,()=>.5);
 sim.water.deposit(origin,3);
 sim.displace(origin,.075,0);
 close(sim.water.volume(),3);
 sim.displace(origin,.075,8);
 const drops=sim.particles.filter(p=>p.m3>0);
 assert(drops.length>0&&drops.every(p=>p.w>0));
 close(sim.water.volume()+drops.reduce((sum,p)=>sum+p.m3,0),3);
});
test('A frozen lake melts back into the ocean without losing the ice balance',()=>{
 const w=runoff(create(),()=>0,()=>true);
 w.deposit(origin,1,0,0,true);
 w.interact(origin,recipe(0),3,0,1,0);
 for(let i=0;i<45;i++)w.tick(1/30,origin);
 close(w.volume(),0);
 assert(w.budget.ocean>0&&w.budget.vapour>0);
 close(w.volume()+w.budget.ocean+w.budget.vapour,1);
});
