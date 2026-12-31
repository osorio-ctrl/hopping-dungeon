import test from 'node:test';
import assert from 'node:assert/strict';

test('new game keeps the original save and scopes a late pagehide write to the old world',async()=>{
 const data=new Map([['hd.materials.v1','{"wood":12}']]);
 const desc=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
   getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)
 }});
 try{
   const old=await import('../web/saves.js?first');
   assert.equal(old.chooseWorld(3),false);
   assert.ok(old.chooseWorld());
   const next=await import('../web/saves.js?second');
   assert.deepEqual(next.worlds(),{active:1,count:2});
   assert.equal(next.gameStore().getItem('hd.materials.v1'),null);
   next.gameStore().setItem('hd.materials.v1','{"iron":3}');
   old.gameStore().setItem('hd.lastPlace','{"lon":6,"lat":45}');
   assert.deepEqual(next.resumePoint(next.gameStore()),{});
   assert.ok(next.chooseWorld(0));
   const back=await import('../web/saves.js?back');
   assert.deepEqual(back.resumePoint(back.gameStore()),{lon:6,lat:45});
   assert.equal(back.gameStore().getItem('hd.materials.v1'),'{"wood":12}');
 }finally{
   if(desc)Object.defineProperty(globalThis,'localStorage',desc);
   else delete globalThis.localStorage;
 }
});
