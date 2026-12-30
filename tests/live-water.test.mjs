import test from 'node:test';
import assert from 'node:assert/strict';
import {point,landscape} from '../web/magic/field.js';
import {elements} from './fixtures/elemental/elements.js';
import {balls,recipe} from './fixtures/elemental/book.js';
import {runoff} from '../web/magic/runoff.js';
import {waveField,cell} from '../web/water/waves.js';
import {aeration} from '../web/water/aeration.js';
import {onshore,surf} from '../web/weather/surf.js';

const calm=()=>({u:0,v:0,w:0,temp:15}),q={lon:0,lat:0,air:calm()};
const dry=()=>false;
function ocean(){
  const w=waveField();
  w.center(q,0,()=>true);
  return w;
}
test('El viento excita la superficie y la amplitud crece con su potencia',()=>{
  const strength=(speed,lake=false)=>{
    const w=ocean();
    for(let i=0;i<40;i++)w.step(.05,q,()=>({u:speed,v:0}),lake);
    return Math.sqrt(w.h.reduce((a,h)=>a+h*h,0)/w.h.length);
  };
  assert.equal(strength(0),0);
  const light=strength(4),strong=strength(9);
  assert(light>0&&strong>light*3);
  assert(strength(9,true)<strong);
});
test('Las ondas se propagan en reposo y se conservan al cambiar la ventana',()=>{
  assert.equal(cell,.25);
  const w=ocean();
  w.impulse(q,.12,5,2,0);
  assert(Math.abs(w.v.reduce((s,x)=>s+x,0))<1e-5);
  const rim=point(q,2,0);
  assert.equal(w.height(rim),0);
  for(let i=0;i<10;i++)w.step(.04,q,calm);
  const height=w.height(rim);
  assert(Math.abs(height)>.0001);
  assert(w.center(point(q,4,0),0,()=>true));
  assert.equal(w.height(rim),height);
  w.center(point(q,4,0),30,()=>true);
  assert(w.h.every(x=>x===0));
  w.center(q,0,()=>false);
  w.impulse(q,.08,8);
  assert(w.v.every(x=>x===0));
});
test('El viento costero conserva su rapidez y acepta una ráfaga hacia mar abierto',()=>{
  const air=onshore({u:3,v:4},{east:-1,north:0,weight:1});
  assert(Math.abs(air.u+5)<1e-6&&Math.abs(air.v)<1e-6);
  assert.equal(onshore(calm(),{east:1,north:0,weight:1}).u,0);
  const n=9,map=new Uint8Array(4*n*n);
  for(let i=0;i<n*n;i++)map[4*i]=(i%n)*10;
  const sea=surf(new Float32Array(n*n),map,n,3);
  sea.setSamples([5,0,5,0,5,0,5,0],true);
  assert.equal(sea.windX[40],5);
});
test('Las burbujas suben, se vuelven espuma y se disipan sin añadir agua',()=>{
  const a=aeration(()=>.5,16);
  a.entrain(q,0,.55,1,0,0,0);
  assert.equal(a.particles.length,16);
  assert(a.particles.every(p=>p.air&&p.z<0));
  let foam=false;
  for(let i=0;i<200;i++){
    a.tick(.025,q,q.air,()=>0);
    foam||=a.particles.some(p=>!p.air&&p.z>0);
  }
  assert(foam);
  assert.equal(a.particles.length+a.currents.length,0);
});
test('La bola y el chorro sumergidos transfieren impulso sin crear otro río',()=>{
  const hero={...q,body:{depth:13,swimming:true}};
  const field=landscape(null);
  field.tick(0,hero,hero.air,dry);
  const impulses=[];
  field.disturb=(...args)=>impulses.push(args);
  const sim=elements(field,()=>0,()=>0,dry,()=>.5);
  const jet={origin:{...hero,h:-12},aim:{...point(hero,0,8),h:-12},target:hero,
    level:2,area:1,age:1,release:.5,spell:recipe(1),jet:true,emitting:true,dir:0};
  const ball={spell:balls[1],target:point(hero,0,15),dir:0,level:2,age:0};
  assert(sim.begin(ball,hero));
  let hits=0;
  for(let i=0;i<180;i++){
    jet.emitting=i<30;
    ball.age+=1/60;
    sim.tick(1/60,hero,[jet,ball],()=>hits++);
  }
  assert(jet.submerged&&ball.submerged&&hits===2);
  assert(impulses.length>30&&impulses.every(a=>a[5]===12));
  assert.equal(sim.water.volume(),0);
  assert.equal(sim.water.budget.source,0);
  assert.equal(sim.water.budget.ocean,0);
  assert(!sim.particles.some(p=>p.m3));
});
test('La escorrentía supera dos metros en un segundo sobre una pendiente del 25 %',()=>{
  const field={delta:()=>0,cell:()=>({heat:0}),soak(){}};
  const w=runoff(field,(x,y)=>100-.25*y*111195,dry),g=w.grid;
  w.deposit(q,2);
  for(let i=0;i<60;i++)w.tick(1/60,q);
  const centre=g.h.reduce((m,h,i)=>m+h*g.area*(Math.floor(i/g.nx)-(g.nx>>1))*g.dy,0)/w.volume();
  assert(centre>2);
  assert(g.h.every(x=>x>=0));
  assert(Math.abs(w.volume()+w.budget.vapour-2)<1e-7);
});
