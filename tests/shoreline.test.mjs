import {test} from 'node:test';
import assert from 'node:assert/strict';
import {coastDistances} from '../web/shore.js';
import {readFileSync} from 'node:fs';
import {lakePolygons} from '../web/anywater/lakes.js';
import {coastVector,surf,windSamples} from '../web/weather/surf.js';
import {checkOcean,oceanTiles} from '../web/terrain/dem.js';

test('las crestas se acercan a las dos orillas de un estrecho incluso con viento adverso',()=>{
  const n=129,h=Float32Array.from({length:n*n},(_,i)=>Math.abs(i%n-64)>24?1:0);
  const grid=coastDistances(h,n);
  const east=coastVector(grid,n,85,64),west=coastVector(grid,n,43,64);
  assert.ok(east.east>.99&&west.east<-.99);
  assert.equal(coastVector(grid,n,64,64),undefined);
  const f=surf(h,grid,n,3);
  f.setWind(()=>({u:10,v:0}),0,0);
  const row=64*n;
  let advance=false,returning=false;
  for(let i=0;i<100;i++){
    f.step();
    advance||=f.east[row+85]>1&&f.east[row+42]<-1;
    returning||=f.east[row+85]<-1&&f.east[row+42]>1;
  }
  assert.ok(advance&&returning);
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
  assert.equal(coastVector(grid,n,64,98).weight,0);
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

test('la resaca cruza la orilla hacia el mar y el frente retrocede en orden',()=>{
  const n=33,h=Float32Array.from({length:n*n},(_,i)=>i%n<16?0:.22+(i%n-16)*.11);
  const f=surf(h,coastDistances(h,n),n,3),offset=n*16;
  f.setWind(()=>({u:10,v:2}),0,0);
  const front=[],velocity=[];
  for(let i=0;i<510;i++){
    f.step();
    let last=0;
    for(let j=0;j<n;j++)if(f.depth[offset+j]>.08)last=j;
    front.push(last);velocity.push(f.east[offset+15]);
  }
  for(const start of [220,320,420]){
    const a=front.slice(start,start+88);
    const peak=a.indexOf(Math.max(...a)),trough=a.indexOf(Math.min(...a),peak);
    assert.ok(a[peak]>=18&&a[trough]<=15);
    assert.ok(peak<trough&&a.slice(peak,trough).includes(17)&&a.slice(peak,trough).includes(16));
    assert.ok(velocity.slice(start+peak,start+trough).some(v=>v<-.5));
  }
});

test('el desplazamiento de la ventana mantiene la fase en coordenadas compartidas',()=>{
  const n=65;
  function make(shift){
    const h=Float32Array.from({length:n*n},(_,i)=>i%n+shift<38?0:.25);
    return surf(h,coastDistances(h,n),n,3);
  }
  const a=make(0),b=make(10);
  for(let i=0;i<63;i++)a.step();
  b.restore(a,10,0);
  for(let i=0;i<12;i++){a.step();b.step();}
  for(let x=24;x<47;x++){
    assert.equal(a.depth[32*n+x],b.depth[32*n+x-10]);
    assert.equal(a.east[32*n+x],b.east[32*n+x-10]);
  }
});

test('los polígonos del atlas conservan islas y distinguen el lago Lemán de Córcega',()=>{
  const lakes=lakePolygons(readFileSync(new URL('../web/anywater/lakes.bin',import.meta.url)));
  assert.equal(lakes.length,1355);
  assert.ok(lakes.some(p=>p.rings.length>1));
  const candidates=(x,y)=>lakes.filter(p=>p.w<x&&p.e>x&&p.s<y&&p.n>y);
  assert.equal(candidates(6.5,46.45).length,1);
  assert.equal(candidates(9.1394,41.3883).length,0);
});
