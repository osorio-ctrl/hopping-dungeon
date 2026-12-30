import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decode} from '../web/mage/skin.js';
import {pose} from '../web/mage/procedural.js';
import {magePartVisible} from '../web/mage/clips.js';
import {liveOcean} from '../web/water/live.js';

const location={lon:-38.6,lat:-3.5,range:9},air={u:5,v:1};
test('Swim draws only the real mage mesh and creates no luminous splash proxies',()=>{
  const rig=decode(readFileSync(new URL('../web/mage/maga.glb',import.meta.url)));
  const step=pose(null,null,rig),names=rig.data.meshes.map(m=>m.name);
  assert.ok(names.includes('Efectos'));
  for(let i=0;i<24;i++){
    const result=step('Swim',i/24,1/24,location,0,0,()=>0,air,null,{swimming:true,rate:1,action:'Swim'});
    assert.deepEqual(names.filter(n=>magePartVisible(n,'Swim',result.staff)),['Maga']);
    assert.equal(result.emitters.length,0);
    for(const j of [11,12,13,14,23,24,25,26])assert.ok(result.joints[j].every(Number.isFinite));
  }
  assert.ok(magePartVisible('Efectos','Spell',true));
  assert.ok(magePartVisible('Vara','Charge',true));
  assert.ok(magePartVisible('Asiento','Sit',false));
});

test('immersion skips surface uploads and resumes immediately without losing wind phase',()=>{
  let uploads=0;
  class Vector {
    static fromElements(...args){return args.at(-1)}
    static fromDegrees(){return new Vector()}
    static subtract(){}
    static dot(){return 0}
  }
  class Texture {constructor(){uploads++}copyFrom(){uploads++}}
  const C={Cartesian2:Vector,Cartesian3:Vector,Cartesian4:Vector,Texture,
    Transforms:{eastNorthUpToFixedFrame:()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]},
    Matrix4:{getTranslation(){}}};
  const scene={context:{},camera:{},primitives:{add(){}}};
  const material={uniforms:{awCamera:{},liveOrigin:{}},_uniforms:{uDisp0_0:null}};
  const field=liveOcean(C,scene,material,()=>0,{}, {},()=>({at(){}}),false);
  const state={...location,air,body:{swimming:true},windAt:()=>air};
  let time=0;
  function tick(depth){
    scene.diveDepth=state.body.depth=depth;
    state.lon+=.0000003;
    field.tick(state,0,time+=25);
    assert.ok(Number.isFinite(field.height(state)));
  }
  tick(0);
  assert.equal(uploads,1);
  const phase=material.uniforms.longPhase;
  for(const depth of [.05,.5,1,2,8,24,92,2,1.5])tick(depth);
  assert.equal(field.info.solving,false);
  assert.notEqual(material.uniforms.longPhase,phase);
  tick(1);
  assert.equal(field.info.solving,true);
  assert.equal(uploads,1);
  tick(0);
  assert.equal(uploads,2);
  // Swimming now entrains air even when the ocean upload is suspended.
  assert.ok(field.air.particles.length>0);
  scene.waterEffects.bubbles=false;
  tick(2);
  assert.equal(field.air.particles.length,0);
  assert.equal(field.air.currents.length,0);
});
