import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {forestBit,tileOf,groveCells} from '../web/flora/woodland.js';
import {biomes} from '../web/flora/catalog.js';
import {decodeModels} from '../web/flora/habitat.js';
import {foliage,groveMesh} from '../web/flora/particles.js';
const read=name=>Uint8Array.from(gunzipSync(readFileSync(new URL('../web/flora/'+name+'.bin',import.meta.url))));
test('32 quadrants form a complete global binary canopy map',()=>{
  const maps=Array.from({length:32},(_,n)=>read('woods/'+n));
  for(const map of maps)assert.equal(map.length,4096*4096/8);
  const forest=(lon,lat)=>{
    const x=Math.floor((180+lon)*32768/360),y=Math.floor((90-lat)*16384/180);
    return forestBit(maps[tileOf(x,y)],x,y);
  };
  assert.equal(forest(-60.21,-2.6),1);
  assert.equal(forest(-124,0),0);
  assert.equal(forest(10,24),0);
  assert.equal(forest(13,-86),0);
  assert.equal(forestBit(new Uint8Array([129]),0,0),1);
  assert.equal(forestBit(new Uint8Array([129]),1,0),0);
  assert.equal(forestBit(new Uint8Array([129]),7,0),1);
});
test('groves are anchored to geographic coordinates at long zoom, including the antimeridian',()=>{
  const sample=lon=>Array.from(groveCells(lon,0,900,158));
  const a=sample(179.9999),b=sample(-179.9999);
  const keys=new Set(b.map(v=>v.lng+'/'+v.phi));
  assert.ok(a.filter(v=>keys.has(v.lng+'/'+v.phi)).length>a.length*.9);
  assert.deepEqual(new Set(a.map(v=>v.band)),new Set([0,1,2]));
  for(let i=0;i<3;i++)assert.equal(groveMesh(i).length%66,0);
});
test('voxel plants consist of solid blocks, retain bare wood and shed leaves separately',()=>{
  for(let group=1;group<=14;group++){
    const source=decodeModels(read(group).buffer);
    for(let k=0;k<20;k++){
      const i=k%10,s=biomes[group].species[i];
      const v=foliage(source[k],s,group*10+i,k>=10);
      assert.equal(v.length%33,0);
      assert.ok(v.every(Number.isFinite));
      assert.equal(v.length%396,0);
      let wood=0,leaves=0,drifting=0;
      for(let j=0;j<v.length;j+=396){
        const points=new Set();
        for(let m=j;m<j+396;m+=11){
          assert.ok(v[m+10]<=-1&&v[m+10]>=-2);
          points.add(v[m]+'/'+v[m+1]+'/'+v[m+2]);
        }
        assert.equal(points.size,8,s.name);
        if(v[j+6]===0)wood++;
        if(v[j+6]===1)leaves++;
        if(v[j+6]>2)drifting++;
      }
      assert.ok(leaves>0,s.name);
      if(i<5)assert.ok(wood>0,s.name);
      if(k<5)assert.ok(drifting>0,s.name);
      if(k<10)assert.ok(foliage(null,s,group*10+i,true).length<v.length,s.name);
    }
  }
});
