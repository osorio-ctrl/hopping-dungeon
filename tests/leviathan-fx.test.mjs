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
 const data=gas.array();
 assert.ok(data.length>0&&data.length%30===0);
 assert.ok(data.every(Number.isFinite));
 assert.ok(data.byteLength<=gas.bytes);
 return gas;
}
function spire(i){
 return {kind:'spire',seed:i,at:geo(whale,[i*400,0,-5100]),age:3,
   depth:4500,top:9200,radius:140,power:1};
}
test('classic pillars reach from the bed to twenty luminous tops',()=>{
 const columns=Array.from({length:20},(_,i)=>spire(i));
 for(const detail of [0,1,2]){
   const gas=render(columns,detail),data=gas.array(),bases=new Set(),tops=new Set(),modes=new Set();
   for(let i=0;i<data.length;i+=10){
     const mode=data[i+6];modes.add(mode);
     if(mode!==0)continue;
     if(data[i+2]<=-9599)bases.add(Math.round(data[i]/400));
     if(data[i+2]>4099)tops.add(Math.round(data[i]/400));
   }
   assert.equal(bases.size,20);assert.equal(tops.size,20);
   for(const mode of [0,1,2,4])assert.ok(modes.has(mode));
 }
 const warning=render([{...spire(0),power:0,top:-4500}],0);
 assert.equal(warning.solidCount(),0);
 assert.ok(warning.array().length);
});
test('the classic vortex extends above a high passage',()=>{
 const arena=encounter(),p={...whale,z:16200};
 const a=start('vortex',p,null,true,arena);
 a.age=.01;
 const joints=spine.slice();
 joints[16*23+13]=3300;
 resolve(a,p,joints,null,1/60,{surface:()=>({z:0,wet:true,depth:4500})});
 const b=arena.entities.find(b=>b.kind==='funnel');
 assert.equal(b.height,p.z+1800);
 Object.assign(b,{age:3,power:1,phase:3,wet:true});
 for(const level of [0,1,2]){
   const data=render([b],level).array();
   let highest=-Infinity,foam=-Infinity;
   for(let j=0;j<data.length;j+=10){
     const z=whale.z+data[j+2];
     if(data[j+6]===5)highest=Math.max(highest,z);
     if(data[j+6]===0)foam=Math.max(foam,z);
   }
   assert.ok(highest>p.z&&foam>0);
 }
});
test('the classic stream draws two segments of eight quads and resets between attacks',()=>{
 const gas=ribbons();
 gas.tube([[0,0,0],[0,0,1],[0,0,2]],1,6,1,8);
 assert.equal(gas.solidCount(),96);
 assert.equal(gas.array().length,960);
 gas.clear();
 assert.equal(gas.array().length+gas.solidCount(),0);
});
