import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from '../web/leviatham/geometry.js';
import {loadDorsal} from '../web/leviatham/dorsal.js';
const model=build(await loadDorsal(async f=>new Blob([await readFile('web/'+f)]).stream()));
const {city}=model,{plots,owner,heights,ground,green,road}=city.blocks;

import {streetMap,strideOnDeck} from '../web/leviatham/footing.js';
import {front,X,Z,H,N,floorCount,index} from '../web/leviatham/homes.js';
import {locomotion} from '../web/mage/motion.js';
const map=streetMap(model),{homes}=map;



test('all parcels have a stable, furnished, reachable address',()=>{
 const seeds=new Set(),materials=new Set();
 assert.equal(plots.length-1,3336);
 for(const p of plots.slice(1)){
   assert.ok(!seeds.has(p.seed));seeds.add(p.seed);
   const q=front(p);
   assert.equal(map.sample(q.x,q.z,q.y).height,p.base);
   assert.equal(homes.room(q.x,q.z,q.y).p,p);
   let count=0;
   homes.emitCell(p.entry,p,0,true,(x,y,z,w,h,d,c,m)=>{
     assert.ok(Number.isFinite(x+y+z+w+h+d+c)&&Math.min(w,h,d)>0);
     count++;materials.add(m);
   });
   assert.ok(count>=15);
   for(const i of p.cells)assert.ok(heights[i]>=p.base+5.2);
 }
 for(const m of [1,2,3,4,5,6])assert.ok(materials.has(m));
 assert.equal(floorCount(plots.at(-1)),95);
});

test('walk through each street door in both directions, including the raised promenade',()=>{
 let count=0;
 for(const p of plots.slice(1)){
   if(!homes.doors[p.entry])continue;
   count++;
   for(const enter of [true,false]){
     const q=front(p,enter?3.2:0),b=locomotion(),direction=q.travel+(enter?0:Math.PI);
     q.y=map.sample(q.x,q.z,q.y).height;
     assert.ok(Number.isFinite(q.y));
     for(let k=0;k<12;k++)strideOnDeck(map,q,b,{direction,strength:1,run:true},.05);
     assert.equal(index(q.x,q.z)===p.entry,enter,'Door '+p.id);
   }
 }
 assert.equal(count,2624);
});

test('each staircase reaches the next landing using normal locomotion',()=>{
 let count=0;
 for(const p of plots.slice(1)){
   if(!p.stair)continue;
   const {i,d}=p.stair;
   const q={x:X(i)+(d===1?-6:1.35),z:Z(i)+(d===1?-1.35:-6),y:p.base},b=locomotion();
   for(let k=0;k<41;k++)strideOnDeck(map,q,b,{direction:d===1?Math.PI/2:Math.PI,strength:1,run:true},.05);
   assert.ok(q.y>=p.base+H-.02,'Stair '+p.id);
   count++;
 }
 assert.equal(count,910);
});

test('only room props use the foliage silhouette pass, independently of their surface finish',()=>{
 const types=new Set(),props=new Set();
 for(const p of plots.slice(1)){
   homes.emitCell(p.entry,p,0,true,(_x,_y,_z,_w,_h,_d,_c,m,yaw,prop)=>{
     if(m===5||m===6)assert.equal(prop,false);
     if(m===3||m===2)assert.equal(prop,true);
     if(prop){types.add(p.type);props.add(m)}
   });
 }
 assert.equal(types.size,6);
 assert.ok(props.has(0)&&props.has(2)&&props.has(3));
});

test('furniture and transparent panes stream only around the visitor',()=>{
 for(const p of [plots[7],...plots.slice(-5)]){
   const q=front(p);let n=0,glass=0;
   homes.stream(q,(x,y,z,w,h,d,col,m)=>{
     assert.ok(Math.hypot(x-q.x,z-q.z)<55);
     assert.ok(w>0&&h>0&&d>0);
     if(m===4)glass++;
     n++;
   });
   assert.ok(glass>0&&n<30000);
 }
});
