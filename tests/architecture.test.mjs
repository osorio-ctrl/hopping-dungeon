import '../web/leviatham/v7/gabinete/native.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {survey,building} from '../web/leviatham/v7/survey.js';
import {crownPlan} from '../web/leviatham/v7/crownPlan.js';
import {skyline} from '../web/leviatham/v7/skyline.js';
import {cabinet,voxelRuns} from '../web/leviatham/v7/gabinete.js';
import {Trial} from '../web/leviatham/v7/sim.js';
import '../web/leviatham/v7/gabinete/interaction.js';
const read=f=>readFileSync('web/leviatham/v7/'+f,'utf8');
const plots=[...(await survey(read('atlas.html'),false)).plots,...crownPlan().plots];
const cab=cabinet(async name=>read('gabinete/datos/'+name));
const surface=cabinet(async name=>read('gabinete/crown/'+name),cab);
test('Every urban plot has a closed flight roof at both distances, even without a floor loaded',()=>{
 for(const p of plots)for(const close of [false,true]){
  let tops=0,count=0;
  assert.ok(skyline(p,(a,b,c,d,col)=>{
    assert.ok([...a,...b,...c,...d,col].every(Number.isFinite),p.id);
    if(c===d&&c[1]>=p.floor+p.spec.wall-.01)tops++;
    count++;
  },close),p.id);
  assert.equal(tops,p.foot.length-2,p.id);
  assert.ok(count>=p.foot.length*2,p.id);
 }
});
test('Open floors share physical doors and all programmed fixtures with the voxel cabinet',async()=>{
 for(const id of ['V0007','V0008','V0031','V0082','V0113','V0475','V0891','V1349','S0003','S0022']){
  const m=building(plots.find(p=>p.id===id));
  const model=await (id[0]==='S'?surface:cab).model(id);
  assert.ok(voxelRuns(model).every(Number.isFinite),id);
  for(const f of m.floors){
   const pins=[],raw=voxelRuns(model,{level:f.k,interior:true,contents:true,pins});
   assert.ok(raw.every(Number.isFinite));
   const s=Trial.scene(m,f),kit=V7Kit.create(raw,pins,{},s);
   for(const o of s.things.filter(o=>o.assembly))assert.ok(kit.parts.some(p=>p.body===o),id+' '+o.name);
   if(['shop','market','parking','books'].includes(m.architecture))assert.ok(f.walls.every(w=>w.skin));
   if(m.architecture==='hotel'&&f.k){
    assert.ok(f.rooms.some(r=>/^Habitación [0-9]/.test(r.kind)));
    assert.ok(s.things.some(o=>o.name==='Ascensor de huéspedes'));
    assert.equal(s.doors.length,f.rooms.length-1);
   }
  }
 }
});
test('Supermarket departments are actual stocked fixtures',()=>{
 for(const p of plots.filter(p=>p.use==='Supermercado')){
  const f=building(p).floors[0],names=new Set(f.objects.map(o=>o.name));
  for(const k of ['Caja registradora','Frutería','Carnicería','Fríos','Pan de horno','Atención al cliente'])assert.ok(names.has(k),p.id+' '+k);
  assert.ok(f.objects.some(o=>o.parent&&o.rel==='sobre'));
 }
});
