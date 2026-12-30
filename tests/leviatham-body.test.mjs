import test from 'node:test';
import assert from 'node:assert/strict';
import {bodyOnly} from '../web/leviatham/geometry.js';
import {lightModel} from '../web/leviatham/islandView.js';
import {islandEnabled} from '../web/leviatham/island.js';
import {arsenal} from '../web/leviatham/battle.js';

test('the isolated Leviatham retains the living whale and closes the dorsal opening',async()=>{
 const body=bodyOnly();
 assert.equal(body.landscape.length,0);
 assert.ok(!body.city);
 assert.ok(body.groups.some(g=>g.name.endsWith('Lomo')&&g.end>g.start));
 const layers=new Set(body.batches.map(b=>b.layer));
 for(const layer of [1,2,4,10,12])assert.ok(layers.has(layer));
 assert.ok(!layers.has(6));
 assert.equal(arsenal.length,9);
 if(!islandEnabled)assert.equal((await lightModel()).count,body.count);
});
