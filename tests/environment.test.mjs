import test from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {book,balls,recipe} from './fixtures/elemental/book.js';
import {traits} from '../web/magic/materials.js';
import {landscape,offset,point} from '../web/magic/field.js';
import {elements} from './fixtures/elemental/elements.js';
import {profile} from '../web/magic/relief.js';
import {streamForces,sweep} from '../web/magic/flow.js';
import {bedFiles,levels} from '../web/rocks/relief.js';
import {patch} from '../web/weather/air.js';
const q={lon:6.911,lat:45.926,air:{u:0,v:0,w:0,temp:20,rh:55,pressure:985,turb:3,cloud:15,z:600}};
const dry=()=>false;
const fields=bedFiles.map(path=>levels(new Uint16Array(Uint8Array.from(gunzipSync(readFileSync('web/'+path))).buffer)));
const f=()=>{const field=landscape(null,fields);field.tick(0,q,q.air,dry);return field};
test('Elemental components survive every fusion and elemental projectile',()=>{
 for(const p of [...book,...balls]){
   const m=traits(p);
   for(const id of [p.a,p.b]){
     if([0,4,8,12].includes(id))assert(m.fire,p.name);
     if([1,13].includes(id))assert(m.water,p.name);
     if([2,5,6,14].includes(id))assert(m.wind&&m.heat,p.name);
     if([3,7,11,15].includes(id))assert(m.earth,p.name);
   }
 }
});
test('A vortex changes neighbouring weather cells in opposite directions and cools them',()=>{
 const field=f(),air=patch(new Uint8Array(3600*1800*4),()=>600,field.affect);
 const update=t=>air.update(q.lon,q.lat,600,t,{at:()=>({...q.air})},0);
 update(0);
 const [x,y]=air.offset(q.lon,q.lat);
 field.impact(q,recipe(5),3,0);update(100);
 const west=air.at(x-6,y),east=air.at(x+6,y);
 assert(west.v < -8 && east.v>8);
 assert(east.temp<18&&east.speed>10);
 assert(air.at(x+90,y).speed<.01);
 field.tick(35,q,q.air,dry);update(200);
 assert.equal(air.at(x+6,y).speed,0);
});
test('Volcano has a recessed vent, an irregular rim and a continuous apron over real rock beds',()=>{
 const field=f();field.impact(q,recipe(0,7),2,0);field.tick(1,q,q.air,dry);
 const heights=Array.from({length:16},(_,i)=>field.delta(point(q,4*Math.cos(i*.39),4*Math.sin(i*.39))));
 assert(Math.min(...heights)>field.delta(q)+4);
 assert(Math.max(...heights)-Math.min(...heights)>.2);
 assert.equal(field.delta(point(q,16,0)),0);
 const e=field.edits[0];
 for(const shape of ['cone','bench','pit','ridge','ring','cut','bed','dome']){
   assert.equal(profile({...e,shape},1,0,fields),0);
   assert(Math.abs(profile({...e,shape},.999,0,fields))<.0002);
 }
});
test('A swept fast drop reflects from a thin wall and loses normal velocity',()=>{
 const p={x:0,y:0,z:1,u:100,v:1,w:0,r:.09};
 assert(sweep(p,1/60,x=>x>.74&&x<1.05?8:0));
 assert(p.x<.74&&p.u<0&&p.u>-100&&p.v>0&&p.v<1);
});
test('Spatial hash preserves momentum across negative cell coordinates',()=>{
 const a={jet:true,x:-.04,y:0,z:1,u:0,v:1,w:2},b={...a,x:.05,v:-1,w:0};
 streamForces([a,b],.32,1/60);assert(a.u<0&&b.u>0);
 assert.equal(a.u+b.u,0);assert.equal(a.v+b.v,0);assert.equal(a.w+b.w,2);
});
test('A sustained jet splashes against the first wall and leaves wet ground behind it',()=>{
 const field=f(),wall=(x,y)=>{const n=offset(q,{lon:x,lat:y})[1];return n>=6&&n<=7?613:600};
 const sim=elements(field,wall,wall,dry,()=>.5);
 const aim=point(q,0,19);
 const e={spell:recipe(1),jet:true,emitting:true,level:2,dir:0,target:aim,aim,age:0};
 let bounced=false,hits=0;
 for(let i=0;i<85;i++){
   e.age+=1/60;
   sim.tick(1/60,q,[e],()=>{hits++;field.impact(e.target,e.spell,e.level,0,false,true)});
   field.tick(1/60,q,q.air,dry);
   if(sim.particles.some(p=>p.jet&&p.bounces&&p.v<0))bounced=true;
   assert(!sim.particles.some(p=>p.jet&&p.y>7));
 }
 assert.equal(hits,1);assert(bounced);
 assert(offset(q,e.target)[1]<6.2);
 for(let y=0;y<6;y++)assert(field.cell(point(q,0,y)).wet>.5);
 assert.equal(field.cell(aim).wet,0);assert.equal(field.cell(point(q,0,9)).wet,0);
 assert(field.edits.length<=1);
});
test('Rock dust and water trails exist before a projectile hits, then the film dries',()=>{
 for(const i of [1,2]){
   const field=f(),sim=elements(field,()=>600,()=>600,dry,()=>.5);
   const e={spell:balls[i],age:0,level:2,target:point(q,0,25),dir:0};
   sim.begin(e,q);
   for(let n=0;n<108;n++){
     e.age+=1/60;sim.tick(1/60,q,[e],()=>assert.fail('early impact'));
     field.tick(1/60,q,q.air,dry);
   }
   if(i===2)assert(sim.particles.some(p=>p.kind==='dust'&&p.y>7));
   else{
     assert(field.cell(point(q,1,7)).wet>.5);assert.equal(field.edits.length,0);
     field.tick(65,q,q.air,dry);assert(!field.damp);
   }
 }
});
test('Dry, wet and mixed spells move their environmental effects along the cast',()=>{
 for(const spell of book){
   const field=f(),sim=elements(field,()=>600,()=>600,dry,()=>.45);
   const e={spell,age:.65,release:.4,hit:.9,level:2,dir:0,origin:{...q,h:603},target:point(q,0,20)};
   if(['water','current'].includes(spell.op))continue;
   sim.tick(1/60,q,[e],()=>assert.fail());
   field.tick(1/60,q,q.air,dry);
   const m=traits(spell);
   if(m.earth)assert(sim.particles.some(p=>p.kind==='dust'),spell.name);
   if(m.fire)assert(sim.particles.some(p=>p.kind==='flame'),spell.name);
   if(m.water)assert(field.damp,spell.name);
   if(m.wind)assert(field.sources.some(s=>s.trail),spell.name);
 }
});
test('Wet footprints move with the geographic patch and do not displace saved relief',()=>{
 const field=f();field.impact(q,recipe(3),2,0);field.tick(1,q,q.air,dry);
 const height=field.delta(q);
 for(let i=0;i<500;i++)field.soak(point(q,i%30,0));
 field.tick(.02,point(q,42,0),q.air,dry);
 assert.equal(field.edits.length,1);assert(field.cell(q).wet>.7);
 assert(Math.abs(field.delta(q)-height)<.01);
 field.clear();field.tick(.02,q,q.air,dry);assert.equal(field.damp,false);assert.equal(field.delta(q),0);
});
