import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {lambert93,fromLambert93,blendPatch,samplePatch} from './regional-height.js';
import {matchingRegions,regionsForMesh} from './regional-terrain.js';
import {decodeHeightGrid} from './chamonix/grid.js';
test('Lambert projection agrees with IGN footprint and round trips',()=>{
  const [x,y]=lambert93(6.91221815,45.93713209);
  assert.ok(Math.abs(x-1003000)<1);
  assert.ok(Math.abs(y-6545000)<1);
  const [lon,lat]=fromLambert93(x,y);
  assert.ok(Math.abs(lat-45.93713209)<1e-7);
  assert.ok(Math.abs(lon-6.91221815)<1e-7);
});
test('regional heights share an exact edge and fade into the globe',()=>{
  const patch={project:(x,y)=>[x,y],bbox:[0,0,3,3],width:3,height:3,fade:1,heights:Float32Array.from([25,27,25,28,30,28,25,27,25])};
  const a=blendPatch(new Float32Array(9).fill(10),[0,0,1.5,3],3,patch);
  const b=blendPatch(new Float32Array(9).fill(10),[1.5,0,3,3],3,patch);
  assert.deepEqual([a[2],a[5],a[8]],[b[0],b[3],b[6]]);
  assert.equal(a[5],30);
  assert.equal(b[5],10);
});
test('both region files cover their intended mountains and cap refinement',async()=>{
  for(const [id,path,loc,level,min] of [
    ['montenvers','chamonix',[6.909,45.922],17,1500],
    ['aconcagua','regions/aconcagua',[-70.011,-32.653],14,6300],
  ]){
    const root=new URL('./'+path+'/',import.meta.url);
    const meta=JSON.parse(await readFile(new URL('metadata.json',root),'utf8'));
    const raw=await readFile(new URL('elevation.bin',root));
    const heights=decodeHeightGrid(meta,raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
    assert.ok(samplePatch({...meta,heights,project:id==='montenvers'?lambert93:(x,y)=>[x,y],fade:.01},...loc).height>min);
    const box=[loc[0]-.001,loc[1]-.001,loc[0]+.001,loc[1]+.001];
    assert.equal(matchingRegions(box,level)[0].id,id);
    assert.equal(matchingRegions(box,level+1).length,0);
  }
});

test('guided Montenvers children use the same measured patch as their parent',()=>{
  const cut=[6.907,45.921,6.909,45.923];
  for(const level of [16,17,18]){
    assert.equal(regionsForMesh(cut,level,true)[0]?.id,'montenvers');
  }
  assert.deepEqual(regionsForMesh(cut,18,false),[]);
});
