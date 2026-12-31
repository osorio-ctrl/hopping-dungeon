import test from 'node:test';
import assert from 'node:assert/strict';
import {railDrag,railSteps,sideRail,toolbelt} from '../web/mage/toolbelt.js';
const event=(id,x,y,target)=>({pointerId:id,button:0,buttons:0,pointerType:'touch',clientX:x,clientY:y,target,timeStamp:100,preventDefault(){},stopPropagation(){}});
test('Android rail accepts a long drag without mouse buttons, including reversals and other fingers',()=>{
 const d=railDrag(event(1,75,200),true);
 assert.equal(railSteps(d,event(2,75,1)),0);
 assert.equal(railSteps(d,event(1,75,195)),0);assert.equal(d.moved,false);
 assert.equal(railSteps(d,event(1,75,120)),2);assert.equal(d.moved,true);
 assert.equal(railSteps(d,event(1,75,201)),-2);
 assert.equal(railSteps(d,event(1,75,200)),0);assert.equal(d.moved,true);
});
test('quiver and flute scroll on the icon without activating it or calling a companion',()=>{
 let selected=0,clicks=0,captured=0;
 const button={click(){clicks++}},target={closest:()=>button};
 const box={setPointerCapture(id){captured=id},addEventListener(){}};
 sideRail(box,{},n=>selected+=n);
 box.onpointerdown(event(1,30,180,target));
 assert.equal(captured,1);
 box.onpointermove(event(1,30,75,target));
 box.onpointerup(event(1,30,75,target));
 assert.equal(selected,3);assert.equal(clicks,0);
 box.onpointerdown(event(2,30,75,target));box.onpointerup(event(2,32,75,target));
 assert.equal(clicks,1);
 box.onpointerdown(event(3,30,75,target));box.onpointermove(event(3,110,75,target));
 box.onpointerup(event(3,30,75,target));assert.equal(clicks,1);
 box.onpointerdown(event(4,30,75,target));box.onpointercancel(event(4,30,75,target));
 box.onpointerup(event(4,30,75,target));assert.equal(clicks,1);
});
test('swiping the mounted toolbar selects return but only tapping it dismounts',t=>{
 function elem(){
   const el={children:[],style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},
     append(...nodes){this.children.push(...nodes)},setAttribute(){},querySelector(){return null},
     setPointerCapture(){},closest(){return this}};
   return el;
 }
 const original=globalThis.document;
 globalThis.document={body:elem(),head:elem(),createElement:elem,getElementById:()=>null};
 t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document});
 let returns=0;
 const {bar,tool}=toolbelt(document.body,()=>returns++);
 const [control,exit]=bar.children[0].children[0].children;
 bar.onpointerdown(event(1,100,100,control));
 bar.onpointermove(event(1,100,65,control));bar.onpointerup(event(1,100,65,control));
 assert.equal(tool.id,'return');assert.equal(returns,0);
 bar.onpointerdown(event(2,100,65,exit));bar.onpointerup(event(2,100,65,exit));
 assert.equal(returns,1);
});
