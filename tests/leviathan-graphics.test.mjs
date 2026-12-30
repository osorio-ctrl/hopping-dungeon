import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {repairTransparency,attackRecovery,previewErrors,openWorld,WorldContextError} from '../web/leviatham/graphics.js';
import {arsenal} from '../web/leviatham/battle.js';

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

test('the recovery URL restores every attack and environment without a reload loop',()=>{
  for(const [id] of arsenal)for(const zone of ['actual','aire','superficie','profundo','salto','giro']){
    const url=new URL(attackRecovery('https://game.test/?lon=6.91&colision=montana',id,zone));
    assert.deepEqual(Object.fromEntries(url.searchParams),{lon:'6.91',leviatham:'1',ataque:id,entorno:zone,compat:'1'});
    assert.equal(attackRecovery(url.href,id,zone),null);
  }
});

test('only a failed preview retries, once, even if the context loss follows a shader error',t=>{
  t.mock.method(console,'warn',()=>{});
  const options={widget:{useDefaultRenderLoop:true},boss:{previewing:false},
    attack:{value:'pillars',selectedOptions:[{textContent:'Columnas del juicio'}]},zone:{value:'actual'},
    href:()=> 'https://game.test/',fail:t.mock.fn(),navigate:t.mock.fn()};
  const onError=previewErrors(options),shader=new Error('Fragment shader failed to compile. Compile log:');
  onError(shader);
  options.boss.previewing=true;
  onError(new Error('unrelated'));
  assert.equal(options.fail.mock.callCount(),2);
  assert.equal(options.navigate.mock.callCount(),0);
  onError(shader);
  onError(new Error('lost'),true);
  assert.equal(options.navigate.mock.callCount(),1);
  assert.equal(options.widget.useDefaultRenderLoop,false);
  options.href=()=>options.navigate.mock.calls[0].arguments[0];
  previewErrors(options)(shader);
  assert.equal(options.navigate.mock.callCount(),1);
  assert.match(options.fail.mock.calls[2].arguments[0].message,/Columnas del juicio/);
});

import {islandView} from '../web/leviatham/islandView.js';
import {rasterizer} from '../web/leviatham/software.js';
import {build} from '../web/leviatham/geometry.js';
import {liveActor} from '../web/leviatham/lightWorld.js';
import {migration} from '../web/leviatham/migration.js';
import {leviatham} from '../web/leviatham/motion.js';
import {terrainViews,withinPatch} from '../web/leviatham/landscape.js';
import {distantTerraces} from '../web/terrain/terraces.js';

test('a failed whale follow recovers even without an attack and does not reload twice',()=>{
  const navigate=[];
  const handle=previewErrors({boss:{tracking:true},widget:{},href:()=> 'https://game.test/?lon=3',
    navigate:url=>navigate.push(new URL(url)),fail:assert.fail});
  handle(new Error('lost'),true);handle(new Error('lost'),true);
  assert.equal(navigate.length,1);
  assert.deepEqual(Object.fromEntries(navigate[0].searchParams),{lon:'3',leviatham:'1',cpu:'1'});
});

test('terrain LOD draws exactly one surface and keeps the original for street visits',()=>{
  const grid={n:8,m:8,x0:0,z0:0,step:4};
  const top=new Float32Array(64).fill(8),rgb=new Float32Array(192).fill(.3);
  const distant=distantTerraces(grid,top,rgb,null,4);
  const p={x:7000,reach:100,mesh:{distant}};
  const views=terrainViews([p]);
  for(const d of [0,4199,4200,17000]){
    const active=views.filter(v=>withinPatch(v,7000,d));
    assert.equal(active.length,1);assert.equal(active[0].mesh,d<4200?p.mesh:distant);
  }
  assert.ok(distant.points.length&&distant.points.every(Number.isFinite));
  assert.equal(p.until,undefined);
});

test('both software cameras draw the moving body from spine data without WebGL',()=>{
  const render=rasterizer(build(()=>({})),320,180);
  const live=liveActor(),gallery=leviatham(),utc=Date.UTC(2026,11,30);
  function draw(actor,aim){
    const data=new Uint8ClampedArray(320*180*4);
    render(data,actor,{aim,eye:[aim[0]-6000,aim[1]+4700,aim[2]+14700],vertical:[0,1,0],zoom:.39});
    const size=data.filter((v,i)=>i%4===3&&v).length;
    assert.ok(size>900&&size<320*180*.6,'whale pixels '+size);
    return data;
  }
  const a=draw(gallery,gallery.at(6800).p);
  for(let i=0;i<25;i++)gallery.step(.08);
  assert.notDeepEqual(a,draw(gallery,gallery.at(6800).p));
  const p=live(utc);
  assert.equal(p.lon,migration(utc).lon);
  assert.notDeepEqual(draw(p,[0,0,0]),draw(live(utc+5000),[0,0,0]));
});

test('a shader failure during tracking retries full Earth before the software view',()=>{
  let href='https://game.test/?leviatham=1&lon=5';
  const opts={boss:{tracking:false},widget:{},href:()=>href,navigate:url=>href=url,fail:assert.fail};
  const shader=new Error('Fragment shader failed to compile');
  previewErrors(opts)(shader);
  assert.equal(new URL(href).searchParams.get('compat'),'1');
  assert.ok(!new URL(href).searchParams.has('cpu'));
  previewErrors(opts)(shader);
  assert.equal(new URL(href).searchParams.get('cpu'),'1');
  assert.equal(new URL(href).searchParams.get('lon'),'5');
});

test('the lightweight island takes its terrain, water and buildings from the walkable chart',()=>{
  const grid={x0:0,z0:0,n:4,m:4,step:20};
  const distant=distantTerraces(grid,new Float32Array(16).fill(910),new Float32Array(48).fill(.6),new Float32Array(16).fill(850),2);
  const block=Float32Array.from([4400,1100,2,10,0,0,0,5,0,0,0,6,.4,.3,.2,-2,-1,0]);
  const values=islandView({landscape:[{mesh:{distant}},{mesh:{points:[5,910,7,0,0,0,4,0,0,0,0]}}],
    batches:[{layer:6,lod:1,values:block}]});
  assert.equal(values.length,6*18);
  assert.ok(values.every(Number.isFinite));
  assert.equal(values[1]+values[7]/2,910);
  assert.equal(values[4*18+15],-100);
  assert.equal(values[5*18],4400);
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

test('all direct attacks keep their id and environment if the GPU resets before tracking',()=>{
  for(const [id] of arsenal){
    let href='https://game.test/?leviatham=1&ataque='+id+'&entorno=profundo';
    const options={boss:{tracking:false,previewing:false},widget:{},fail:assert.fail,href:()=>href,navigate:url=>href=url};
    for(const stage of ['compat','cpu']){
      previewErrors(options)(new Error('lost'),true);
      const params=new URL(href).searchParams;
      assert.equal(params.get('ataque'),id);
      assert.equal(params.get('entorno'),'profundo');
      assert.equal(params.get(stage),'1');
    }
  }
});
