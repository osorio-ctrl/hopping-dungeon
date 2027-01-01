import test from 'node:test';
import assert from 'node:assert/strict';
import {model,labels,ores,describe} from '../web/items/models.js';
import {plantLoot,receive,creatureLoot} from '../web/items/yields.js';
import {stock,pickups} from '../web/items/world.js';
import {strata} from '../web/items/geology.js';
import {network,stops} from '../web/caves/network.js';
import {mineralize,extract} from '../web/items/mines.js';
import {shell} from '../web/caves/mesh.js';
import {marineCuts} from '../web/anywater/cuts.js';
import {point} from '../web/magic/coordinates.js';

test('every collectible is solid and the coral palette matches the reef',()=>{
 for(const id of Object.keys(labels)){
   const boxes=model(id);
   assert.ok(boxes.length>1&&boxes.length<=40,id);
   assert.ok(boxes.every(b=>b.every(Number.isFinite)&&b.slice(3,6).every(v=>v>0)),id);
 }
 assert.equal(new Set(Array.from({length:7},(_,i)=>describe('coral:'+i).tone)).size,7);
});
test('forests retain species, ghosts and wildlife have different yields',()=>{
 const ids=[],coins=[];receive((q,id,count)=>(id==="coin"?coins:ids).push(id==="coin"?count:id));
 for(const r of [.12,.29,.6])plantLoot({},10,true,true,1,r);
 plantLoot({},10,true,false);plantLoot({},19,false,true);plantLoot({},27,false,true);
 assert.deepEqual(ids,['leaf:10','treeSeed:10','wood','bush:19','cactus:27']);
 assert.ok(describe(ids[0]).name.includes('Ceiba'));
 creatureLoot({},null,{},true);creatureLoot({},{body:'bird'},{});
 creatureLoot({},{body:'fish'},{});creatureLoot({},{body:'whale'},{});
 assert.deepEqual(coins,[1,1,1,1,1,1,3,1,1,1]);
 assert.deepEqual(ids.slice(5),['bone','heart','ectoplasm','bone','heart','feather','bone','heart','scale','bone','heart','leather']);
});
test('sea cuts separate coral, vegetation, rocks and sand',()=>{
 const ids=[];receive((q,id)=>ids.push(id));
 const origin={lon:0,lat:0},cuts=marineCuts();
 cuts.reset(origin,0,1);
 for(const [x,type] of [[0,12],[2,4],[4,0]]){
   cuts.split([x,0,-8,1,1,1,Number(!!type),type]);
   cuts.strike({...point(origin,x,0),z:-8},.1,'sword',()=>-10);
 }
 cuts.strike({...origin,z:-10},.1,'arrow',()=>-10);
 assert.deepEqual(ids,['coin','coral:2','coin','kelp:3','coin','stone','stone']);
});
test('ore is on walkable wall faces at valid depths and cannot be mined twice',()=>{
 const removed=new Set(),history={remaining:id=>Number(!removed.has(id)),cut:id=>removed.add(id)};
 const n=network({...stops.karst,id:'karst',kind:'karst'},(x,y)=>160+.04*y);
 mineralize(n,history);const mesh=shell(n);
 const seen=new Set([n.sample(0,.1)]);
 for(const a of seen)for(const d of [-1,1,1024,-1024]){
   const b=n.neighbour(a,d);
   if(b&&Math.abs(b.floor-a.floor)<=.75&&Math.min(a.ceiling,b.ceiling)>Math.max(a.floor,b.floor)+2.35)seen.add(b);
 }
 for(const key of ores){
   const nodes=n.deposits.filter(v=>v.key===key);assert.ok(nodes.length,key);
   for(const v of nodes){
     assert.ok(seen.has(v.c));
     assert.ok(v.depth>=strata[key][0]&&v.depth<=strata[key][1]);
     assert.equal(mesh.vertices[v.from+3],10+ores.indexOf(key));
   }
   const a=nodes[0],hit=()=>extract(n,a.x,a.y,a.z+.15,.06,history);
   assert.equal(hit().key,key);assert.equal(hit(),undefined);
 }
 const shallow=network({...stops.gruta,kind:'gruta'},()=>3000);
 mineralize(shallow,history);
 assert.ok(shallow.deposits.every(v=>v.key!=='diamond'));
});
test('individual throws and stack throws conserve units even through bounces and collection',t=>{
 let value='{"wood":7}';
 globalThis.localStorage={getItem:()=>value,setItem:(k,v)=>value=v};
 t.after(()=>delete globalThis.localStorage);
 const pool=pickups(()=>.25),p={lon:4,lat:42,z:200};
 assert.ok(pool.discard('wood',true,p));assert.equal(stock().wood,6);
 assert.ok(pool.discard('wood',true,p));assert.equal(stock().wood,5);
 assert.ok(pool.discard('wood',false,p));assert.equal(stock().wood,0);
 assert.ok(!pool.discard('wood',false,p));
 const floor=()=>200;
 for(let i=0;i<180;i++)pool.tick(1/60,p,floor);
 assert.equal(pool.items.length,7);assert.ok(pool.items[0].hitSpeed>1);
 assert.ok(pool.items[0].travelled>0);
 pool.tick(1/60,{...point(p,0,1),z:p.z},floor);
 assert.equal(pool.items.length,0);assert.equal(stock().wood,7);
});

