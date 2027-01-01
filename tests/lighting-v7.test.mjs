import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {cabinet,voxelRuns} from '../web/leviatham/v7/gabinete.js';
import '../web/leviatham/v7/gabinete/light.js';
const {bake,ordered,restore}=globalThis.V7Light;
const box=(x,y,z,w,h,d,material,tag=0)=>[x,y,z,w,h,d,1,.8,.5,1,0,material,tag,0,0,0];
const ground=box(0,-.12,0,8,.24,8,2);
const wall=box(0,2,0,6,4,.25,1,1);
const glass=box(0,2,0,6,4,.08,5,1);
const sun=[0,.4,1];
const at=(v,x,y,z,c=0)=>{
 const i=v.sample(x,y,z);assert.ok(i>=0);return v.bytes[i+c];
};
test('local light falls off, retains colour and is blocked by opaque surfaces',()=>{
 const bulb=box(0,1.5,1,.45,.45,.45,6);
 const field=s=>bake([...ground,...bulb,...s],true,sun);
 const open=field([]),through=field(glass),closed=field(wall);
 const read=(f,z,c)=>at(f,0,1.5,z,c);
 assert.ok(read(open,.6)>read(open,-1));
 assert.ok(read(open,-1)>read(through,-1));
 assert.ok(read(through,-1)>read(through,-1,2));
 assert.ok(read(through,-1,2)>0);
 assert.equal(read(closed,-1),0);
 assert.equal(at(bake([...ground,...glass],true,sun),0,1,-1),0);
});
test('sunlight needs an exposed pane and stops at opaque backing or partitions',()=>{
 const shade=box(0,2,.55,6,4,.23,2);
 const divider=box(0,2,-1.7,6,4,.25,2,2);
 const field=s=>bake([...ground,...glass,...s],true,sun);
 const light=(v,z)=>at(v,0,1,z,3);
 assert.equal(light(field(shade),-1),0);
 const v=field(divider);
 assert.ok(light(v,-1)>0);
 assert.equal(light(v,-2.5),0);
 assert.equal(v.sunlight(sun),false);
 assert.equal(v.sunlight([0,-1,0]),true);
 assert.equal(light(v,-1),0);
 const {sample,sunlight,...snapshot}=v;
 const cached=restore(structuredClone(snapshot));
 assert.ok(cached.sunlight(sun));
 assert.ok(light(cached,-1)>0);
 assert.equal(light(bake([...ground,...box(0,2,0,6,4,.08,5)],true,sun),-1),0);
});
test('glass sorts behind the opaque draw in submission order without mutating the export',()=>{
 const input=new Float32Array([...glass,...wall,...ground]);
 assert.deepEqual(ordered(input),new Float32Array([...wall,...ground,...glass]));
 assert.equal(input[11],5);
});
test('catalogue door has a real opening and opaque lower rails',async()=>{
 const kit=cabinet(name=>readFile(new URL('../web/leviatham/v7/gabinete/datos/'+name,import.meta.url),'utf8'));
 const model=await kit.model('C0004');
 const door=[0,0,0,1,0,[['door',0,0,0,80,112,18]]];
 const record=structuredClone(model.record);
 record[0]=[[-3,-4],[3,-4],[3,2],[-3,2]];
 record[3][0]=[[door],[ [0,0,0,0,0,[]] ]];
 const geo=voxelRuns({...model,record},{interior:true});
 const v=bake(geo,true,[0,.15,1]);
 let bright=0;
 for(let x=-1;x<=1;x+=.1){
  bright+=at(v,x,3.3,-1.2,3);
  assert.equal(at(v,x,1,-1.2,3),0);
 }
 assert.ok(bright>250);
});
test('real shop, university and temple receive local light and daylight within the grid budget',async()=>{
 const read=dir=>name=>readFile(new URL('../web/leviatham/v7/gabinete/'+dir+'/'+name,import.meta.url),'utf8');
 const kit=cabinet(read('datos')),crown=cabinet(read('crown'),kit);
 for(const id of ['C0004','V0891','S0035']){
  const data=voxelRuns(await (id.startsWith('S')?crown:kit).model(id),{interior:true});
  const v=bake(data);
  assert.ok(v.grid[0]*v.grid[1]*v.grid[2]<=620000);
  assert.ok(v.sourceCount>0);
  assert.ok(v.bytes.some((n,i)=>i%4===0&&n>50));
  assert.ok(v.bytes.some((n,i)=>i%4===3&&n>50));
 }
});
