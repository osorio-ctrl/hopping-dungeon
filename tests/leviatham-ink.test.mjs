import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from '../web/leviatham/geometry.js';
import {loadDorsal} from '../web/leviatham/dorsal.js';
import {Ink, chart} from '../web/ink/fluid.js';

const load = path => new Response(readFileSync(new URL('../web/'+path,import.meta.url))).body;
const map = chart(build(await loadDorsal(load)));
function advance(s,steps) {
  for(let i=0;i<steps;i++){
    s.step(1/60);
    assert.equal(s.n+s.lost,s.poured);
    assert.ok(s.air>=0 && s.air<=s.n);
    if(i%60===0)assert.ok(s.pack().every(Number.isFinite));
  }
}

for(const dir of [-1,1]){
  test('Giro de '+dir*180+'°, caída, retorno en seco y reinicio',()=>{
    const s=new Ink(map), count=s.initial;
    assert.ok(count>3000);
    advance(s,180);
    assert.equal(s.lost,0);
    assert.ok(s.air<count*.05);
    s.goal=dir*Math.PI;
    advance(s,240);
    assert.ok(s.air>count*.5);
    advance(s,480);
    assert.ok(Math.abs(s.angle-s.goal)<.001);
    assert.equal(s.lost,count);
    s.goal=0;
    advance(s,720);
    assert.equal(s.n,0);
    assert.equal(s.lost,count);
    s.reset();
    assert.equal(s.n,count);
    assert.equal(s.lost,0);
    assert.equal(s.angle,0);
  });
}

test('Vertido adicional, límite de capacidad y gravedad sin anclajes',()=>{
  const s=new Ink(map);
  s.pour();
  assert.ok(s.poured>s.initial);
  const i=s.n-1,y=s.y[i];
  advance(s,18);
  assert.ok(s.y[i]<y-20);
  for(let j=0;j<10;j++)s.pour();
  assert.equal(s.n,s.x.length);
  assert.equal(s.poured,s.n+s.lost);
});

import {SPH} from '../web/ink/sph.js';

test('SPH e Ink empiezan con las mismas posiciones y reciben el mismo impulso',()=>{
  const a=new Ink(map),b=new SPH(map);
  assert.deepEqual(a.pack(),b.pack());
  a.wave();b.wave();
  for(const k of ['u','v','w'])assert.deepEqual(a[k],b[k]);
  advance(a,4);advance(b,4);
  assert.notDeepEqual(a.u,b.u);
});

test('SPH usa densidad propia, presión simétrica y viscosidad disipativa',()=>{
  const s=new SPH({seed:[]});
  s.put(0,0,0,0,0,0);s.put(15,0,0,0,0,0);
  s.put(250,0,0,0,0,0);
  s.solve(1/60);
  assert.ok(s.rho[0]>s.rho[2]&&s.near[0]>s.near[2]);
  assert.ok(s.u[0]<0 && s.u[0]===-s.u[1]);
  assert.equal(s.u[2],0);
  s.v[0]=1;s.v[1]=-1;
  s.solve(1/60);
  assert.ok(s.v[0]<1&&s.v[0]>0);
});

for(const sign of [-1,1])test('SPH con viento, ola y vuelco de '+sign*180+'°',()=>{
  const s=new SPH(map);
  advance(s,78);
  const before=s.whiteN;
  s.wave();
  s.wind=.25*sign;
  advance(s,42);
  let crest=0;
  for(let i=0;i<s.n;i++)if(Math.abs(s.x[i]-7300)<500)crest=Math.max(crest,s.y[i]);
  assert.ok(crest>985);
  assert.ok(s.whiteN>before);
  assert.equal(s.pack().length,(s.n+s.whiteN)*4);
  s.pour();
  const total=s.poured;
  s.goal=sign*Math.PI;
  advance(s,840);
  assert.equal(s.lost,total);
  assert.equal(s.whiteN,0);
  s.goal=0;
  advance(s,720);
  assert.equal(s.n,0);
  s.reset();
  assert.equal(s.n,s.initial);
  assert.equal(s.whiteN,0);
});
