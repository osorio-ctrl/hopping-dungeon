import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {survey} from '../web/leviatham/v7/survey.js';
import {Trial} from '../web/leviatham/v7/sim.js';
import {session,boarded} from '../web/leviatham/v7/runtime.js';
import {pavement} from '../web/leviatham/v7/paving.js';

const d=await survey(readFileSync('web/leviatham/v7/atlas.html','utf8'));
test('V7 street centres are supported and paved at player resolution',()=>{
 const centre=v=>Math.floor(2*v)*.5+.25;
 for(const r of d.city.roads){
  let before;
  for(let j=1;j<r.path.length;j++){
   const [x,y,z]=r.path[j-1],[a,b,c]=r.path[j],len=Math.ceil(Math.hypot(x-a,z-c)*2);
   for(let u=0;u<len;u++){
    const p=centre(x+(a-x)*u/len),q=centre(z+(c-z)*u/len);
    d.focus(p,y+(b-y)*u/len,q);
    const g=d.chart.sample(p,q);
    assert.ok(Number.isFinite(g.height)&&d.chart.town.paving(p,q,g.height));
    if(before!=null)assert.ok(Math.abs(g.height-before)<=1.01);
    before=g.height;
   }
  }
 }
});
test('V7 bridge corners share a cross section and no duplicate guide deck',()=>{
 const end=new Map();
 for(const t of d.roads.filter(t=>t.kind==='Puente')){
  if(end.has(t.id))assert.deepEqual(end.get(t.id),t.start);
  end.set(t.id,t.end);
  assert.equal(pavement([t,{...t,kind:null,guide:true}],t.x,t.z,t.y),undefined);
 }
 assert.ok(end.size>0);
});
test('V7 planting outside the house footprint includes most of the yard',()=>{
 for(const id of ['V0038','V0002']){
  const p=d.plots.find(p=>p.id===id),[x,z]=p.center;
  let garden=0,valid=0;
  d.focus(x,p.floor,z,'calle');
  for(let a=x-35;a<x+35;a+=.5)for(let b=z-35;b<z+35;b+=.5){
   if(!Trial.inside(a,b,p.parcel)||Trial.inside(a,b,p.foot))continue;
   garden++;
   if(!d.chart.town.reserved(a,b))valid++;
  }
  assert.ok(valid>garden*.8);
 }
});
test('V7 walking animates, manual input releases travel, local climbing keeps the deck',()=>{
 const q={placed:true,x:7336,y:948,z:-792,travel:0},state={deck:q,heading:0,bearing:0,range:16,tilt:39};
 session(d).start(state,'barrio-17');
 const v=q.v7,[x,y,z]=d.city.roads[930].path[0];
 Object.assign(q,{x,y,z});v.prev=null;v.place='calle';v.step(0,{});
 assert.ok(v.suggest(0));
 const pick=v.options().find(e=>e.edge.type==='Calle');
 assert.ok(v.depart(pick));
 for(let i=0;i<5;i++)v.step(.03,{});
 assert.ok(['Walk','Run'].includes(state.body.action));
 v.step(.016,{strength:1,direction:0});
 assert.ok(!v.ride);
 assert.equal(boarded({...q,wall:{deck:true}}),true);
 assert.equal(boarded({...q,wall:{}}),false);
});
