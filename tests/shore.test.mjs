import test from 'node:test';
import assert from 'node:assert/strict';
import {coastDistances,shoreSource} from '../web/shore.js';
import {groundSource,coverSource} from '../web/grass/ground.js';
import {waterSource} from '../web/anywater/surface.js';
import {landPixels} from '../web/land.js';

test('el terreno seco recibe color aunque la celda geográfica sea oceánica',()=>{
  const data=new Uint8Array([0,0,0,255,0,0,3,255]);
  const source=new Uint8ClampedArray([0,150,230,255,218,180,90,255]);
  const pixel=landPixels(source,data,2,1);
  assert.ok(pixel[1]>pixel[2]);
  assert.equal(pixel[7],0);
  assert.equal(data[2],0);
});

test('el campo distingue las dos orillas sin modificar las alturas',()=>{
  const heights=Float32Array.from({length:49},(_,i)=>i%7<3?0:24);
  const reference=heights.slice();
  const grid=coastDistances(heights,7);
  assert.deepEqual(heights,reference);
  assert.deepEqual([...grid.slice(0,4)],[30,0,30,255]);
  assert.deepEqual([...grid.slice(12,16)],[0,10,0,255]);
  assert.deepEqual([...grid.slice(24,28)],[0,40,30,255]);
  const beach=coastDistances(heights.map(h=>h/24),7);
  assert.ok(beach.every((v,i)=>i%4!==2||v===255));
});

test('el mar abierto y la tierra firme carecen de línea de espuma',()=>{
  for(const h of [0,24]){
    const grid=coastDistances(new Float32Array(49).fill(h),7);
    assert.ok(grid.every((v,i)=>i%4===(h?0:1)?v===0:v===255));
  }
});

test('Cesium 1.127 mantiene activo el material en mallas sin normales',()=>{
  // Globe.js checks these strings anywhere in the source, including comments.
  assert.doesNotMatch(groundSource+coverSource+shoreSource+waterSource,/normalEC|slope/);
});
