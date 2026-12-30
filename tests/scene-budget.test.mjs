import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {batchMageJoints} from '../web/mage/joints.js';
import {grassPlan,traceHorizon} from '../web/grass/horizon.js';
import {terraceMesh,terraceAt,installTerraces} from '../web/terrain/voxel.js';
const C=createRequire(import.meta.url)('cesium');

test('mage palette uses all final node transforms once per animated update',()=>{
  let joints=[],calls=0;
  const graph={
    update(frame,animate){
      for(let i=0;i<200;i++){
        this.value=frame.tick+i;
        if(animate)this.updateJointMatrices();
      }
      return ++calls;
    },
    updateJointMatrices(){joints.push(this.value);}
  };
  const actor={_sceneGraph:graph},frame={mode:C.SceneMode.SCENE3D,tick:3};
  batchMageJoints(C,actor);
  batchMageJoints(C,actor);
  assert.equal(graph.update(frame,true),1);
  frame.tick++;
  graph.update(frame,false);
  graph.update(frame,true);
  assert.deepEqual(joints,[202,203]);
  actor._projectTo2D=true;
  graph.update({...frame,mode:C.SceneMode.SCENE2D},true);
  assert.equal(joints.length,2);
});

test('distant terraces reduce geometry and preserve original grid, skirts and lookups',async()=>{
  const tilingScheme=new C.GeographicTilingScheme();
  const level=14;
  const {x,y}=tilingScheme.positionToTileXY(C.Cartographic.fromDegrees(6.911,45.926),level);
  const rectangle=tilingScheme.tileXYToRectangle(x,y,level);
  const data=new C.HeightmapTerrainData({width:65,height:65,
    buffer:Float32Array.from({length:65*65},(_,k)=>125+k%65+Math.floor(k/65)*1.2)});
  const src=data._createMeshSync({tilingScheme,x,y,level});
  src.vertexCountWithoutSkirts=4225;
  src.indexCountWithoutSkirts=24576;
  const draw=terraceMesh(C,src,level);
  assert.equal(draw.voxelSide,16);
  assert.ok(draw.indices.length<src.indices.length/3);
  assert.ok(draw.indices.every(i=>i<draw.vertices.length/draw.encoding.stride));
  assert.deepEqual(draw.indices.slice(draw.indexCountWithoutSkirts),src.indices.slice(24576));
  for(let j=0;j<16;j++)for(let i=0;i<16;i++){
    const k=j*16+i;
    const position={longitude:rectangle.west+(i+.5)*rectangle.width/16,latitude:rectangle.north-(j+.5)*rectangle.height/16};
    const h=terraceAt({rectangle,data:{mesh:draw}},position);
    assert.equal(h,draw.voxelTops[k]);
    for(let n=0;n<6;n++)assert.ok(Math.abs(draw.encoding.decodeHeight(draw.vertices,draw.indices[k*6+n])-h)<.06);
  }
  const parent={upsample:async()=>({createMesh:async()=>src})};
  const provider={requestTileGeometry:async()=>parent};
  installTerraces(C,provider);
  const root=await provider.requestTileGeometry(0,0,13);
  const child=await root.upsample(tilingScheme,0,0,13,0,0,14);
  assert.equal((await child.createMesh({})).voxelSide,16);
  assert.equal(data._mesh,src);
});

test('local meadow plans skip distant cells and stop tracing beyond visible blades',()=>{
  const p={x:0,y:0,z:5};
  let furthest=0;
  const profile=traceHorizon(p,0,Math.PI/3,(_,y)=>{furthest=Math.max(furthest,y);return 0;},false,140);
  const near=grassPlan(p,profile,false,16,96);
  assert.ok(furthest<=140&&near.some(c=>c.d<16));
  assert.ok(near.every(c=>c.d<=118));
  assert.ok(near.length<grassPlan(p,profile,false).length/3);
});
