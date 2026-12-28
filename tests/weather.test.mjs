import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {atmosphere,surfaceAir} from '../web/weather/air.js';
import {surf} from '../web/weather/surf.js';
import {coastDistances} from '../web/shore.js';

const model=atmosphere([0,1,2].map(i=>readFileSync(new URL('../web/weather/gfs'+i+'.bin',import.meta.url))));
test('GFS cubre el globo sin costura y conserva la circulación alrededor de las Kuriles',()=>{
  for(const layer of [0,1,2]){
    for(const lat of [-90,-22,0,56,90]){
      assert.deepEqual(model.at(180,lat,layer),model.at(-180,lat,layer));
      assert.ok(Object.values(model.at(179.9,lat,layer)).every(Number.isFinite));
    }
  }
  assert.ok(model.at(150,46).pressure<990);
  assert.ok(model.at(145,46).v<0&&model.at(155,46).v>0);
  assert.ok(model.at(150,51).u<0&&model.at(150,41).u>0);
  assert.equal(model.at(10,8,1).pressure,700);
  assert.equal(model.at(10,8,2).pressure,300);
});
test('nubes y humedad viajan con el flujo y permanecen acotadas',()=>{
  const before=model.at(152,46);
  for(let i=0;i<4;i++)model.advance(600);
  const after=model.at(152,46);
  assert.notEqual(before.cloud,after.cloud);
  assert.notEqual(before.u,after.u);
  for(const g of model.layers)for(const cells of [g.cloud,g.rh])assert.ok(cells.every(v=>v>=0&&v<=100));
});
test('mar, altitud, latitud, bosque y ladera cambian el aire local',()=>{
  const a={...model.at(10,5),u:6,v:0,rh:50,z:0};
  const local=(lat=0,z=0,sea=0,sx=0,forest=false)=>surfaceAir(a,lat,z,sea,sx,0,forest,0);
  assert.ok(local(0,0,1).rh>local().rh);
  assert.ok(local(80).temp<local().temp);
  assert.equal(local().temp-local(0,1000).temp,6.5);
  assert.ok(local(0,1000).pressure<local().pressure);
  assert.ok(local(0,0,0,.3).w>0);
  assert.ok(local(0,0,0,0,true).speed<local().speed);
});

function beach(){
  const n=33,h=Float32Array.from({length:n*n},(_,i)=>i%n<16?0:.22+(i%n-16)*.11);
  return surf(h,coastDistances(h,n),n,3);
}
test('agua en reposo y conservación de volumen sin frontera abierta',()=>{
  const f=beach(),atRest=f.depth.slice(),sum=()=>f.depth.reduce((a,b)=>a+b);
  for(let i=0;i<40;i++)f.step(false);
  assert.deepEqual(f.depth,atRest);
  f.depth[8]+=.5;
  const total=sum();
  for(let i=0;i<250;i++)f.step(false);
  assert.ok(Math.abs(sum()-total)<.001);
  assert.ok(f.depth.every(v=>v>=0));
});
test('el viento cambia el oleaje y la resaca deja arena húmeda y espuma',()=>{
  const a=beach(),b=beach();
  a.setWind(()=>({u:10,v:2}),0,0);
  b.setWind(()=>({u:-10,v:-2}),0,0);
  let max=0,min=Infinity,foam=0;
  for(let i=0;i<380;i++){
    a.step();b.step();
    const level=a.depth[16*33+16];
    if(i>150){
      max=Math.max(max,level);min=Math.min(min,level);
      foam=Math.max(foam,...a.foam);
    }
  }
  assert.ok(max>.05&&min<max*.5,[max,min]);
  assert.ok(foam>.05);
  assert.ok(a.wet.some((v,i)=>a.bed[i]>=0&&v>.05&&a.depth[i]<.005));
  assert.ok(a.depth.every(v=>v>=0&&v<6));
  assert.notDeepEqual(a.east,b.east);
  const c=beach();
  c.restore(a,0,0);
  assert.equal(c.time,a.time);
  assert.deepEqual(c.foam,a.foam);
});

import {cloudTransport} from '../web/sky/transport.js';
test('A remote sea and all cloud layers evolve identically with or without an observer',()=>{
  const input=[0,1,2].map(i=>readFileSync(new URL('../web/weather/gfs'+i+'.bin',import.meta.url)));
  const a=atmosphere(input),b=atmosphere(input),left=cloudTransport(a),right=cloudTransport(b);
  const initial=a.offshore(-70,16);
  for(let j=0;j<4;j++){
    left.advance(15);right.advance(15);
    left.sample(-70,16);a.offshore(-70,16);
    right.sample(120+j,45);b.offshore(120+j,45);
    a.advance(600);
    b.accept({layers:a.layers.map(({u,v,rh,cloud})=>({u:u.slice(),v:v.slice(),rh:rh.slice(),cloud:cloud.slice()})),time:a.time});
  }
  left.advance(1);right.advance(1);
  assert.deepEqual(left.sample(-70,16),right.sample(-70,16));
  assert.ok(right.sample(-70,16).every(v=>Math.hypot(...v)>0));
  assert.deepEqual(a.offshore(-70,16),b.offshore(-70,16));
  const next=b.offshore(-70,16);
  assert.notEqual(initial.u*next.v,initial.v*next.u);
});
