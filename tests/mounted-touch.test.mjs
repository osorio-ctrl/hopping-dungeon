import test from 'node:test';
import assert from 'node:assert/strict';
import {mountedBow} from '../web/mage/mounted-bow.js';
import {controls} from '../web/mage/controls.js';
import {quiver} from '../web/mage/quiver.js';

function element(){
 return {style:{setProperty(){}},children:[],classList:{toggle(){},add(){},remove(){}},
   append(...children){this.children.push(...children)},setPointerCapture(id){this.id=id},
   addEventListener(){},setAttribute(){},dataset:{},getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})};
}
test('Independent touch IDs for steering, focus, sideways aim, arrow rail and cancellation',t=>{
 const controlsById={moves:element(),mageStick:{...element(),firstElementChild:element()},
   movement:element(),jump:{...element(),lastElementChild:element()},sink:{...element(),lastElementChild:element()}};
 const body=element();
 const original=globalThis.document;
 globalThis.document={getElementById:id=>controlsById[id],createElement:element,body};
 t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document});
 const pad=controls(()=>{},()=>{},()=>false);
 const canvas={getBoundingClientRect:()=>({left:0,top:0,width:844,height:390})};
 const tool={id:'bow',air:true,pull:0},events=[];
 const show=mountedBow(tool,canvas,()=>tool.focused=!tool.focused,e=>{
   events.push([tool.ammo,e.clientX,e.clientY]);tool.pointer=null;tool.down=false;
 });
 const [bow,lock]=controlsById.moves.children,stick=controlsById.mageStick;
 const selector=quiver(tool,()=>{},{});
 function pointer(pointerId,clientX,clientY){
   return {pointerId,button:0,buttons:1,clientX,clientY,preventDefault(){},stopPropagation(){},timeStamp:1000};
 }
 for(const rabbit of [false,true]){
   selector.select(0);selector.show(true,0,0);show(true);
   pad.display(true,{},true,false,false,rabbit,rabbit);
   assert.equal(controlsById.jump.lastElementChild.textContent,rabbit?'Saltar':'Subir');
   const [box]=body.children;assert.equal(box.hidden,false);
   stick.onpointerdown(pointer(7,50,5));assert.ok(pad.read().y>.9);
   box.onpointerdown(pointer(9,15,230));box.onpointermove(pointer(9,15,182));box.onpointerup();
   assert.equal(tool.ammo,'blast');assert.equal(events.length,0);
   lock.onclick();bow.onpointerdown(pointer(8,720,300));bow.onpointermove(pointer(8,768,285));
   assert.ok(tool.cursor.x>422&&tool.cursor.y<195);
   bow.onpointerup(pointer(7,50,5));assert.ok(tool.down);assert.equal(events.length,0);
   bow.onpointerup(pointer(8,768,285));assert.equal(events.length,1);assert.equal(events.pop()[0],'blast');
   assert.ok(pad.read().y>.9);
   bow.onpointerdown(pointer(10,720,300));bow.onpointercancel(pointer(10,720,300));
   bow.onpointerup(pointer(10,720,300));assert.equal(events.length,0);assert.equal(tool.down,false);
   stick.onpointerup(pointer(7,50,5));assert.equal(pad.read().y,0);
 }
 pad.display(true,{},true,false,false,true,false,true);
 const {jump,sink}=controlsById;
 assert.equal(jump.lastElementChild.textContent,'Despegar');
 jump.onpointerdown(pointer(11,30,30));jump.onpointerup(pointer(11,30,30));
 assert.ok(pad.read().jump);
 pad.display(true,{},true,false,true,false,false,true);
 assert.equal(jump.lastElementChild.textContent,'Posarse');
 stick.onpointerdown(pointer(7,50,5));
 bow.onpointerdown(pointer(8,720,300));
 for(const [x,y,name] of [[0,0,'level'],[40,0,'right'],[-40,0,'left'],[0,-40,'loop'],
   [0,40,'dive'],[-40,-40,'invert'],[40,-40,'roll'],[-40,40,'bankL'],[40,40,'bankR']]){
   sink.onpointerdown(pointer(9,100,100));sink.onpointermove(pointer(9,100+x,100+y));
   sink.onpointerup(pointer(9,100+x,100+y));
   assert.equal(pad.read().trick,name);assert.equal(pad.read().trick,undefined);
   assert.ok(pad.read().y>.9&&tool.down&&tool.pointer===8);
 }
 assert.equal(events.length,0);
 bow.onpointerup(pointer(8,720,300));assert.equal(events.length,1);
});

import {mothLockRange} from '../web/mage/giyerno.js';
test('lock-on frames the complete moth in portrait and landscape instead of zooming into the rider',()=>{
 for(const aspect of [.45,.65,1,16/9,2.3])for(const fovy of [.6,.9,1.2]){
   const k=2.083,range=mothLockRange(k,190*k,fovy,aspect);
   assert.ok(range>=190*k);
   const half=Math.min(fovy*.5,Math.atan(Math.tan(fovy*.5)*aspect));
   assert.ok(range*Math.sin(half)>=80*k-1e-8);
   assert.equal(mothLockRange(k,10000,fovy,aspect),10000);
 }
});
