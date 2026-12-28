import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {biomes} from '../web/flora/catalog.js';
import {habitat,candidates,density,decodeModels,fauna} from '../web/flora/habitat.js';

const read=(...names)=>Uint8Array.from(gunzipSync(Buffer.concat(names.map(n=>
  readFileSync(new URL('../web/flora/'+n+'.bin',import.meta.url)))))).buffer;
const at=habitat(read('ecoregions0','ecoregions1'),read('habitat0','habitat1'));

test('cross-check the biome, land cover, greenness and regional wildlife effort grids',()=>{
  const amazon=at(-60.21,-2.6);
  assert.equal(amazon.biome,1);
  assert.equal(amazon.cover,2);
  assert.equal(amazon.realm,'S');
  assert.match(fauna(1,amazon),/tucanes/);
  assert.doesNotMatch(fauna(1,{...amazon,realm:"F"}),/tucanes/);
  assert.ok(amazon.green>.7&&amazon.observations>0);
  assert.equal(at(6.911,45.926).biome,5);
  assert.equal(at(35,-2.4).biome,7);
  assert.equal(at(-112,33).biome,13);
  assert.deepEqual(at(-180,0),at(180,0));
  assert.equal(at(-124,0).biome,0);
  assert.equal(at(0,-89).biome,0);
});
test('no vegetation on ocean, ice, urban pixels or extreme peaks, tundra trees only at forest edge',()=>{
  const env=at(-60.21,-2.6);
  for(const tree of [true,false]){
    for(const cover of [0,13,15,255])assert.equal(density({...env,cover},tree,0,12),0);
    assert.equal(density(env,tree,0,0),0);
    assert.equal(density(env,tree,0,6000),0);
  }
  assert.equal(density({...env,cover:10,biome:11},true,67,10),0);
  assert.equal(density(env,true,46,3000),0);
});
test('Earth-anchored stands survive camera movement and include gaps, deadwood and different species',()=>{
  const forest=(lon)=>Array.from(candidates(lon,-2.6,true,158,at));
  const roots=forest(-60.21);
  assert.ok(roots.length>350&&roots.length<950);
  assert.deepEqual(new Set(roots.map(c=>c.condition)),new Set([0,1,2]));
  assert.deepEqual(new Set(roots.map(c=>c.id)),new Set([0,1,2]));
  const moved=forest(-60.2099);
  for(const c of roots.filter(x=>x.distance<130)){
    const other=moved.find(o=>o.lng===c.lng&&o.phi===c.phi);
    assert.deepEqual({...other,distance:c.distance},c);
  }
});
test('140 unique Python meshes include leaf motion, separate bark, flower or fruit and lower LODs',()=>{
  const names=new Set(),shapes=new Set();
  for(let id=1;id<=14;id++){
    const meshes=decodeModels(read(id)),spec=biomes[id].species;
    assert.equal(spec.length,10);
    for(let i=0;i<10;i++){
      const v=meshes[i],parts=new Set();
      assert.ok(v.length>meshes[i+10].length);
      assert.equal(v.length%21,0);
      assert.ok(v.every(Number.isFinite));
      names.add(spec[i].latin);
      shapes.add(v.filter((_,j)=>j%7<3).join());
      for(let k=6;k<v.length;k+=7)parts.add(v[k]);
      if(i<5)assert.ok(parts.has(0)&&parts.has(1)&&parts.has(3));
      if(spec[i].bud!=='-')assert.ok(parts.has(2),spec[i].name);
    }
  }
  assert.equal(names.size,140);
  assert.equal(shapes.size,140);
});
