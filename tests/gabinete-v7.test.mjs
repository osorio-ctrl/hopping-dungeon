import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {cabinet,compatible,voxelRuns,unit} from '../web/leviatham/v7/gabinete.js';
import {intact} from '../web/leviatham/v7/gabineteView.js';
import {survey,building} from '../web/leviatham/v7/survey.js';
const root=new URL('../web/leviatham/v7/',import.meta.url);
const cabinetData=cabinet(name=>readFile(new URL('gabinete/datos/'+name,root),'utf8'));
test('the playable cabinet uses the original catalogue and exact V7 parcel plans',async()=>{
 const ids=await cabinetData.ready();
 const data=await survey(await readFile(new URL('atlas.html',root),'utf8'));
 assert.equal(ids.size,2247);assert.equal(data.plots.length,ids.size);
 assert.ok(data.plots.every(p=>ids.has(p.id)));
 for(const id of ['V0001','V0891','C0004','V0302','V0019','V0843','V0943']){
  const p=data.plots.find(p=>p.id===id);
  assert.ok(p,id);
  const model=await cabinetData.model(id);
  assert.ok(compatible(building(p),model),id);
  for(const interior of [false,true]){
   const geometry=voxelRuns(model,{interior});
   assert.ok(geometry.length>16*200, id);
   assert.equal(geometry.length%16,0);
   assert.ok(geometry.every(Number.isFinite),id);
   for(let i=0;i<geometry.length;i+=16)for(let j=3;j<=5;j++)assert.ok(geometry[i+j]>=unit-1e-6);
  }
 }
});
test('physical edits never leave an untouched visual model over a damaged scene',()=>{
 const rec={m:{floors:[{phy:{revision:0}},{phy:{revision:1}}]}};
 assert.equal(intact(rec),false);
 assert.equal(intact(rec,0),true);
 assert.equal(intact(rec,1),false);
 rec.fall={};assert.equal(intact(rec,0),false)
});

test('voxel instances match the original portable cabinet, not replacement boxes',async()=>{
 const {runInNewContext}=await import('node:vm');
 const html=await readFile(new URL('gabinete/Abrir.html',root),'utf8');
 const scene=html.slice(html.indexOf('const unit=.043,pi=Math.PI'),html.indexOf('function home(){'));
 assert.ok(scene.includes('function inspectModel()'));
 for(const id of ['V0001','V0891','C0004']){
  const model=await cabinetData.model(id);
  for(const interior of [0,1]){
   const old=runInNewContext(scene+`
lib=kit;selected=entry;rec=recipe;floor=0;inspectModel();
new Float32Array(batch.slice(0,-16));`,{
    kit:structuredClone(model.lib),entry:model.p,recipe:model.record,mode:interior,batch:[],center:[],radius:0,count:0,
    gl:{ARRAY_BUFFER:0,STATIC_DRAW:0,bindBuffer(){},bufferData(){}},instances:null,update(){},refreshPanel(){},Float32Array
   });
   const current=voxelRuns(model,{interior:!!interior});
   assert.deepEqual(current,old,id+' mode '+interior);
  }
 }
});
