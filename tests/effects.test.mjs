import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createGrassNoise} from '../web/grass/noise.js';
import {CELLS, CELL_SIZE, CHUNK_SIZE} from '../web/grass/grassGrid.js';
import {N, LOG_N, LENGTHS, jonswap} from '../web/anywater/fft.js';

test('el atlas original y el muestreo de Beyond conservan sus bytes',()=>{
  for(const [name,sha] of [
    ['grass-atlas.png','d36d50faf43a2ef5e86ff38545065abd4cea992d'],
    ['grassGrid.js','cdca4db2746d9eec777a261926070ad395895885']
  ]){
    const data=readFileSync(new URL('../web/grass/'+name,import.meta.url));
    const digest=createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');
    assert.equal(digest,sha);
  }
});

test('el viento es periódico y las tres densidades comparten cuadrícula',()=>{
  const {sample,hash}=createGrassNoise(187);
  assert.equal(CELLS*CELL_SIZE,CHUNK_SIZE);
  assert.equal(CELLS%4,0);
  for(let i=-10;i<10;i++){
    const x=i*.25;
    assert.equal(sample(x,x,1,4),sample(x-4,x+4,1,4));
    assert.ok(hash(i,5,31)>=0&&hash(i,5,31)<1);
  }
});

test('la transformada cubre las cuatro bandas de AnyWater y ambos espectros',()=>{
  assert.equal(2**LOG_N,N);
  assert.deepEqual(LENGTHS,[600,85,12,2.1]);
  const wind=jonswap(11,150),swell=jonswap(7,900);
  assert.ok(wind.alpha>swell.alpha&&swell.alpha>0);
  assert.ok(wind.peakOmega>swell.peakOmega&&swell.peakOmega>0);
});
