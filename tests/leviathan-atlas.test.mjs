import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bodyView,bearingTo,landmarks} from '../web/leviatham/atlas.js';
import {loadDorsal} from '../web/leviatham/wild.js';
import {build} from '../web/leviatham/geometry.js';
import {streetMap} from '../web/leviatham/footing.js';

test('Touch coordinates round-trip after zoom, pan or screen rotation',()=>{
 for(const [w,h] of [[325,640],[840,348],[108,108]])for(const scale of [1,4,20]){
   const view=bodyView(w,h,true,scale,{x:6000,z:320});
   for(const p of landmarks()){
     const q=view.point(...view.pixel(p));
     assert.ok(Math.hypot(q.x-p.x,q.z-p.z)<1e-6);
   }
 }
});

test('The highlighted lake actually opens into the cavity leading to the heart',async()=>{
 const data=await loadDorsal(path=>new Response(readFileSync('web/'+path)).body);
 const {chart}=streetMap(build(data));
 const [heart,lake]=landmarks();
 assert.ok(chart.open(lake.x,lake.z));
 const room=chart.interior(heart.x,heart.z);
 assert.ok(room.height<heart.y&&room.ceiling>heart.y);
 for(let i=0;i<=300;i++){
   const t=i/300;
   const r=chart.interior(heart.x+t*(lake.x-heart.x),heart.z+t*(lake.z-heart.z));
   assert.ok(r.height<0&&r.ceiling>0);
 }
});

test('Boarding guides to the lake, diving guides to the heart, returning uses the opening',()=>{
 const [heart,lake]=landmarks();
 const q={x:lake.x,y:lake.y,z:lake.z,inlet:true};
 assert.equal(bearingTo(q).next,lake);
 assert.equal(bearingTo(q,heart).cue,'Sumérgete');
 q.dive=8;q.y-=8;
 assert.equal(bearingTo(q).next,heart);
 assert.match(bearingTo(q).cue,/Desciende/);
 Object.assign(q,{inside:true,inlet:false,y:0});
 const target=bearingTo(q);
 assert.ok(target.dy<0&&target.horizontal>2900&&target.horizontal<3100);
 const back=bearingTo({...heart,inside:true},{id:'city'});
 assert.ok(back.via&&back.next===lake&&back.dy>0);
});
