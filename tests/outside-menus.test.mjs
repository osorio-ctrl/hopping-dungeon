import test from 'node:test';
import assert from 'node:assert/strict';
import {outsideMenus} from '../web/outside-menus.js';
test('outside click dismisses the menus open at press, never the one newly opened or a drag',()=>{
 const listeners={},root={addEventListener(name,fn){listeners[name]=fn}};
 let a=true,b=false,closed=[];
 const menu=(name,open,close)=>({inside:e=>e.target===name,open,close});
 const controls=outsideMenus(root,()=>[
   menu('a',()=>a,()=>{a=false;closed.push('a')}),
   menu('b',()=>b,()=>{b=false;closed.push('b')})
 ].filter(m=>m.open()),()=>true);
 function event(name,id,x,y,target='world',type='touch'){
   const e={pointerId:id,pointerType:type,button:0,clientX:x,clientY:y,target,
     preventDefault(){},stopImmediatePropagation(){this.stopped=true}};
   listeners[name](e);return e;
 }
 for(const type of ['touch','mouse']){
   a=true;b=false;
   event('pointerdown',1,10,10,'a',type);event('pointerup',1,10,10,'a',type);
   assert.ok(a);
   event('pointerdown',2,10,10,'world',type);assert.ok(controls.pending(2));
   event('pointermove',2,50,10,'world',type);event('pointerup',2,10,10,'world',type);
   assert.ok(a);
   event('pointerdown',3,10,10,'world',type);b=true;
   assert.ok(event('pointerup',3,10,10,'world',type).stopped);
   assert.equal(a,false);assert.ok(b);
 }
 assert.deepEqual(closed,['a','a']);
 b=false;a=true;
 event('pointerdown',1,10,10);event('pointerdown',2,20,20);event('pointerup',2,20,20);event('pointerup',1,10,10);
 assert.ok(a);
});
