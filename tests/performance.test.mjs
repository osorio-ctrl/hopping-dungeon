import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {indexTriangles,visibleStones} from '../web/instances.js';
import {heightSampler} from '../web/heights.js';
import {decodeScree} from '../web/rocks/scree.js';
import {foliage,groveMesh} from '../web/flora/particles.js';
import {biomes} from '../web/flora/catalog.js';
import {decodeModels} from '../web/flora/habitat.js';
import {patch,side} from '../web/weather/air.js';

test('indexed stones, crowns and leaf cards reproduce every attribute in draw order',()=>{
  function check(src,stride){
    const {vertices,indices}=indexTriangles(src,stride);
    assert.ok(vertices.length<src.length);
    const rebuilt=new Float32Array(src.length);
    for(let i=0;i<indices.length;i++){
      const a=indices[i]*stride;
      rebuilt.set(vertices.subarray(a,a+stride),i*stride);
    }
    assert.deepEqual(rebuilt,src);
  }
  const rocks=decodeScree(Uint8Array.from(readFileSync('web/rocks/scree.bin')).buffer);
  for(const mesh of rocks){
    check(mesh,3);
    for(let j=0;j<mesh.length;j+=3)assert.ok(Math.hypot(mesh[j],mesh[j+1],mesh[j+2])<3.5);
  }
  const src=decodeModels(Uint8Array.from(gunzipSync(readFileSync('web/flora/1.bin'))).buffer);
  for(const k of [0,5,10,15])check(foliage(src[k],biomes[1].species[k%10],10+k%10,k>=10),11);
  check(groveMesh(1),11);
  const large=Float32Array.from({length:65538},(_,i)=>i);
  const {indices}=indexTriangles(large,1);
  assert.ok(indices instanceof Uint32Array);
  assert.equal(indices.at(-1),65537);
});

test('rotating the view keeps intersecting stones and leaves collision data intact',()=>{
  const row=x=>[x,0,0,1,1,0,120,.2];
  const data=new Float32Array([-10,-1,10].flatMap(row)),original=data.slice(),out=new Float32Array(data.length);
  for(const x of [1,-1]){
    const n=visibleStones(data,[{x,y:0,z:0,w:0}],out);
    assert.equal(n,16);
    assert.deepEqual(out.slice(0,n),x===1?original.slice(8):original.slice(0,16));
    assert.deepEqual(data,original);
  }
});

test('local triangle picks equal full Cesium picks on sloped terrain and fall back at skirts',()=>{
  const C=createRequire(import.meta.url)('cesium');
  const tilingScheme=new C.GeographicTilingScheme();
  for(const level of [12,16,18]){
    const p=C.Cartographic.fromDegrees(6.911,45.926);
    const {x,y}=tilingScheme.positionToTileXY(p,level);
    const rectangle=tilingScheme.tileXYToRectangle(x,y,level);
    const terrainData=new C.HeightmapTerrainData({width:65,height:65,
      buffer:Float32Array.from({length:65**2},(_,i)=>600+i/55+9*Math.sin(i*.06))});
    const mesh=terrainData._createMeshSync({tilingScheme,x,y,level});
    // Cesium's worker sets gridWidth/gridHeight, the synchronous fixture does not.
    mesh.vertexCountWithoutSkirts=65**2;
    const data={mesh,renderedMesh:mesh,pick:C.GlobeSurfaceTile.prototype.pick};
    const tile={rectangle,level,data};
    let calls=0;
    const g={_surface:{_tileProvider:{tilingScheme},_levelZeroTiles:[tile]},
      getHeight(q){calls++;return C.Globe.prototype.getHeight.call(this,q)}};
    const sampler=heightSampler(C,g);
    for(const [u,v] of [[.27,.66],[.5,.5],[.972,.031],[.009,.751],[.00001,.99]]){
      const q=new C.Cartographic(rectangle.west+rectangle.width*u,rectangle.north-rectangle.height*v);
      const exact=C.Globe.prototype.getHeight.call(g,q);
      assert.ok(Number.isFinite(exact));
      assert.equal(sampler.get(q),exact);
    }
    assert.equal(calls,1);
  }
});

test('cached forecasts preserve gusts and spell changes and refresh when the model advances',()=>{
  const data=new Uint8Array(3600*1800*4);
  let wind=3,calls=0;
  const model={time:0,at(){calls++;return {u:1,v:2,w:0,temp:22+this.time,rh:70,z:120,pressure:900,cloud:10,turb:1}}};
  const make=()=>patch(data,()=>100,a=>{a.u+=wind});
  const air=make();
  air.update(6,46,100,0,model,0);
  wind=5;
  air.update(6,46,100,1750,model,2);
  assert.equal(calls,side**2);
  for(const lon of [6,6.001,6.001]){
    if(lon===6)model.time++;
    air.update(lon,46,100,2100,model,3);
    const fresh=make();
    fresh.update(lon,46,100,2100,model,3);
    assert.deepEqual(air.cells,fresh.cells);
  }
});

import {meadowView} from '../web/leviatham/streetView.js';
import {frameProfile} from '../web/frame-profile.js';
import {fly,shot} from '../web/mage/weapons.js';

test('Leviathan meadow culling is reversible and leaves roots untouched',()=>{
  const roots=new Float32Array(512*6);
  for(let i=0;i<512;i++)roots.set([i<256?-2000:2000,900,0,1,0,-1],i*6);
  const saved=roots.slice(),patch={roots,instances:512,revision:1,mesh:{points:new Float32Array([0,1,0,1,1,1,35,0,0,0,0])}};
  const view=meadowView(patch);
  assert.equal(view.update((x,y,z,r)=>x+r>0),true);
  assert.equal(view.count,256);
  assert.deepEqual(view.data.slice(0,256*6),saved.slice(256*6));
  assert.equal(view.update((x,y,z,r)=>x+r>0),false);
  assert.equal(view.update((x,y,z,r)=>x-r<0),true);
  assert.deepEqual(view.data.slice(0,256*6),saved.slice(0,256*6));
  assert.equal(view.update(null),true);assert.equal(view.count,512);
  assert.deepEqual(roots,saved);
});
test('phase timings report per-frame CPU wall time independently of the FPS meter',()=>{
  let t=0;const profile=frameProfile(()=>t);
  profile.begin();t=3;profile.mark('a');t=6;profile.end();
  profile.begin();t=8;profile.mark('a');t=10;profile.end();
  const q=profile.sample();
  assert.equal(q.frames,2);assert.deepEqual(q.phases.a,{meanMs:2.5,maxMs:3});
  assert.equal(q.phases.total.meanMs,5);assert.equal(profile.sample().frames,0);
});
test('eighteen arrows keep all collision substeps and stop on the contact sample',()=>{
  for(let j=0;j<18;j++){
    const a=shot([j*.2,0,4],[.3,1,.1],1);
    let checks=0,sample;
    fly(a,1/20,[3,1,0],(p,last,v)=>{assert.ok(Math.hypot(...p.map((x,i)=>x-last[i]))<.15);sample=p;return ++checks===6});
    assert.equal(checks,6);assert.equal(a.stuck,true);assert.deepEqual(a.p,sample);
  }
});
