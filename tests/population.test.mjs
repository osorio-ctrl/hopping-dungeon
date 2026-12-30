import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {catalog,displaySize,worldScale, fungi,species} from '../web/fauna/species.js';
import {decode} from '../web/fauna/rig.js';
import {cellAt,animal,migrateCell,seedCell,simulate,shift,vicinity,distance} from '../web/fauna/ecology.js';
import {canSpawn} from '../web/fauna/ranges.js';
import {openingGroup,populate} from '../web/fauna/population.js';

const utc=Date.UTC(2026,6,3,14);
const lookup=()=>({realm:'P',biome:5}),dry=()=>({water:false,h:2280});
const center={lon:-70,lat:16,heading:0},cell=cellAt(-70,16);
const water=()=>({water:true,h:0,depth:150});
const make=()=>seedCell(cell,lookup(),0,150,false,utc);

test('the model directory only contains the roster and non-animal scenery',()=>{
  const files=readdirSync('web/fauna/models').filter(n=>n.endsWith('.bin')).sort();
  const allowed=[...catalog.filter(s=>!s.procedural),...fungi].map(s=>s.id).concat('seaweed');
  assert.deepEqual(files,allowed.map(n=>n+'.bin').sort());
  for(const s of catalog)assert.equal(displaySize(s),worldScale*s.size);
  const old=gunzipSync(readFileSync('web/fauna/models/seaweed.bin'));
  assert.throws(()=>decode(Uint8Array.from(old).buffer,species.orca),/Invalid wildlife model/);
});
test('old saves lose retired animals and prey links without resetting surviving individuals',()=>{
  const c=make(),a=animal(species.orca,'o',cell,utc,.52,0);
  Object.assign(a,{huntId:'r',biting:true,action:'caza'});
  c.animals=[a,{id:'r',kind:'sardine-fish'},{id:'x',kind:'red-fox',dead:utc}];
  c.serial=100;c.deepSurvey=1;c.residents=1;
  const saved=migrateCell(structuredClone(c));
  assert.equal(saved.serial,100);assert.equal(saved.animals.length,1);
  assert.deepEqual(saved.animals[0],{...a,action:'explorar',biting:false,huntId:null});
  assert.deepEqual(migrateCell(structuredClone(saved)),saved);
  populate(saved,cell,lookup,water,150,utc);
  simulate([saved],cell,utc,.1,water,shift(cell,300,0));
  assert.ok(saved.animals.every(a=>catalog.includes(species[a.kind])));
  assert.ok(saved.animals.some(a=>a.id==='o'&&a.born===c.animals[0].born));
});
test('coastal schools use wet patches, persist on reload and leave depleted cells empty',()=>{
  const shore=p=>p.lon<=-69.9999?water():dry();
  const c=make();c.animals=[];
  populate(c,cell,lookup,shore,150,utc);
  openingGroup(c,center,lookup,shore,utc,()=>1);
  const arrivals=c.animals.filter(a=>a.herd.endsWith(':arrival'));
  assert.ok(arrivals.length&&arrivals.every(a=>distance(center,a)>30));
  assert.ok(c.animals.every(a=>shore(a).water&&species[a.kind].water));
  assert.equal(new Set(c.animals.map(a=>a.id)).size,c.animals.length);
  const saved=structuredClone(c);saved.animals=[];
  populate(saved,cell,lookup,shore,150,utc);
  openingGroup(saved,center,lookup,shore,utc,()=>1);
  assert.equal(saved.animals.length,0);
});
test('alpine terrain and lakes admit suitable birds only, all marine biomes use the viewer roster',()=>{
  for(const [lon,lat,g] of [[6.9,45.9,dry()],[20,47,{...water(),lake:true}],
    [120,15,{...water(),depth:32}],[-70,16,water()],[10,72,water()]]){
    let count=0,marine=0;
    for(const local of vicinity({lon,lat})){
      const c=seedCell(local,lookup(),g.h,g.depth??0,!!g.lake,utc);
      populate(c,local,lookup,()=>g,g.depth??0,utc);
      openingGroup(c,{...local,heading:0},lookup,()=>g,utc,()=>1);
      for(const a of c.animals){
        if(fungi.includes(species[a.kind]))continue;
        const s=species[a.kind];
        assert.ok(catalog.includes(s));count++;
        if(!s.habit)marine++;
        if(!g.water||g.lake){
          assert.equal(s.body,'bird',s.id);
          assert.ok(canSpawn(s,a,g),s.id);
          if(g.lake)assert.ok(s.surface&&(a.afloat||a.alt>0),s.id);
          else assert.ok(s.habitats.includes('alpine'),s.id);
        }
      }
    }
    assert.ok(count>0);
    assert.equal(marine>0,g.water&&!g.lake);
  }
});
