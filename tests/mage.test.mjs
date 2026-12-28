import {createRequire} from 'node:module';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decode} from '../web/mage/skin.js';
import {labels} from '../web/mage/clips.js';

const bytes=readFileSync(new URL('../web/mage/maga.glb',import.meta.url));
const {data,bones,clips,sample}=decode(bytes);
test('La maga usa una sola piel y todos los controles tienen su clip',()=>{
  assert.equal(data.skins.length,1);
  assert.equal(bones.length,41);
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
test('Pesos normalizados, sin vértices huérfanos y con dos influencias como máximo',()=>{
  const read=i=>{const v=data.bufferViews[data.accessors[i].bufferView];return bytes.subarray(28+bytes.readUInt32LE(12)+v.byteOffset,28+bytes.readUInt32LE(12)+v.byteOffset+v.byteLength)};
  for(const mesh of data.meshes){
    const q=mesh.primitives[0].attributes,w=read(q.WEIGHTS_0),j=read(q.JOINTS_0);
    assert.equal(w.length,4*data.accessors[q.POSITION].count);
    for(let k=0;k<w.length;k+=4){
      assert.ok(w[k]>0&&w[k]+w[k+1]===255&&w[k+2]===0&&w[k+3]===0);
      assert.ok(j[k]<bones.length&&j[k+1]<bones.length);
    }
  }
});
test('La mano permanece sobre el mango al empuñar el báculo',()=>{
  const bone=name=>bones.find(b=>b.name===name).global;
  const a=Math.atan2(13,28)-Math.atan2(1.6,36.6);
  for(const [name,{duration}] of Object.entries(clips)){
    if(['Swim','Fall'].includes(name))continue;
    for(let k=0;k<=48*duration;k++){
      sample(name,k/(48*duration));
      const shaft=bone('Staff');
      for(const s of [-1,1]){
        if((name==='Dodge'&&s<0)||(name==='Fly'&&s>0))continue;
        const palm=bone(s<0?'Palm.R':'Palm.L');
        const d=s*(name==='Fly'?0:name==='Charge'?4.4:name==='Spell'?6.9:8.1);
        const err=Math.hypot(...[0,1,2].map(j=>40*(palm[12+j]-shaft[12+j])-d*(Math.cos(a)*shaft[j]+Math.sin(a)*shaft[4+j])));
        assert.ok(err<.65,name+' '+k+' '+s+' '+err);
      }
    }
  }
});
test('Al correr, cada pie empuja hacia atrás en el apoyo y vuelve hacia delante al elevarse',()=>{
  const position=(side,phase)=>{
    sample('Run',(phase+1)%1);
    const m=bones.find(b=>b.name==='Foot.'+side).global;
    return [m[13],m[14]];
  };
  for(const [side,contact] of [['R',0],['L',.5]]){
    const [floor]=position(side,contact),[raised]=position(side,contact+.5);
    assert.ok(raised>floor+.08);
    const step=1/18;
    const before=position(side,contact-step)[1],mid=position(side,contact)[1],after=position(side,contact+step)[1];
    assert.ok(before>mid&&mid>after,side+' debe empujar contra el suelo');
    assert.ok(position(side,contact+.5+step)[1]>position(side,contact+.5-step)[1]);
  }
});

test('El eje frontal de la maga apunta al mismo rumbo geográfico que el movimiento',async()=>{
  const {rotationForTravel}=await import('../web/mage/world.js');
  const {Cartesian3,Matrix3}=createRequire(import.meta.url)('cesium');
  for(const heading of [-1.9,0,.9,3.7]){
    for(let i=0;i<8;i++){
      const course=heading+i*Math.PI/4;
      const frame=Matrix3.fromRotationZ(rotationForTravel(course,heading,'Run'));
      const facing=Matrix3.multiplyByVector(frame,Cartesian3.UNIT_X,new Cartesian3());
      assert.ok(Math.abs(facing.x-Math.sin(course))<1e-8);
      assert.ok(Math.abs(facing.y-Math.cos(course))<1e-8);
    }
  }
});
