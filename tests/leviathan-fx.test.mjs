import test from 'node:test';
import assert from 'node:assert/strict';
import {encounter,start,resolve,geo} from '../web/leviatham/battle.js';
import {paint} from '../web/leviatham/manifestations.js';
import {ribbons} from '../web/leviatham/plasma.js';
import {migratingSpine} from '../web/leviatham/motion.js';

const whale={lon:0,lat:0,z:5100,beat:0,heading:0,pitch:0};
const spine=migratingSpine()(0,0,whale);
function render(entities,detail){
 const gas=ribbons();
 paint(null,{time:3,entities},whale,spine,gas.tube,()=>{},detail);
 assert.equal(gas.dropped(),0);
 const data=gas.array(),indices=gas.indices();
 assert.ok(data.every(Number.isFinite));
 assert.ok(indices.every(n=>n<data.length/10));
 const split=gas.opaqueIndices(),solid=gas.solidCount();
 assert.ok(indices.subarray(0,split).every(n=>n<solid));
 assert.ok(indices.subarray(split).every(n=>n>=solid));
 return gas;
}
function spire(i){
 return {kind:'spire',seed:i,at:geo(whale,[i*400,0,-5100]),age:3,
   depth:4500,top:9200,radius:140,power:1};
}
test('all twenty columns keep capped beam cores, split discharges and glowing shells in one indexed batch',()=>{
 const columns=Array.from({length:20},(_,i)=>spire(i));
 let full;
 for(const detail of [0,1,2]){
   const gas=render(columns,detail),data=gas.array(),bases=new Set(),tops=new Set(),modes=new Set();
   for(let i=0;i<data.length;i+=10){
     const mode=data[i+6];modes.add(mode);
     if(i<gas.solidCount()*10)assert.equal(mode,6);
     if(mode!==6)continue;
     if(data[i+2]<-9600)bases.add(Math.round(data[i]/400));
     if(data[i+2]>4100)tops.add(Math.round(data[i]/400));
   }
   assert.equal(bases.size,20);assert.equal(tops.size,20);
   for(const mode of [0,1,4,6])assert.ok(modes.has(mode));
   const bytes=data.byteLength+gas.indices().byteLength;
   assert.ok(bytes<3e6);
   if(!detail)full=bytes;
   else assert.ok(bytes<full);
 }
 const warning=render([{...spire(0),power:0,top:-4500}],0);
 assert.equal(warning.solidCount(),0);
 assert.ok(warning.indices().length);
});
test('whitewater and foam reach above the highest articulated part, even on a high passage',()=>{
 const arena=encounter(),p={...whale,z:16200};
 const a=start('vortex',p,null,true,arena);
 a.age=.01;
 const joints=spine.slice();
 joints[16*23+13]=3300;
 resolve(a,p,joints,null,1/60,{surface:()=>({z:0,wet:true,depth:4500})});
 const b=arena.entities.find(b=>b.kind==='funnel');
 assert.ok(b.height>=p.z+3300+4800);
 Object.assign(b,{age:3,power:1,phase:3,wet:true});
 for(const level of [0,1,2]){
   const data=render([b],level).array();
   let highest=-Infinity,foam=-Infinity;
   for(let j=0;j<data.length;j+=10){
     const z=whale.z+data[j+2];
     if(data[j+6]===5)highest=Math.max(highest,z);
     if(data[j+6]===0)foam=Math.max(foam,z);
   }
   assert.ok(highest>b.height-.1&&foam>p.z+3300);
 }
});
test('the shared strip keeps all faces and clears its two draw ranges between attacks',()=>{
 const gas=ribbons();
 gas.tube([[0,0,0],[0,0,1],[0,0,2]],1,6,1,8);
 assert.equal(gas.solidCount(),27);
 assert.equal(gas.opaqueIndices(),96);
 gas.clear();
 assert.equal(gas.indices().length+gas.solidCount()+gas.opaqueIndices(),0);
});
