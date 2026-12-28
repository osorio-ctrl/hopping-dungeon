import {test} from 'node:test';
import assert from 'node:assert/strict';
import {coastDistances} from '../web/shore.js';
import {onshore} from '../web/anywater/ocean.js';
import {coastVector,surf,windSamples} from '../web/weather/surf.js';
import {checkOcean,oceanTiles} from '../web/terrain/dem.js';

test('las crestas se acercan a las dos orillas de un estrecho incluso con viento adverso',()=>{
  const n=129,h=Float32Array.from({length:n*n},(_,i)=>Math.abs(i%n-64)>24?1:0);
  const grid=coastDistances(h,n);
  const east=coastVector(grid,n,85,64),west=coastVector(grid,n,43,64);
  assert.ok(onshore({u:-10,v:0},east)[0]>.99);
  assert.ok(onshore({u:10,v:0},west)[0]<-.99);
  const channel=coastVector(grid,n,64,64);
  assert.deepEqual(onshore({u:3,v:7},channel),[3,7]);
});

test('la orientación local sigue una isla y devuelve el control al viento a 72 m',()=>{
  const n=129,h=Float32Array.from({length:n*n},(_,i)=>Math.hypot(i%n-64,Math.floor(i/n)-64)<8?3:0);
  const grid=coastDistances(h,n);
  for(const [x,y] of [[0,1],[0,-1],[1,0],[-1,0],[-1,1]]){
    const a=coastVector(grid,n,64+10*x,64+10*y);
    assert.ok(a.weight===1&&a.east*x+a.north*y<-.95);
  }
  const partial=coastVector(grid,n,64,86);
  assert.ok(partial.weight>0&&partial.weight<1);
  assert.deepEqual(onshore({u:4,v:7},coastVector(grid,n,64,98)),[4,7]);
});

test('la simulación por mensajes conserva profundidad, retorno y espuma',()=>{
  const n=33,h=Float32Array.from({length:n*n},(_,i)=>i%n<16?0:.3);
  const d=coastDistances(h,n),a=surf(h,d,n,3),b=surf(h,d,n,3);
  const wind=(x,y)=>({u:x/10,v:y/5});
  a.setWind(wind,5,-4);b.setSamples(windSamples(n,3,wind,5,-4));
  for(let i=0;i<90;i++){a.step();b.step();}
  assert.deepEqual(a.encode(),b.encode());
  assert.ok(a.encode().some((v,i)=>i%4===0&&v>0&&v<255));
});

test('solo se descartan alturas emergidas de las fuentes marinas verificadas',()=>{
  for(const key of oceanTiles)
    assert.deepEqual([...checkOcean(key,Float32Array.of(-32,0,375,1365))],[-32,0,0,0]);
  for(const key of ['8/254/156','9/509/314','10/1019/627','11/2040/1254','12/4080/2508'])
    assert.deepEqual([...checkOcean(key,Float32Array.of(1,120))],[1,120]);
});
