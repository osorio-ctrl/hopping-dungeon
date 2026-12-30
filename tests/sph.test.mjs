import test from 'node:test';
import assert from 'node:assert/strict';
import {project} from '../web/water/density.js';
import {waveField} from '../web/water/waves.js';
import {Basin} from '../web/water/basin.js';
import {aeration} from '../web/water/aeration.js';
import {immersion,surfaceCoupling} from '../web/water/immersion.js';
import {landscape,point} from '../web/magic/field.js';
import {elements} from './fixtures/elemental/elements.js';
import {recipe} from './fixtures/elemental/book.js';
const air={u:0,v:0,w:0,temp:17},origin={lon:-70,lat:16,air};
const maxAbs=a=>a.reduce((x,y)=>Math.max(x,Math.abs(y)),0);

test('SPH exchanges momentum between unequal volumes and leaves isolated spray alone',()=>{
 const drops=[0,.02,.03,.05,3].map((x,i)=>({x,y:0,z:0,u:0,v:i,w:0,m3:.01*(i+1)}));
 project(drops,1/60);
 assert(drops[0].u<0&&drops[3].u>0);
 assert.equal(drops[4].u,0);assert.equal(drops[4].v,4);
 assert(Math.abs(drops.reduce((a,p)=>a+p.m3*p.u,0))<1e-7);
 assert(Math.abs(drops.reduce((a,p,i)=>a+p.m3*(p.v-i),0))<1e-7);
});
test('Wind and wakes advance on wet SPH parcels, retain world coordinates and dissipate',()=>{
 const a=waveField(),wet=q=>q.lat>=origin.lat-.00005;
 a.center(origin,0,wet);
 a.impulse(origin,.3,6);
 a.step(.05,origin,()=>air,false);
 const first=maxAbs(a.h);
 assert(first>.001&&a.particles.count>5000);
 const moved=point(origin,4,0),before=a.height(origin);
 a.center(moved,0,wet);assert.equal(a.height(origin),before);
 for(let i=0;i<150;i++)a.step(.025,moved,()=>air,false);
 assert(maxAbs(a.h)<first*.03);
 for(let i=0;i<70;i++)a.step(.05,moved,()=>({u:18,v:5}),false);
 assert(maxAbs(a.h)>.05&&maxAbs(a.h)<1.6);
 assert(a.h.every((v,i)=>Number.isFinite(v)&&(a.wet[i]>=.5||v===0)));
 a.reset();a.center(origin,144,()=>true);assert.equal(maxAbs(a.h),0);
});
test('A remeshed lake over sloping ground remains still, finite and mass-conserving',()=>{
 const a=new Basin(30,19,.5);
 for(let i=0;i<a.h.length;i++){a.bed[i]=(i%30)/20;a.h[i]=2-a.bed[i]}
 const initial=a.volume();
 for(let i=0;i<100;i++)a.step(.03);
 assert(maxAbs(a.u)<1e-10&&maxAbs(a.v)<1e-10);
 a.add(95,12,1,-2);
 for(let i=0;i<300;i++)a.step(.03);
 assert(a.h.every(v=>Number.isFinite(v)&&v>=0));
 assert(Math.abs(a.volume()-initial-12)<1e-7);
});
test('Eye crosses the local waterline with hysteresis and resets on dry ground',()=>{
 let d=0;
 const path=[2,.01,-.01,-.04,-2,-55,-.001,.01,.03,1];
 const wet=path.map(h=>!!(d=immersion(h,0,d)));
 assert.deepEqual(wet,[false,false,false,true,true,true,true,true,false,false]);
 assert.equal(immersion(120,123),3);assert.equal(immersion(-20,NaN,1),0);
 assert.equal(surfaceCoupling(0),1);assert(surfaceCoupling(4)<.02);assert.equal(surfaceCoupling(10),0);
});
test('Air rises to the lake surface before foaming, expires and clears on teleport',()=>{
 const pool=aeration(()=>.5,120);
 pool.entrain(origin,146,1,2,1,0,0);
 assert(pool.particles.length===64&&pool.particles.every(p=>p.air&&p.z<146));
 for(let i=0;i<125;i++)pool.tick(1/60,origin,air,()=>146);
 assert(pool.particles.length>0&&pool.particles.every(p=>!p.air&&p.z>=146));
 for(let i=0;i<300;i++)pool.tick(1/60,origin,air,()=>146);
 assert.equal(pool.particles.length,0);
 pool.entrain(origin,0,60,1,0,1,0);pool.tick(.015,point(origin,100,0),air,()=>0);
 assert.equal(pool.particles.length+pool.currents.length,0);
});
test('A jet at depth produces a submerged current without adding water or airborne drops',()=>{
 const field=landscape(null),focus={...origin,body:{depth:16,swimming:true}};
 const sea=()=>false,ground=()=>0;
 field.tick(0,focus,air,sea);
 const sim=elements(field,ground,ground,sea,()=>.51);
 const depths=[];
 field.disturb=(q,m,u,v,w,depth)=>depths.push(depth);
 const e={origin:{...origin,h:-15},aim:{...point(origin,0,8),h:-15},target:origin,level:2,
   area:1,age:1,release:.5,spell:recipe(1),jet:true,emitting:true,dir:0};
 for(let i=0;i<55;i++)sim.tick(1/60,focus,[e],()=>{});
 assert(e.submerged&&depths.length>20&&depths.every(d=>d===15));
 assert.equal(sim.water.volume(),0);assert.equal(sim.water.budget.source,0);
 assert(!sim.particles.some(p=>p.m3>0));
});
