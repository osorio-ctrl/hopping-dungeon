import test from 'node:test';
import assert from 'node:assert/strict';
import {PNG} from 'pngjs';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {depthAt,buoyancy,swimTarget,visibleGroups} from '../web/anywater/depth.js';
import {reefAt,reefModels} from '../web/anywater/bed.js';
import {species} from '../web/fauna/species.js';
import {animal,cellAt,seedCell,simulate,shift,distance} from '../web/fauna/ecology.js';
import {contacts,strike} from '../web/fauna/physics.js';
import {decode} from '../web/fauna/rig.js';
const data=PNG.sync.read(readFileSync('web/maps/terrain.png')).data;
const reef={lon:-38.6,lat:-3.5},sea={lon:-70,lat:16};
const cell=cellAt(reef.lon,reef.lat),utc=Date.UTC(2026,6,2,12);
const water=()=>({water:true,h:0,depth:18});
test('coast, shelf and open water use the same continuous bathymetry',()=>{
  const shallow=depthAt(data,reef,false,{shoreDistance:()=>2}),shelf=depthAt(data,reef);
  assert.ok(shallow<1&&shelf>10&&depthAt(data,sea)>100);
  assert.ok(Math.abs(depthAt(data,shift(reef,0,.1))-shelf)<.1);
  assert.ok(depthAt(data,reef,true)<11);
});
test('diving has clearance, active ascent, idle flotation and dry reset',()=>{
  const b={swimming:true,speed:0};
  function advance(axis,n){for(let i=0;i<n;i++)buoyancy(b,axis,14,1/60);}
  advance(1,300);assert.equal(b.depth,12.5);
  advance(-1,60);assert.ok(b.depth<10);
  advance(0,800);assert.equal(b.depth,0);
  advance(1,90);b.swimming=false;advance(0,1);
  assert.equal(b.depth,0);assert.equal(b.sink,0);
});
test('sharks dive, whales surface, stars and octopuses track the bottom',()=>{
  for(const id of ['great-white-shark','orca','sea-star','common-octopus']){
    const s=species[id],a=animal(s,'test',reef,utc,.73,1);
    const samples=Array.from({length:900},()=>-swimTarget(a,s,30,.1));
    assert.ok(samples.every(x=>x>=0&&x<=30));
    if(s.body==='star'||s.body==='octopus')assert.ok(Math.min(...samples)>29);
    else if(s.body==='fish')assert.ok(Math.max(...samples)>16&&Math.min(...samples)>2);
    else assert.ok(Math.max(...samples)>18&&Math.min(...samples)<1);
  }
});
test('a walrus dives after entering the water while a stunned shark sinks',()=>{
  const c=seedCell(cell,{realm:'X',biome:0},0,20,false,utc);
  const a=animal(species.walrus,'a',cell,utc,.5,0);
  a.alt=0;a.home=shift(a,10,0);c.animals=[a];
  simulate([c],cell,utc,.12,water,shift(cell,100,0));
  assert.ok(distance(a,cell)>0&&a.alt<0);
  const b=animal(species['great-white-shark'],'b',cell,utc,.42,0);
  b.alt=-8;strike(b,0,0,0,1,utc);
  for(let i=0;i<60;i++)contacts([b],cell,shift(cell,100,0),1/60,utc,water,{sources:[],walls:[],cell:()=>({})});
  assert.ok(b.alt< -8&&b.alt>=-18);
});
test('reef models have usable textures and seabed placement remains stable',()=>{
  const shore={shoreDistance:()=>22};
  assert.deepEqual(Object.keys(reefModels),['seaweed']);
  const items=reefAt(data,reef,false,shore);
  assert.deepEqual(reefAt(data,reef,false,shore),items);
  assert.ok(items.length>100&&items.every(a=>Math.abs(a.alt+depthAt(data,a,false,shore))<.001));
  for(const id of Object.keys(reefModels)){
    const m=decode(Uint8Array.from(gunzipSync(readFileSync('web/fauna/models/'+id+'.bin'))).buffer,{id,body:'fixed'});
    assert.ok(m.height>0&&m.levels[0].vertices.every(Number.isFinite));
    assert.equal(Buffer.from(m.texture.slice(8,12)).toString(),'WEBP');
  }
});
test('visible wildlife budgets limit crowds without deleting the population',()=>{
  const rows=Array.from({length:300},(_,i)=>({length:i/2,a:{kind:'kind'+i%12},s:species.clownfish}));
  for(const mobile of [false,true]){
    const picked=visibleGroups(rows,mobile);
    assert.equal(picked.length,mobile?18:32);
    assert.equal(picked.filter(a=>a.length<32).length,mobile?5:8);
  }
  assert.equal(rows.length,300);
});

import {populate} from '../web/fauna/population.js';
test('open sea has swimmers but no old coral actors or shallow vegetation',()=>{
  const bottom=depthAt(data,sea);
  assert.ok(bottom>120);
  const items=reefAt(data,sea);
  assert.deepEqual(items,[]);
  const center=cellAt(sea.lon,sea.lat),env=()=>({realm:'X',biome:0});
  const g=p=>({water:true,h:0,depth:depthAt(data,p)});
  const c=seedCell(center,env(),0,4300,false,utc);
  populate(c,center,env,g,4300,utc);
  assert.ok(c.animals.length>0);
  const before=structuredClone(c.animals);
  for(let i=0;i<20;i++)simulate([c],sea,utc,.1,g,shift(sea,300,0));
  assert.ok(c.animals.some(a=>a.alt<0&&distance(a,before.find(b=>b.id===a.id))>1));
  assert.ok(c.animals.every(a=>a.alt>=-g(a).depth-.5));
  c.animals=[];populate(c,center,env,g,4300,utc);
  assert.equal(c.animals.length,0);
});
