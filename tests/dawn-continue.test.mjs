import test from 'node:test';
import assert from 'node:assert/strict';
import {installDawn} from '../web/dawn.js';

test('Continue and W release the portrait camera, including after settings and pause',t=>{
 const nodes=new Map(),events={};
 function element(){
   return {dataset:{},children:[],classList:{toggle(){}},hidden:true,
     getAttribute(){},setAttribute(){},removeAttribute(){},addEventListener(){},insertAdjacentHTML(){},
     append(...els){this.children.push(...els)},prepend(){},focus(){},getContext(){return {}},
     querySelector:()=>element()};
 }
 function get(id){
   if(!nodes.has(id))nodes.set(id,element());
   return nodes.get(id);
 }
 const globals={document:{getElementById:id=>id==='dawn'?null:get(id),createElement:element,body:element(),querySelector:()=>null},
   window:{addEventListener(name,fn){events[name]=fn}},location:{hash:''},
   ResizeObserver:class{observe(){}},setInterval(){}};
 for(const [key,value] of Object.entries(globals)){
   const old=globalThis[key];globalThis[key]=value;
   t.after(()=>{if(old===undefined)delete globalThis[key];else globalThis[key]=old});
 }
 for(const useKey of [false,true]){
   nodes.clear();
   const state={lon:7,lat:46},menu={open:false,show(on){this.open=on}};
   installDawn({state,menu,query:new URLSearchParams()});
   const ui=get('gameMenu').children.find(el=>el.id==='dawn');
   const click=action=>ui.onclick({target:{closest:()=>({dataset:{do:action}})}});
   assert.ok(menu.open&&state.portrait);
   click('settings');assert.ok(state.portrait);click('back');
   if(useKey)events.keydown({key:'w',target:{},preventDefault(){},stopImmediatePropagation(){}});
   else click('play');
   assert.ok(state.started&&!menu.open);
   assert.equal(state.portrait,false);
   get('menuButton').onclick();assert.ok(menu.open);
   click('play');assert.ok(!menu.open&&!state.portrait);
   assert.deepEqual([state.lon,state.lat],[7,46]);
 }
});
