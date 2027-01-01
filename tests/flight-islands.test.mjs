import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {survey} from '../web/leviatham/v7/survey.js';
import {session} from '../web/leviatham/v7/runtime.js';
import {destination,terrainPlan} from '../web/terrain/terrain-stream.js';
import {tileAt} from '../web/terrain/dem.js';
import {flightStrokes} from '../web/mage/turbo-trail.js';
import {syncPilotedMoth} from '../web/moth/range.js';

test('the fast corridor follows travel across the date line and respects both budgets',()=>{
 const view={lon:179.997,lat:0,height:510,heading:0,travel:Math.PI/2,speed:310};
 for(const mobile of [false,true]){
   const tiles=terrainPlan(view,mobile);
   assert.ok(tiles.length<=(mobile?20:30));
   assert.equal(new Set(tiles.map(t=>t.key)).size,tiles.length);
   for(const seconds of [1,2,4,mobile?5:8]){
     const [x,y]=tileAt(...destination(view.lon,view.lat,view.travel,view.speed*seconds),16);
     assert.ok(tiles.some(t=>t.x===x&&t.y===y&&t.level===16),seconds+' s');
   }
 }
});

test('a moth skimming a slope stays open, then stops drawing speed strokes on landing',()=>{
 const b={age:1300,genes:1,clock:0,time:0,phase:0};
 const a={giant:b,walking:false,moving:true,flightFraction:0,speed:126};
 const cruise=flightStrokes(a,.016);
 a.speed=310;
 assert.ok(flightStrokes(a,.016)>cruise);
 syncPilotedMoth(b,a,.016);assert.equal(b.air,1);
 a.landing=true;
 syncPilotedMoth(b,a,.016);assert.equal(b.air,0);
 assert.equal(flightStrokes(a,.016),0);
});

const data=await survey(readFileSync(new URL('../web/leviatham/v7/atlas.html',import.meta.url),'utf8'));
test('the source islands support all plots and platforms without filling the sea',()=>{
 const {has,sea}=data.chart.islands;
 for(const p of data.plots)assert.ok(has(...p.center,Math.round(p.floor/8)*8),p.id);
 for(const {p:[x,y,z]} of data.rail.stops.values()){
   for(const u of [-20,0,20])for(const v of [-10,0,10])assert.ok(has(x+u,z+v,Math.round(y/8)*8));
 }
 assert.equal(sea,-592);
 for(const p of data.plots)if(p.floor<sea){
   for(const [x,z] of [p.center,...p.foot])assert.ok(data.wet.has(Math.floor(x/16)*4096+Math.floor(z/16)),p.id);
 }
 let channels=0;
 for(const id of data.wet){
   const i=Math.round(id/4096);
   if(!has(i*16+8,(id-i*4096)*16+8,-384))channels++;
 }
 assert.ok(channels>20000);
});

test('all four marine termini sit below the mapped water surface',()=>{
 const marine=data.city.towns.filter(t=>t.environment==='mar');
 assert.equal(marine.length,4);
 const deck={placed:true,x:7296,y:951,z:-400,travel:0};
 const state={deck,heading:0,range:13,tilt:38};
 session(data).start(state,'plaza');
 for(let k=37;k<=40;k++){
   deck.v7.goto('acceso-'+k);
   const t=data.chart.sample(deck.x,deck.z);
   assert.ok(data.chart.land(deck.x,deck.z));
   assert.equal(t.level,data.atlas.layers.water);
   assert.ok(t.level>t.height+25);
 }
});
