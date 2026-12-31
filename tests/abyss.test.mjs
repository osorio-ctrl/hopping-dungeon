import test from 'node:test';
import assert from 'node:assert/strict';
import {zones} from '../web/leviatham/abyss/plan.js';
import {chamber,path,height,width} from '../web/leviatham/abyss/halls.js';
import {readFileSync} from 'node:fs';

for(const id of [11,3,5,13])test('Estudio de '+zones[id-1][0],()=>{
 const room=chamber(id);
 assert.equal(room.data.length%17,0);
 assert.ok(room.data.length>5000*17&&room.data.every(Number.isFinite));
 assert.equal(Number.isFinite(room.level),id===3||id===13);
 for(let z=-16;z<=28;z+=.125){
   const x=path(id,z);
   assert.ok(Number.isFinite(height(id,x,z)));
   assert.ok(Math.abs(path(id,z+.125)-x)<.1);
   assert.ok(room.obstacles.every(([a,b,r])=>Math.hypot(a-x,b-z)>r+.22));
 }
 assert.ok(width(id)>2);
});
test('La escena comparte la cámara, el personaje y el agua del juego',()=>{
 const read=p=>readFileSync(new URL('../web/'+p,import.meta.url),'utf8');
 const scene=read('leviatham/abyss/explore.js'),render=read('leviatham/abyss/engine.js');
 assert.doesNotMatch(scene+render,/getContext\(|requestAnimationFrame|onpointerdown|wanderer\(/);
 assert.match(render,/spillMesh\(/);
 assert.match(render,/spillFragment/);
 assert.match(read('app.js'),/interior\?interior.basin/);
 assert.deepEqual(zones[12][2],[4320,-390,64]);
});
