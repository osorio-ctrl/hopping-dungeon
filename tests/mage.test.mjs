import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decode} from '../web/mage/skin.js';
import {labels} from '../web/mage/clips.js';

const bytes=readFileSync(new URL('../web/mage/maga.glb',import.meta.url));
const {data,bones,clips,sample}=decode(bytes);
test('La maga usa una sola piel y todos los controles tienen su clip',()=>{
  assert.equal(data.skins.length,1);
  assert.equal(bones.length,34);
  assert.equal(Object.keys(clips).length,12);
  assert.deepEqual(Object.keys(clips),Object.keys(labels));
  for(const m of data.meshes){
    const {attributes}=m.primitives[0];
    assert.ok('JOINTS_0' in attributes && 'WEIGHTS_0' in attributes);
  }
});
test('Cada ciclo mueve la figura y vuelve al inicio sin saltos',()=>{
  const signatures=new Set();
  for(const [name,{duration}] of Object.entries(clips)){
    const first=sample(name,0).slice();
    let delta=0;
    for(let i=1;i<=duration*24;i++){
      const frame=sample(name,i/(24*duration));
      assert.ok(frame.every(Number.isFinite),name);
      for(let j=0;j<16*23;j++)delta=Math.max(delta,Math.abs(first[j]-frame[j]));
    }
    assert.ok(delta>.01,name);
    const last=sample(name,1);
    assert.ok(first.every((x,i)=>Math.abs(x-last[i])<.0001),name);
    signatures.add(sample(name,.43).slice(0,23*16).join(','));
  }
  assert.equal(signatures.size,12);
});
test('El visor puede saltar entre clips sin heredar la postura anterior',()=>{
  for(const name of Object.keys(labels)){
    const before=sample(name,.5).slice();
    sample('Swim',.2);sample('Spell',.5);sample('Shield',.4);
    assert.deepEqual(sample(name,.5),before,name);
  }
});
