import test from 'node:test';
import assert from 'node:assert/strict';
import {touchCamera,touchTap,mountedPress} from '../web/mage/touch-camera.js';
import {outsideMenus} from '../web/outside-menus.js';

function harness(){
 const events={},root={addEventListener(name,f){(events[name]??=[]).push(f)}};
 const world={setPointerCapture(){}},tap=touchTap();
 const s={dx:0,dy:0,zoom:0,starts:0,ends:0,reveals:0,shots:0,closed:0};
 const mount=mountedPress(()=>s.drawing=true,()=>s.shots++,()=>s.drawing=false);
 const menu={inside:()=>false,open:()=>true,close:()=>s.closed++};
 outsideMenus(root,()=>s.menu?[menu]:[],()=>true);
 const reset=touchCamera(world,ids=>{
   tap.reset();mount.reset();s.starts++;s.ids=ids;
 },(x,y)=>{s.dx+=x;s.dy+=y},z=>s.zoom+=z,()=>s.ends++,root,()=>s.armed);
 function send(type,x,y,id=1,target=world,pointerType='touch'){
   let stop=false;
   const e={type,pointerType,pointerId:id,clientX:x,clientY:y,button:0,timeStamp:10,
     composedPath:()=>[target,root],preventDefault(){},stopImmediatePropagation(){stop=true}};
   for(const f of events[type]){f(e);if(stop)return true}
   if(target!==world)return false;
   if(type==='pointerdown'){if(s.riding)mount.down(e);else tap.down(e)}
   if(type==='pointermove')tap.move(e);
   if(type==='pointerup'){if(tap.up(e))s.reveals++;mount.up(e)}
   return false;
 }
 return {s,send,reset,mount};
}

test('a slow drag from the head owns the camera until release, even after a U-turn',()=>{
 const {s,send}=harness();
 send('pointerdown',100,100);
 for(let x=101;x<=110;x++)send('pointermove',x,100);
 assert.deepEqual([s.dx,s.dy],[10,0]);
 send('pointermove',100,97);
 assert.ok(send('pointerup',100,97));
 assert.deepEqual([s.dx,s.dy,s.starts,s.ends,s.reveals],[0,-3,1,1,0]);
 send('pointerdown',100,100);send('pointerup',102,101);
 assert.equal(s.reveals,1);
});
test('a flick delivered in pointerup is a drag even over a dismissible panel backdrop',()=>{
 const {s,send}=harness();s.menu=true;
 send('pointerdown',50,100);send('pointerup',50,94);
 assert.deepEqual([s.dy,s.closed,s.reveals],[-6,0,0]);
 send('pointerdown',50,100);send('pointerup',50,100);assert.equal(s.closed,1);
});
test('a charged shot becomes an orbit, then pinch, then a single orbit without firing',()=>{
 const {s,send,mount}=harness();s.riding=true;
 send('pointerdown',0,0);mount.tick(280);assert.ok(s.drawing);
 send('pointermove',30,0);assert.equal(s.drawing,false);
 send('pointerdown',130,0,2);send('pointermove',230,0,2);send('pointerup',230,0,2);
 send('pointermove',30,41);send('pointerup',30,41);
 assert.deepEqual([s.dx,s.dy,s.shots,s.starts,s.ends],[80,41,0,1,1]);
 assert.ok(Math.abs(s.zoom+Math.log(2))<1e-8);
});
test('independent joystick, cancelled touches and desktop input do not leak into the next gesture',()=>{
 const {s,send,reset}=harness(),stick={};
 send('pointerdown',10,10,4,stick);send('pointerdown',20,30,6);
 assert.equal(send('pointermove',130,120,4,stick),false);
 send('pointermove',11,10,6);assert.deepEqual(s.ids,[6]);
 send('pointercancel',0,0,6);send('pointerup',10,10,4,stick);
 assert.deepEqual([s.dx,s.dy,s.zoom,s.ends],[-9,-20,0,1]);
 send('pointerdown',10,10,8);send('pointermove',10,40,8);reset();
 send('pointerdown',10,10,7,undefined,'mouse');
 assert.equal(send('pointermove',100,90,7,undefined,'mouse'),false);
 assert.equal(s.starts,2);assert.equal(s.ends,2);
});

test('combat keeps one finger for aiming, even with a joystick or after a pinch',()=>{
 const {s,send}=harness();s.armed=true;
 send('pointerdown',4,4,9,{});
 send('pointerdown',10,20);
 assert.equal(send('pointermove',110,20),false);
 assert.equal(s.starts,0);
 send('pointerdown',210,20,2);
 assert.deepEqual(s.ids,[1,2]);
 send('pointermove',160,20);
 assert.equal(s.dx,25);
 assert.ok(Math.abs(s.zoom-Math.log(2))<1e-8);
 send('pointerup',210,20,2);
 assert.equal(send('pointermove',100,92),true);
 send('pointerup',30,43);
 assert.deepEqual([s.dx,s.dy,s.starts,s.ends,s.reveals],[25,0,1,1,0]);
 send('pointerdown',0,0);assert.equal(send('pointerup',77,58),false);
 assert.equal(s.starts,1);
 s.armed=false;
 send('pointerdown',0,0);send('pointermove',14,12);send('pointerup',14,12);
 assert.deepEqual([s.dx,s.dy,s.starts,s.ends],[39,12,2,2]);
});
test('second world finger cancels a mounted charge without firing on lift',()=>{
 const {s,send,mount}=harness();s.riding=s.armed=true;
 send('pointerdown',10,10);mount.tick(250);
 assert.ok(s.drawing);
 send('pointerdown',80,10,2);assert.equal(s.drawing,false);
 send('pointermove',90,14,2);send('pointercancel',90,14,2);
 send('pointerup',60,10);
 assert.deepEqual([s.dx,s.dy,s.shots,s.ends],[5,2,0,1]);
});
