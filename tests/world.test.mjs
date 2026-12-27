import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {PNG} from 'pngjs';
import {MIN,MAX,wrap,sample,cameraPitch,distanceAt,zoomAt} from '../web/world.js';

const files=name=>readFileSync(new URL('../web/maps/'+name,import.meta.url));
const atlas=JSON.parse(files('atlas.json'));
const {data}=PNG.sync.read(files('terrain.png'));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,[a,b].join(' ≠ '));
test('texturas de cobertura mundial y huellas',()=>{
  for(const key of ['surface','terrain']){
    const image=files(key+'.png');
    assert.equal(createHash('sha256').update(image).digest('hex'),atlas[key]);
    assert.equal(image.readUInt32BE(16),3600);
    assert.equal(image.readUInt32BE(20),1800);
  }
  const totals=Array(7).fill(0);
  for(let i=2;i<data.length;i+=4)totals[data[i]]++;
  assert.deepEqual(totals,atlas.totals);
  assert.equal(totals.reduce((a,b)=>a+b),6480000);
});
import {sampleBase,baseGrid} from '../web/terrain/local.js';
import {destination} from '../web/terrain/terrain-stream.js';
import {mercator} from '../web/terrain/dem.js';

test('el zoom logarítmico es continuo, reversible y mantiene la inclinación local',()=>{
  let prev=0,angle=24;
  for(let i=0;i<=1000;i++){
    const range=distanceAt(i/1000),pitch=cameraPitch(range,24);
    close(zoomAt(range),i/1000);
    assert.ok(range>prev&&pitch>=angle&&pitch-angle<.25);
    angle=pitch;prev=range;
  }
  close(distanceAt(-1),MIN);close(distanceAt(2),MAX);
  close(cameraPitch(MIN,24),24);close(angle,89.99);
});
test('el recorrido cruza el antimeridiano sin saltos en la elevación',()=>{
  const [lon,lat]=destination(179.999,0,Math.PI/2,300);
  assert.ok(lon< -179.99&&lon>=-180);close(lat,0);
  for(let phi=-90;phi<=90;phi++){
    assert.deepEqual(sample(data,-180,phi),sample(data,180,phi));
    close(sampleBase(data,180,phi),sampleBase(data,-180,phi));
  }
  close(wrap(lon+360),lon);
});
test('las mallas ETOPO adyacentes comparten vértices y preservan el signo',()=>{
  const a=baseGrid(data,[-180,-90,0,90],65),b=baseGrid(data,[0,-90,180,90],65);
  for(let i=0;i<65;i++){
    close(a[i*65+64],b[i*65]);close(a[i*65],b[i*65+64]);
  }
  assert.ok(sample(data,86.93,27.99).height>4500);
  assert.ok(sample(data,-150,0).height< -2000);
});
function tiles(name){
  const bytes=readFileSync(new URL('../web/terrain/'+name+'.bin',import.meta.url)),keys=new Set();
  for(let i=0;i<bytes.length;){
    const key=[bytes[i],bytes.readUInt16LE(i+1),bytes.readUInt16LE(i+3)].join('/');
    assert.ok(!keys.has(key));keys.add(key);
    const size=bytes.readUInt32LE(i+5);i+=9;
    const image=PNG.sync.read(bytes.subarray(i,i+size));
    assert.equal(image.width,256);assert.equal(image.height,256);
    i+=size;
  }
  return keys;
}
test('el paquete orbital cubre el mundo completo en los niveles 0 a 3',()=>{
  const keys=tiles('global');
  for(let z=0;z<=3;z++)for(let x=0;x<2**z;x++)for(let y=0;y<2**z;y++)
    assert.ok(keys.has([z,x,y].join('/')));
});
test('hay mosaicos Terrarium locales para los tres descensos en cada resolución',()=>{
  const keys=tiles('local');
  for(const [lon,lat] of [[6.911,45.926],[-70.011,-32.653],[-43.25,-22.93]]){
    for(let z=4;z<=12;z++){
      const [x,y]=mercator(lon,lat,z).map(v=>Math.floor((v+.5)/256));
      const key=[z,x,y].join('/');
      assert.ok(keys.has(key),key);
    }
  }
});
