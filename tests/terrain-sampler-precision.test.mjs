import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {matchTerrainSamplers} from '../web/render.js';

test('Cesium terrain samplers shared with the vertex stage use highp after Fabric renaming',()=>{
  const C=createRequire(import.meta.url)('cesium');
  const image=C.Material.DefaultImageId;
  const material=new C.Material({fabric:{
    type:'TerrainSamplerPrecisionTest',
    uniforms:{atlas:image,joinGrid:image,spellMap:image},
    source:'void main(){}'
  }});
  const source=matchTerrainSamplers(material.shaderSource);
  for(const name of ['joinGrid','spellMap']){
    const id=Object.keys(material._uniforms).find(k=>k.startsWith(name+'_'));
    assert.ok(id&&source.includes('uniform highp sampler2D '+id+';'));
  }
  assert.match(source,/uniform sampler2D atlas_\d+;/);
  assert.equal(matchTerrainSamplers(source),source);
});
