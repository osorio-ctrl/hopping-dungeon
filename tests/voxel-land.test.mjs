import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {terraceMesh,terraceAt} from '../web/terrain/voxel.js';
import {transmission} from '../web/flora/particles.js';
import {voxelStone,decodeScree,stoneTop} from '../web/rocks/scree.js';
const C=createRequire(import.meta.url)('cesium');

test('display terraces preserve source samples, height queries, skirts and the water line',()=>{
  const level=18,tilingScheme=new C.GeographicTilingScheme();
  const p=C.Cartographic.fromDegrees(6.911,45.926);
  const {x,y}=tilingScheme.positionToTileXY(p,level);
  const rectangle=tilingScheme.tileXYToRectangle(x,y,level);
  const data=new C.HeightmapTerrainData({width:65,height:65,
    buffer:Float32Array.from({length:65**2},(_,i)=>i%65*.31-.2+Math.floor(i/65)*.013)});
  const mesh=data._createMeshSync({tilingScheme,x,y,level});
  mesh.vertexCountWithoutSkirts=65**2;
  mesh.indexCountWithoutSkirts=6*64**2;
  const original=mesh.vertices.slice(),indices=mesh.indices.slice();
  const before=data.interpolateHeight(rectangle,p.longitude,p.latitude);
  assert.ok(terraceMesh(C,mesh,5).voxelTops);
  assert.ok(terraceMesh(C,mesh,10).voxelTops);
  const draw=terraceMesh(C,mesh,level);
  assert.equal(data._mesh,mesh);
  assert.deepEqual(mesh.vertices,original);
  assert.deepEqual(mesh.indices,indices);
  assert.equal(data.interpolateHeight(rectangle,p.longitude,p.latitude),before);
  assert.deepEqual(draw.indices.slice(draw.indexCountWithoutSkirts),indices.slice(6*64**2));
  assert.ok(draw.indices.every(i=>i<draw.vertices.length/draw.encoding.stride));
  assert.ok(draw.indexCountWithoutSkirts>6*64**2);
  assert.ok(Number.isNaN(draw.voxelTops[0]));
  assert.ok(Math.abs(terraceAt({rectangle,data:{mesh:draw}},p)-before)<.32);
  for(let q=0;q<4096;q++){
    const h=draw.voxelTops[q];
    if(q%64&&draw.encoding.quantization===C.TerrainQuantization.BITS12){
      const xy=i=>draw.vertices[draw.indices[i]*draw.encoding.stride];
      assert.equal(xy(6*q),xy(6*q-4));
      assert.equal(xy(6*q+1),xy(6*q-1));
    }
    if(!Number.isFinite(h))continue;
    for(let j=0;j<6;j++)assert.ok(Math.abs(draw.encoding.decodeHeight(draw.vertices,draw.indices[6*q+j])-h)<.025);
  }
});
test('rock contact surfaces use the same orthogonal geometry as rendering',()=>{
  const rocks=decodeScree(Uint8Array.from(readFileSync('web/rocks/scree.bin')).buffer);
  for(const stone of rocks){
    const v=voxelStone(stone);
    assert.ok(stoneTop(v,0,0)>.25);
    assert.equal(stoneTop(v,4,4),-Infinity);
    for(let i=0;i<v.length;i+=9)assert.ok([0,1,2].some(j=>v[i+j]===v[i+j+3]&&v[i+j]===v[i+j+6]));
  }
});
test('sparse leaves transmit more light and overlapping crowns attenuate it',()=>{
  const thin=transmission(.12),thick=transmission(.94);
  assert.ok(1>thin&&thin>thick&&thick>0);
  assert.ok(transmission(.12,2)<thin);
});
