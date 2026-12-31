import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {meadowBands,patchDetail,markPioneers,visibleRoots} from '../web/grass/visibility.js';
import {plantBuffer} from '../web/grass/plants.js';
import {CELL_SIZE,CHUNK_SIZE as S} from '../web/grass/grassGrid.js';
import {createGrassNoise} from '../web/grass/noise.js';
import {grassPlan} from '../web/grass/horizon.js';
import {placeWindow} from '../web/mage/visibility.js';

test('grass retains the same roots across all four densities in positive and negative cells',()=>{
  const noise=createGrassNoise();
  for(const [cx,cy] of [[0,0],[-90,89],[75,-84],[-1,-1]]){
    let previous;
    for(const [tier,sparse] of [[2,1],[1,1],[0,1],[0,2]]){
      const side=S/(4>>tier)+1;
      const values=plantBuffer({cx,cy,tier,sparse,heights:new Float64Array(side*side).fill(820)},noise);
      markPioneers(values,cx*S,cy*S,CELL_SIZE);
      const plants=[];
      for(let i=0;i<values.length;i+=11)plants.push([values[i],values[i+1],values[i+8],values[i+10]]);
      assert.ok(plants.length);
      if(previous)assert.deepEqual(plants,previous.filter(p=>p[3]<=(sparse===2?-1:tier)));
      previous=plants;
    }
  }
});

for(const mobile of [false,true]){
  const bands=meadowBands(mobile),reach=bands[3];
  const device=mobile?'mobile':'desktop';
  test(device+' preloads the orbit in all directions and beyond visible grass',()=>{
    for(const player of [{x:0,y:0},{x:-8,y:7},{x:19,y:15}]){
      const plan=zone=>grassPlan(player,{classify:()=>zone},mobile,S,reach);
      const all=plan('visible');
      assert.ok(reach>=136&&all.some(c=>c.d>reach+12));
      for(const zone of ['behind','hidden']){
        const keys=new Set(plan(zone).map(c=>c.key));
        for(const c of all)if(c.d<=96)assert.ok(keys.has(c.key));
      }
    }
  });
  test(device+' never unloads a visible corner when crossing a tile in either direction',()=>{
    let old;
    for(let i=0;i<=1600;i++){
      const d=Math.abs(800-i)/4;
      old=patchDetail(d,bands,old);
      const nearest=d-S*Math.SQRT1_2;
      if(old.tier<2)assert.ok(nearest>=bands[0]+4);
      if(old.tier<1)assert.ok(nearest>=bands[1]+4);
      if(old.sparse===2)assert.ok(nearest>=bands[2]+4);
    }
    for(let i=0;i<4;i++){
      const values=new Float32Array(11),out=new Float32Array(11);
      values[10]=2-i;
      const count=x=>visibleRoots(values,{x,y:0},reach,[],out,1,undefined,bands);
      assert.equal(count(bands[i]),11);
      assert.equal(count(bands[i]+2),0);
    }
  });
}

test('disabling the cutaway clears stale coverage but keeps camera focus aboard the whale',()=>{
  const C=createRequire(import.meta.url)('cesium');
  const body=new C.Cartesian4(0,0,3,4);
  const scene={foregroundFade:false,drawingBufferWidth:1280,drawingBufferHeight:720,
    camera:{viewMatrix:C.Matrix4.IDENTITY,frustum:{projectionMatrix:C.Matrix4.IDENTITY}},
    mageOcclusionBody:body,mageOcclusionPlane:new C.Cartesian4()};
  const state={deck:{focus:new C.Cartesian3(0,0,-12),frame:C.Matrix4.IDENTITY,arm:12,cameraHeight:4}};
  const u={mageWindow:new C.Cartesian4(),mageFloor:new C.Cartesian2()};
  placeWindow(C,scene,u,state,NaN,true);
  assert.equal(body.z,0);
  assert.equal(body.w,0);
  assert.ok(u.mageWindow.z>0&&u.mageWindow.w>0);
});
