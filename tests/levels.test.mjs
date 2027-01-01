import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {altitude,levelOf,lockDepth,clearance,tideClock} from '../web/leviatham/levels.js';
import {migration} from '../web/leviatham/migration.js';
import {migratingSpine} from '../web/leviatham/motion.js';
import {dorsal} from '../web/leviatham/voxelHull.js';
import {build} from '../web/leviatham/geometry.js';
import {loadDorsal} from '../web/leviatham/wild.js';
import {deckImmersion} from '../web/leviatham/footing.js';

const start=Date.UTC(2026,0,5)-64000;
test('the world, dorsal chart and interior are mutually exclusive',()=>{
 assert.equal(levelOf(),'earth');
 assert.equal(levelOf({flank:1}),'earth');
 assert.equal(levelOf({wall:{side:-1}}),'earth');
 assert.equal(levelOf({escort:{}}),'earth');
 assert.equal(levelOf({placed:true,submerged:true}),'back');
 assert.equal(levelOf({v7:{dorsal:true}}),'back');
 for(const v7 of [{hub:true},{route:{}},{room:{}}])assert.equal(levelOf({v7}),'inside');
});
test('migration advances while the lift stays dry, including reverse clock jumps',()=>{
 const read=tideClock(),dry=read(start+38000),dive=read(start+64000),end=read(start+90000);
 assert.ok(dry.port>800&&dive.port< -1500&&end.port>500);
 assert.notEqual(dry.pose.lon,end.pose.lon);
 assert.equal(read(start+64000).port,dive.port);
 const body={},q={x:7310,y:955,z:-920,v7:{hub:true}};
 deckImmersion(q,body,0,dive.port,1/60);
 assert.equal(q.waterColumn,0);
 delete q.v7;
 deckImmersion(q,body,0,dive.port,1/60);
 assert.equal(body.swimming,true);
 deckImmersion(q,body,0,end.port,1/60);
 assert.equal(body.swimming,false);
});
test('the coast moves across the whale, not all points cross at once',()=>{
 const p=migration(start+38000),s=migratingSpine()(p.beat,p.pitch,p);
 assert.ok(altitude(p,s,{x:1536,y:1320,z:1099})< -1200);
 assert.ok(altitude(p,s,{x:7310,y:955,z:-920})>800);
});
test('hysteresis keeps water out of the cabin, rejects a wet landing',()=>{
 assert.ok(lockDepth(-3,false)&&lockDepth(.05,true)&&lockDepth(undefined,false));
 assert.ok(!lockDepth(-.05,false)&&!lockDepth(.3,true));
 assert.ok(clearance(8,10,.05)<0);
 assert.equal(clearance(50,40,.05),50);
});
test('a worker survey rehydrates with the same water meshes and fine collision probes',async()=>{
 const model=build(await loadDorsal(async p=>new Blob([await readFile(new URL('../web/'+p,import.meta.url))]).stream()));
 const survey=dorsal(model,true);
 const clone=structuredClone({...model,city:{},floor:null,survey});
 const decoded=dorsal(clone),ref=dorsal(model);
 for(const [x,z] of [[7310,-934],[7310,-890],[7310,-339],[3160,1040],[6620,-228],[7600,370]])
   assert.deepEqual(decoded.groundAt(x,z),ref.groundAt(x,z));
 assert.equal(decoded.mesh.indices.length,ref.mesh.indices.length);
 assert.ok(clone.landscape.some(p=>decoded.sheetsByMesh.has(p.mesh)));
 assert.equal(clone.survey,undefined);
});
