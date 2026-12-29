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
