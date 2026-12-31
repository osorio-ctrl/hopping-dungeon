import test from 'node:test';
import assert from 'node:assert/strict';
import {touchTap,touchCamera} from '../web/mage/touch-camera.js';

const pointer=(id,x,y,t=0,type='touch')=>({pointerId:id,clientX:x,clientY:y,timeStamp:t,pointerType:type,button:0,
 preventDefault(){},stopImmediatePropagation(){this.stopped=true}});

test('a short Android tap on a creature opens its menu only on release',()=>{
 const tap=touchTap();
 tap.down(pointer(1,120,200,10));
 assert.ok(tap.move(pointer(1,123,204,40)));
 assert.ok(tap.up(pointer(1,123,204,100)));
 assert.equal(tap.up(pointer(1,123,204,110)),false);
});

test('a single finger drag over a creature or the player can orbit but never clicks',()=>{
 const tap=touchTap();
 tap.down(pointer(1,120,200,10));
 assert.ok(tap.move(pointer(1,125,200,30)));
 assert.equal(tap.move(pointer(1,130,200,60)),false);
 assert.equal(tap.move(pointer(1,120,200,90)),false);
 assert.equal(tap.up(pointer(1,120,200,120)),false);
 // A release far from the press is not a tap even if no move was delivered.
 tap.down(pointer(2,120,200,10));
 assert.equal(tap.up(pointer(2,180,220,80)),false);
});

test('holding, cancellation and unrelated pointer releases do not invoke a tap',()=>{
 const tap=touchTap();
 tap.down(pointer(1,120,200,10));
 assert.equal(tap.up(pointer(1,120,200,600)),false);
 tap.down(pointer(2,120,200,10));tap.reset();
 assert.equal(tap.up(pointer(2,120,200,60)),false);
 tap.down(pointer(3,120,200,10));
 assert.equal(tap.up(pointer(4,120,200,60)),false);
 assert.ok(tap.up(pointer(3,120,200,65)));
 tap.down(pointer(5,120,200,10,'mouse'));
 assert.equal(tap.up(pointer(5,120,200,60,'mouse')),false);
});

test('a two-finger gesture beginning over a creature cancels the pending single tap, including both releases',()=>{
 const tap=touchTap(),listeners={},orbits=[],dollies=[],menus=[];
 const canvas={addEventListener:(name,fn)=>listeners[name]=fn,setPointerCapture(){}};
 touchCamera(canvas,()=>tap.reset(),(x,y)=>orbits.push([x,y]),d=>dollies.push(d));
 const event=(name,e)=>{
   listeners[name]?.(e);
   if(e.stopped)return;
   if(name==='pointerdown')tap.down(e);
   if(name==='pointermove')tap.move(e);
   if(name==='pointerup'&&tap.up(e))menus.push(e.pointerId);
   if(name==='pointercancel'||name==='lostpointercapture')tap.reset();
 };
 event('pointerdown',pointer(1,100,200,10));
 event('pointerdown',pointer(2,200,200,20));
 event('pointermove',pointer(2,240,230,30));
 event('pointerup',pointer(2,240,230,40));
 event('pointerup',pointer(1,100,200,50));
 assert.ok(orbits.length&&dollies.length);
 assert.deepEqual(menus,[]);
 event('pointerdown',pointer(3,100,200,80));
 event('pointerup',pointer(3,100,200,130));
 assert.deepEqual(menus,[3]);
});

