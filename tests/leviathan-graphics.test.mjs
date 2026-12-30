import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {repairTransparency,openWorld,WorldContextError} from '../web/graphics.js';

test('Cesium two-pass transparency declares its WebGL 2 output once and leaves MRT intact',()=>{
  const C=createRequire(import.meta.url)('cesium');
  const combine=output=>new C.ShaderSource({sources:[
    'vec4 czm_out_FragColor; void czm_translucent_main(){czm_out_FragColor=vec4(1.);}',
    output
  ]}).createCombinedFragmentShader({webgl2:true});
  const mrt='layout(location=0) out vec4 out_FragData_0; void main(){czm_translucent_main();out_FragData_0=czm_out_FragColor;}';
  const before=combine(mrt);
  repairTransparency(C);
  const once=C.ShaderSource.prototype.createCombinedFragmentShader;
  repairTransparency(C);
  assert.equal(C.ShaderSource.prototype.createCombinedFragmentShader,once);
  assert.equal(combine(mrt),before);
  for(const expr of ['vec4(Ci, ai) * wzi','vec4(ai)']){
    const body='void main(){czm_translucent_main();vec3 Ci=czm_out_FragColor.rgb;float ai=czm_out_FragColor.a,wzi=1.;out_FragColor = '+expr+';}';
    for(const decl of ['','layout(location = 0) out vec4 out_FragColor;']){
      const shader=combine(decl+body);
      assert.equal(shader.match(/out vec4 out_FragColor;/g)?.length,1);
      assert.ok(shader.indexOf('out vec4 out_FragColor;')<shader.indexOf('out_FragColor = '));
    }
  }
});

test('world retries context creation on a fresh canvas but never swallows shader failures',async()=>{
  const attempts=[],delays=[];
  let clean=0;
  const unavailable=new Error('The browser supports WebGL, but initialization failed.');
  const result=await openWorld(power=>{
    attempts.push(power);
    if(attempts.length<3)throw unavailable;
    return 'Earth';
  },()=>clean++,ms=>delays.push(ms));
  assert.equal(result,'Earth');
  assert.deepEqual(attempts,['high-performance','default','default']);
  assert.equal(clean,2);
  assert.equal(delays.length,2);
  await assert.rejects(openWorld(()=>{throw unavailable},()=>clean++,()=>{}),WorldContextError);
  assert.equal(clean,5);
  const shader=new Error('WebGL fragment shader failed to compile');
  await assert.rejects(openWorld(()=>{throw shader},assert.fail,assert.fail),e=>e===shader);
});
