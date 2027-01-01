import test from 'node:test';
import assert from 'node:assert/strict';
import {controls,boosted,stickDoubleTap} from '../web/mage/controls.js';
import {pilotPin} from '../web/passage.js';
import {rideMoth} from '../web/moth/travel.js';
import {companions} from '../web/moth/companions.js';
import {territory,create,advance,size} from '../web/moth/range.js';
import {course,along} from '../web/moth/course.js';

function simulation(distance){
 const player={lat:43,lon:179.998,walkZ:112},cell=territory({...player,key:'hive'});
 const pets=companions(),a=create(cell,along(player,1.7,distance),false,1,.5,2400);
 Object.assign(a,{z:300,mode:'sleep',air:0});
 cell.animals.push(a);
 const ctx={player,cache:new WeakMap(),others:[a],utc:0,food:()=>true,
   land:p=>course(player,p).d>400?undefined:{h:112,top:112,wet:false}};
 const request=(free=false)=>pets.request(false,player,cell.animals,free,b=>ctx.cache.delete(b));
 assert.equal(request(),a);
 const tick=dt=>advance([pets.sync([])],ctx,dt);
 return {a,player,ctx,tick,request,cell,pets};
}
for(const hz of [15,30,60,120])for(const d of [380,5000,80000,3200000]){
 test('flute from '+d+' m, moving caller, unloaded region at '+hz+' Hz',()=>{
   const {a,player,tick,request,pets,cell}=simulation(d);
   assert.ok(Math.abs(course(player,a).d-d)<.01);
   const initial=a.clock;let elapsed=0;
   for(let i=1;i<=5*hz;i++){
     if(i===hz)request();
     const from={...a};
     Object.assign(player,along(player,0,1.5/hz));
     tick(1/hz);
     assert.ok(course(from,a).d<d*3/hz+1);
     assert.ok(a.z>=112+13*size(a)-.001);
     if(a.intent==='rest'){elapsed=i/hz;break}
     assert.equal(a.mode,'fly');
   }
   assert.ok(elapsed>0&&elapsed<=5);
   assert.ok(Math.abs(a.clock-initial-elapsed)<1e-6);
   assert.ok(Math.abs(course(player,a).d-(24*size(a)+5))<.01);
   assert.equal(a.z,112+13*size(a));
   assert.equal(a.speed,0);
   assert.equal(pets.sync([cell]).animals.length,0);
   assert.equal(cell.animals[0],a);
 });
}
test('freeing a moth in flight cancels recall permanently',()=>{
 const {tick,request,player,a}=simulation(25000);
 tick(.1);request(true);
 for(let i=0;i<320;i++)tick(1/60);
 assert.ok(!a.following&&course(player,a).d>20000);
});
test('double tap toggles the same turbo as Shift, without forcing a whale route',t=>{
 const nodes={},prior=globalThis.document;
 globalThis.document={getElementById:id=>nodes[id]??={firstElementChild:{style:{}},classList:{toggle(){},remove(){}},
   setPointerCapture(){},getBoundingClientRect:()=>({width:100,height:100,left:0,top:0})}};
 t.after(()=>{if(prior)globalThis.document=prior;else delete globalThis.document});
 let shields=0;
 const scout={giant:{rabbit:false},lon:0,lat:0,altitude:500,speed:0,turn:0,pitch:0,heading:0,bank:0};
 const state={scout},keys=new Set();
 controls(()=>{},()=>stickDoubleTap(state,{doubleTap:()=>shields++}),()=>false);
 const tap=timeStamp=>{
   const e={pointerType:'touch',pointerId:timeStamp,clientX:50,clientY:50,button:0,timeStamp,preventDefault(){}};
   nodes.mageStick.onpointerdown(e);
   nodes.mageStick.onpointerup({...e,timeStamp:timeStamp+40});
 };
 tap(1);assert.equal(boosted(scout,keys),false);tap(111);
 assert.equal(boosted(scout,keys),true);
 const input={x:0,y:0,boost:boosted(scout,keys)};
 pilotPin(state,input,{dead:false});
 assert.ok(!scout.approach&&!input.guided);
 for(let i=0;i<180;i++)rideMoth(scout,1/60,input,2,()=>0);
 assert.ok(scout.speed>309);
 tap(800);tap(940);assert.equal(boosted(scout,keys),false);
 keys.add('shift');assert.equal(boosted(scout,keys),true);
 keys.clear();assert.equal(boosted(scout,keys),false);
 assert.equal(shields,0);
 delete state.scout;tap(1600);tap(1700);assert.equal(shields,1);
});
test('tool belt slow motion does not extend the flute deadline',()=>{
 const {a,ctx,tick}=simulation(89000);
 ctx.recallDt=1/30;
 for(let i=0;i<150;i++)tick(.43/30);
 assert.equal(a.intent,'rest');
});
