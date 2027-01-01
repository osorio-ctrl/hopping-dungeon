import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {survey,building} from '../web/leviatham/v7/survey.js';
import {Trial} from '../web/leviatham/v7/sim.js';
import {cabinet,voxelRuns} from '../web/leviatham/v7/gabinete.js';
import {locomotion} from '../web/mage/motion.js';
import {pose} from '../web/mage/procedural.js';
import {decode} from '../web/mage/skin.js';
import {errantGlb} from '../web/mage/errant.js';
import '../web/leviatham/v7/gabinete/interaction.js';
import '../web/leviatham/v7/gabinete/native.js';
const read=n=>readFileSync('web/leviatham/v7/'+n,'utf8');
const atlas=await survey(read('atlas.html')),plot=atlas.plots.find(p=>p.id==='V0030');
const shop=await cabinet(n=>Promise.resolve(read('gabinete/datos/'+n))).model(plot.id);
function create(){
 const m=building(plot),scene=Trial.scene(m,m.floors[0]),pins=[];
 const data=voxelRuns(shop,{interior:true,pins});
 const kit=V7Kit.create(data,pins,{},scene);
 kit.tick(0);return {kit,scene,find:t=>kit.choices.find(o=>o.type===t)};
}
test('doors stop the capsule, move around a hinge or in a track and reverse on contact',()=>{
 for(const type of ['slide','door']){
  const {kit,find}=create(),o=find(type),p={x:o.x,z:o.z,heading:0,body:{}};
  assert.ok(V7Kit.touches(o.bar,p.x,p.z,.96));
  kit.use(o);
  for(let i=0;i<100;i++)kit.tick(1/60);
  assert.ok(!V7Kit.touches(o.bar,p.x,p.z,.96));
  kit.use(o);
  for(let i=0;i<150;i++){
   kit.tick(1/60,p);
   assert.ok(!V7Kit.touches(o.bar,p.x,p.z,.96));
  }
  assert.equal(o.state.on,true);
 }
});
test('same cabinet runs articulate at different time steps, with functioning circuits, SPH and combustion',()=>{
 for(const fps of [30,60,120]){
  const {kit,find}=create();
  for(const type of ['window','cloth','switch','tap','oven'])kit.use(find(type));
  let max=0;
  for(let i=0;i<fps*2;i++){
   const v=find('window').state.t;kit.tick(1/fps);
   max=Math.max(max,Math.abs(v-find('window').state.t));
  }
  assert.ok(max*fps<6);
  assert.equal(kit.store.lit,false);
  assert.ok(kit.physics.liquid>0&&kit.physics.flames>0);
  assert.ok(kit.out.every(Number.isFinite));
  assert.equal(find('window').state.t,1.28);
  assert.ok(Math.abs(find('cloth').state.t-1)<.002);
  for(const type of ['window','cloth','switch','tap','oven'])kit.use(find(type));
  for(let i=0;i<fps*3;i++)kit.tick(1/fps);
  assert.equal(kit.physics.count,0);
  assert.equal(kit.store.lit,true);
 }
});
test('the actual Errante skeleton reaches, follows and releases a physical kitchen item',()=>{
 const bytes=errantGlb(readFileSync('web/mage/maga.glb'));
 for(const fps of [30,60,120]){
  const {kit,scene}=create(),o=kit.choices.find(o=>o.name==='Tomate');
  const rig=decode(bytes),step=pose({Matrix4:{fromArray:x=>x}},{getNode:()=>({})},rig);
  const p={x:o.x,z:o.z+1.8,body:locomotion(),heading:0};
  const focus={lon:0,lat:0,range:10,bearing:0};
  let prev,peak=0;
  for(let i=0;i<fps*2;i++){
   if(i===fps/2)assert.ok(kit.use(o));
   if(i===fps*1.5)assert.ok(kit.drop(p));
   kit.tick(1/fps,p);
   const a=step('Idle',.3,1/fps,focus,Math.PI*.5,0,()=>0,{u:0,v:0},null,p.body).joints[14];
   if(i>fps*.4&&prev)peak=Math.max(peak,Math.hypot(...a.map((x,j)=>x-prev[j])));
   if(i===fps){
    const [x,y,z]=o.state.pos;
    assert.ok(Math.hypot(x-p.x-a[0],y+o.h/2-a[2],z-p.z+a[1])<.12);
   }
   prev=a
  }
  console.log(fps,'Hz, peak palm displacement (m)',peak.toFixed(4));
  assert.ok(peak*fps<12);
  assert.ok(!o.body.held&&kit.takeRelease().b===o.body);
 }
});
