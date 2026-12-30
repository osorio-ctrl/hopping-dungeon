import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from '../web/leviatham/geometry.js';
import {loadDorsal} from '../web/leviatham/dorsal.js';
import {arsenal} from '../web/leviatham/battle.js';

test('archived chart retains the detailed city, living whale and nine attacks',async()=>{
 const body=build(await loadDorsal(path=>new Response(readFileSync('web/'+path)).body));
 assert.equal(body.source,'AccuCities TQ3280');
 assert.ok(body.city.blocks.plots.length>0);
 assert.ok(body.landscape.some(p=>p.name==='falls'));
 const layers=new Set(body.batches.map(b=>b.layer));
 for(const layer of [1,2,4,6,10,12])assert.ok(layers.has(layer));
 assert.equal(new Set(arsenal.map(a=>a[0])).size,9);
 for(const path of ['web/leviatham/world.js','web/leviatham/viewer.js']){
   const src=readFileSync(path,'utf8');
   assert.match(src,/loadDorsal\(\)/);
   assert.doesNotMatch(src,/lightModel|bodyOnly|software\.js/);
 }
 assert.doesNotMatch(readFileSync('web/app.js','utf8'),/lightWorld/);
});
