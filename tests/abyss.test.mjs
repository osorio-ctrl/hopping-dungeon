import test from 'node:test';
import assert from 'node:assert/strict';
import {zones,edges} from '../web/leviatham/abyss/plan.js';
import {chamber,path,height,width} from '../web/leviatham/abyss/halls.js';

test('Todas las salas están conectadas, con mallas y caminos transitables',()=>{
 const reached=new Set([1]);
 for(let i=0;i<zones.length;i++)for(const {a,b} of edges){
   if(reached.has(a)||reached.has(b)){reached.add(a);reached.add(b)}
 }
 assert.equal(reached.size,13);
 for(let id of reached){
   const room=chamber(id);
   assert.ok(room.data.length>17000&&room.data.every(Number.isFinite));
   assert.equal(room.data.length%17,0);
   assert.equal(room.lights.length%7,0);
   for(let z=-16;z<=30;z+=.125){
     const x=path(id,z);
     assert.ok(Number.isFinite(height(id,x,z)));
     assert.ok(Math.abs(path(id,z+.125)-x)<.1);
     const safe=[-.5,0,.5].some(m=>room.obstacles.every(([a,b,r])=>Math.hypot(a-x-m*width(id),b-z)>r+.24));
     assert.ok(safe,'Paso cerrado en '+id+' a '+z);
   }
 }
});
test('Los objetos se alcanzan desde el suelo y el corazón está bajo el lomo',()=>{
 for(const [id,x,z] of [[3,-3.12,9],[5,4.25,-3],[6,0,10],[11,-2.12,-4],[12,0,24],[13,path(13,18),18]]){
   const {obstacles}=chamber(id);
   assert.ok(Array.from({length:21},(_,i)=>x+(i-10)*.2).some(px=>
    Math.abs(px-path(id,z))<=width(id)-.24&&obstacles.every(([a,b,r])=>Math.hypot(a-px,b-z)>r+.24)));
 }
 assert.deepEqual(zones[12][2],[4320,-390,64]);
 assert.ok(chamber(13,{won:true}).data.length<chamber(13).data.length);
 assert.ok(chamber(3,{clock:true}).data.length>chamber(3).data.length);
});
