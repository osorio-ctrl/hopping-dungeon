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
   box.onpointerdown(pointer(9,15,230));box.onpointermove(pointer(9,15,182));box.onpointerup(pointer(9,15,182));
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

import {toolbelt} from '../web/mage/toolbelt.js';
import {scoutTouchOrbit,applyScoutTracking,orbitScout} from '../web/mage/giyerno.js';
test('two deliberate pairs of joystick taps equip then actually remove the shield',t=>{
 function node(){
   const n=element();n.setAttribute=(key,value)=>{n[key]=value};
   n.querySelector=selector=>{
     const key=selector.match(/data-tool=([^\]]+)/)?.[1];
     const find=o=>o.dataset?.tool===key?o:o.children.map(find).find(Boolean);
     return find(n);
   };
   return n;
 }
 const ids={moves:node(),mageStick:{...node(),firstElementChild:node()},movement:node(),
   jump:{...node(),lastElementChild:node()},sink:{...node(),lastElementChild:node()}};
 const original=globalThis.document,body=node();
 globalThis.document={body,head:node(),createElement:node,getElementById:id=>ids[id]};
 t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document});
 const belt=toolbelt(),pad=controls(()=>{},belt.doubleTap,()=>false),stick=ids.mageStick;
 const e=(id,x,y,timeStamp)=>({pointerId:id,clientX:x,clientY:y,timeStamp,button:0,preventDefault(){}});
 function tap(id,time){stick.onpointerdown(e(id,50,50,time));stick.onpointerup(e(id,50,50,time+50))}
 tap(1,0);tap(2,130);
 assert.ok(belt.tool.shield&&belt.tool.block);
 tap(3,700);tap(4,850);
 assert.equal(belt.tool.shield,false);assert.equal(belt.tool.block,false);
 assert.equal(belt.bar.querySelector('[data-tool=shield]')['aria-pressed'],'false');
 tap(5,1400);stick.onpointerdown(e(6,50,50,1500));stick.onpointermove(e(6,85,50,1520));stick.onpointerup(e(6,85,50,1580));
 assert.equal(belt.tool.shield,false);
 pad.reset();
});
test('lock cannot override a two-finger manual orbit on either mounted animal',()=>{
 for(const rabbit of [false,true]){
   const a={giant:{rabbit},walking:rabbit,heading:0,groundYaw:0,groundPitch:0,orbitYaw:0,orbitPitch:0};
   const track={yaw:2,pitch:.4};
   scoutTouchOrbit(a,true,0);orbitScout(a,100,-80);
   assert.equal(applyScoutTracking(a,track,5000),false);
   assert.ok(Math.abs(track.yaw-.5)<1e-8&&Math.abs(track.pitch+.22)<1e-8);
   orbitScout(a,50,20);assert.equal(applyScoutTracking(a,track,7000),false);
   assert.ok(Math.abs(track.yaw-.75)<1e-8);
   scoutTouchOrbit(a,false,7000);assert.equal(applyScoutTracking(a,track,8300),false);
   track.yaw=1.5;track.pitch=.5;assert.equal(applyScoutTracking(a,track,8500),true);
   assert.equal(a[rabbit?'groundYaw':'orbitYaw'],1.5);
 }
});
test('same fitted camera distance is freely pinch-scaled in focus for either mount',()=>{
 for(const rabbit of [false,true]){
   const k=2,wide=(rabbit?91:190)*k,fit=mothLockRange(k,wide,.9,.5,rabbit?45:80);
   assert.ok(fit>=wide);assert.ok(fit*.5<fit&&fit*1.5>fit);
 }
});
