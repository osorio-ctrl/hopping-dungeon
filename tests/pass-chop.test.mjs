import test from 'node:test';
import assert from 'node:assert/strict';
import {chop,carve,section,splitWood} from '../web/combat/carve.js';
import {mountainPass,passDisplay} from '../web/leviatham/pass.js';
import {deflect} from '../web/leviatham/collision.js';
import {reconstruct} from '../web/combat/injury.js';

test('consecutive bites move the cut face back and leave a split trunk',()=>{
  const tree=[[0,0,.5,.08,.08,1,0,0,0,1]];
  let rest=tree,band;
  for(let i=0;i<3;i++){
    const box=rest.find(b=>Math.abs(b[2]-.1)<b[5]*.5);
    const bite=chop(rest,{box,at:[box[0]+box[3]*.5,0,.1+i*.008]},10,[.3,0,.1],band);
    band=bite.z;
    const next=carve(rest,bite.cut);
    assert.ok(section(next,band)<section(rest,band));
    rest=next;
  }
  assert.equal(section(rest,band),0);
  const parts=splitWood(rest,band);
  assert.ok(parts.trunk.length&&parts.stump.length);
});
test('reconstruction draws the original cell before returning it to the skin',()=>{
  const cell={id:31},f={grid:{cells:new Map([[31,cell]])}};
  const w={credit:0,queue:[31],heart:true,rate:10,rebuilding:true,delay:0};
  let count=0;
  const check=(c,t)=>{assert.equal(c,cell);assert.ok(t>0&&t<1);count++};
  reconstruct(f,w,check);
  w.heart=false;reconstruct(f,w,check);
  assert.equal(count,1);
});
test('blocked contacts agree on an escape direction across hull segments',()=>{
  const demo=mountainPass(),p={},arena={};
  demo.approach(p,3,true);
  for(const turn of [-1,1]){
    const hit={brake:.73,blocked:true,turn,z:3800,q:p};
    deflect(arena,p,hit);
    demo.report(hit,-200);
    assert.equal(arena.run.impact.turn,-1);
  }
  assert.equal(demo.blocked,2);
  demo.inspect=true;
  assert.ok(demo.camera(p,1.8).altitude>demo.site.z);
});

test('mountain trial reveals the cut after contact and exposes replay and exit without navigation',t=>{
 const previous=globalThis.document;
 t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document});
 let node,action;
 globalThis.document={
   body:{append(child){node=child}},
   createElement:()=>({style:{},children:[],append(...items){this.children.push(...items)},remove(){node=null}})
 };
 const update=passDisplay(()=>action='repeat',()=>action='exit');
 const boss={pass:mountainPass(),pose:{speed:1080,vertical:0},arena:{}};
 update(boss);
 const [,inspect,replay,exit]=node.children;
 assert.equal(inspect.hidden,true);
 boss.pass.report({z:2900},-80);
 update(boss);
 assert.equal(inspect.hidden,false);
 inspect.onclick();
 assert.equal(boss.pass.inspect,true);
 replay.onclick();
 assert.equal(action,'repeat');
 exit.onclick();
 assert.equal(action,'exit');
 boss.pass=null;update(boss);
 assert.equal(node,null);
});
