import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {PNG} from 'pngjs';
import {fromDegrees,toDegrees,sample,seed,pick,wrapX,WORLD_WIDTH} from '../web/world.js';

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
test('la posición de regreso corresponde al destino, incluso en los polos',()=>{
  for(const [lon,lat] of [[-43.25,-22.93],[12,90],[0,-90],[179.99,63],[-180,0]]){
    const {x,y}=fromDegrees(lon,lat);
    const result=toDegrees(x,y);
    close(result.lon,lon);close(result.lat,lat);
    assert.ok(Number.isFinite(sample(data,x,y).height));
  }
});
test('mismo terreno y decoración al cruzar el antimeridiano',()=>{
  assert.equal(wrapX(-1),WORLD_WIDTH-1);
  for(let y=0;y<7200;y+=61){
    assert.deepEqual(sample(data,-1,y),sample(data,WORLD_WIDTH-1,y));
    assert.equal(seed(-1,y,1),seed(WORLD_WIDTH-1,y,1));
  }
});
test('la costa inicial permite caminar y embarcar al sur',()=>{
  const {x,y}=fromDegrees(-43.25,-22.93);
  assert.equal(sample(data,x,y).id,1);
  assert.equal(sample(data,x,y+6).id,0);
});
test('altitud continental y profundidad oceánica conservan el signo',()=>{
  function height(lon,lat){
    const {x,y}=fromDegrees(lon,lat);
    return sample(data,x,y).height;
  }
  assert.ok(height(86.93,27.99)>4500);
  assert.ok(height(-150,0)<-2000);
});
test('la selección sobre el globo ignora el cielo y conserva la dirección',()=>{
  const camera={lon:0,lat:0,zoom:1,flat:false};
  assert.equal(pick(camera,0,0,800,600),null);
  close(pick(camera,400+.418*300,300,800,600).lon,30);
  close(pick(camera,400,300-.418*300,800,600).lat,30);
  const p=pick({...camera,lon:-43.25,lat:-22.93},400,300,800,600);
  close(p.lon,-43.25);close(p.lat,-22.93);
});
test('la proyección plana respeta límites y longitud circular',()=>{
  const camera={lon:170,lat:0,zoom:1,flat:true};
  assert.equal(pick(camera,400,20,800,600),null);
  const p=pick(camera,600,200,800,600);
  close(p.lon,-100);close(p.lat,45);
});