import {mountedPress} from '../web/mage/touch-camera.js';
test('mounted quick taps fire once and a still hold charges until release',()=>{
 const events=[];
 const press=mountedPress(id=>events.push(['charge',id]),id=>events.push(['shot',id]),id=>events.push(['cancel',id]));
 press.down(pointer(1,120,200,0));press.tick(100);
 assert.deepEqual(events,[]);
 assert.ok(press.up(pointer(1,121,200,120)));
 assert.deepEqual(events,[['shot',1]]);
 press.down(pointer(2,120,200,200));press.tick(380);press.tick(900);
 assert.deepEqual(events,[['shot',1],['charge',2]]);
 press.up(pointer(2,121,201,910));
 assert.deepEqual(events,[['shot',1],['charge',2],['shot',2]]);
});
test('camera drag cancels a shot before or after charging, even if returning to its origin',()=>{
 const events=[];
 const press=mountedPress(id=>events.push(['charge',id]),id=>events.push(['shot',id]),id=>events.push(['cancel',id]));
 for(const [id,time] of [[1,80],[2,400]]){
   press.down(pointer(id,120,200,0));press.tick(time);
   assert.equal(press.move(pointer(id,145,200,time+10)),false);
   assert.equal(press.move(pointer(id,120,200,time+20)),false);
   assert.equal(press.up(pointer(id,120,200,time+30)),false);
 }
 assert.deepEqual(events,[['charge',2],['cancel',2]]);
 press.down(pointer(3,120,200,0));press.tick(200);press.reset();
 assert.equal(press.up(pointer(3,120,200,240)),false);
 assert.deepEqual(events,[['charge',2],['cancel',2],['charge',3],['cancel',3]]);
});
test('the second world finger cancels a charged shot and both releases',()=>{
 const events=[],listeners={},orbits=[],dollies=[];
 const press=mountedPress(id=>events.push(['charge',id]),id=>events.push(['shot',id]),id=>events.push(['cancel',id]));
 const canvas={addEventListener:(name,fn)=>listeners[name]=fn,setPointerCapture(){}};
 touchCamera(canvas,()=>press.reset(),(x,y)=>orbits.push([x,y]),d=>dollies.push(d));
 const event=(name,e)=>{
   listeners[name]?.(e);
   if(e.stopped)return;
   if(name==='pointerdown')press.down(e);
   if(name==='pointermove')press.move(e);
   if(name==='pointerup')press.up(e);
 };
 event('pointerdown',pointer(1,100,200,0));press.tick(190);
 event('pointerdown',pointer(2,200,200,200));event('pointermove',pointer(2,240,220,220));
 event('pointerup',pointer(2,240,220,230));event('pointerup',pointer(1,100,200,240));
 assert.ok(orbits.length&&dollies.length);
 assert.deepEqual(events,[['charge',1],['cancel',1]]);
});

test('PC and Android toolbar candidates fire only after a stationary release',()=>{
 const tap=touchTap(8,500,true);
 for(const type of ['touch','mouse']){
   tap.down(pointer(1,100,100,0,type));
   assert.ok(tap.up(pointer(1,101,103,50,type)));
   tap.down(pointer(2,100,100,100,type));
   assert.equal(tap.move(pointer(2,140,100,140,type)),false);
   assert.equal(tap.up(pointer(2,100,100,170,type)),false);
 }
});
test('document capture tracks world fingers across overlays and keeps one remaining finger in camera mode',()=>{
 const listeners={},canvas={setPointerCapture(){}},root={addEventListener:(name,fn)=>listeners[name]=fn};
 const orbits=[],ends=[],starts=[];
 touchCamera(canvas,ids=>starts.push(ids),(x,y)=>orbits.push([x,y]),()=>{},()=>ends.push(true),root);
 const event=(name,id,x,y,world=true)=>{
   const e=pointer(id,x,y);e.composedPath=()=>world?[canvas,root]:[root];listeners[name](e);
   return e.stopped;
 };
 assert.ok(!event('pointerdown',9,0,0,false)); // joystick/HUD
 assert.ok(!event('pointerdown',1,100,100));
 assert.ok(event('pointerdown',2,200,100));
 assert.ok(event('pointermove',2,220,120,false));
 assert.ok(event('pointerup',2,220,120,false));
 assert.ok(event('pointermove',1,130,130,false)); // no accidental shot
 assert.ok(event('pointerup',1,130,130,false));
 assert.deepEqual(starts,[[1,2]]);assert.deepEqual(ends,[true]);assert.deepEqual(orbits,[[10,10],[30,30]]);
});
