import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AU,bodies,periodYear,epoch,day,ephemeris,heavens,bearing,sub,mul} from '../web/sky/solar.js';
import {cloudTransport} from '../web/sky/transport.js';
import {sourceLight} from '../web/sky/scatter.js';
import {thermalBias,profile,types,noiseTable} from '../web/sky/weather.js';
import {tintAt} from '../web/sky/controls.js';

const load=y=>ephemeris(readFileSync('web/sky/'+y+'.bin').buffer);
test('Earth and Moon match independent DE440s cases in SpaceTime tests/catalog.cpp',()=>{
  const cases=[
    [-9497,[-25210928.558988858,-616.4162908541217,-144927919.58379394],
     [-317650.24168312334,36555.82307634146,241883.17568710784]],
    [0,[-26072138.448189445,-8892.861624818297,-144774673.82103124],
     [144325.72975203273,31752.976329346242,-329395.8299490834]],
    [1.125,[-28962243.22335178,-8835.52923093313,-144221847.30284846],
     [42144.1545036585,31000.71113397476,-356570.7025119491]],
    [9131,[-25004383.642636493,-16266.888472431154,-144961764.1329143],
     [-322114.45706041256,-34100.07850450521,-233327.62304327622]]
  ];
  for(const [d,earth,moon] of cases){
    const p=load(periodYear(epoch+d*day))(d);
    assert.equal(p.length,19);
    assert.ok(p.every((v,i)=>Math.hypot(...v)<50&&bodies[i].radius>0));
    assert.ok(Math.hypot(...sub(mul(p[3],AU),earth))<1e-5);
    assert.ok(Math.hypot(...sub(mul(sub(p[9],p[3]),AU),moon))<1e-5);
  }
});
test('No discontinuity at any four-year file boundary',()=>{
  for(let y=2004;y<=2048;y+=4){
    const d=(Date.UTC(y,0)-epoch)/day;
    const a=load(y-4)(d),b=load(y)(d);
    // Rebasing fractional Hermite knots can round by a fraction of a mm.
    a.forEach((v,i)=>assert.ok(Math.hypot(...sub(v,b[i]))*AU<1e-6));
  }
});
test('Equinox noon, midnight, sunrise and opposite longitudes',()=>{
  const position=h=>heavens(load(2024),Date.UTC(2026,2,20,h),[6378137,0,0]).apparent[0].direction;
  assert.ok(bearing(position(12),0,0).alt>1.49);
  assert.ok(bearing(position(12),180,0).alt< -1.49);
  assert.ok(bearing(position(0),0,0).alt< -1.49);
  assert.ok(Math.abs(bearing(position(6),0,0).heading-Math.PI/2)<.03);
});
const air=[{temp:20,rh:66,w:.05,u:5,v:0,z:100,cloud:30},
  {temp:2,rh:80,w:.25,u:-6,v:4,z:3000,cloud:57},
  {temp:-44,rh:57,w:-.2,u:13,v:1,z:9000,cloud:30}];
test('Ten distinct profiles, condensation, uplift and horizontal shear',()=>{
  const bands=types.map((_,i)=>profile(i,air,.5,0));
  assert.equal(new Set(bands.slice(1).map(b=>b.depth)).size,10);
  const cold=profile(3,air,.5,-7),warm=profile(3,air,.5,7);
  assert.ok(cold.bottom<bands[3].bottom&&bands[3].bottom<warm.bottom);
  const travel=cloudTransport({time:0,layers:air.map(a=>({
    u:new Float32Array(360*181).fill(a.u),v:new Float32Array(360*181).fill(a.v)}))});
  travel.advance(2);
  const offset=travel.sample(0,0);
  assert.equal(offset[0][1],.01);
  assert.ok(offset[1][1]<0&&offset[2][1]>.01);
  const b=profile(3,air,.5,thermalBias(7,-7,2));
  assert.ok(b.bottom<warm.bottom&&b.bottom>cold.bottom);
  const down=profile(3,air.map(x=>({...x,w:-.5})),.5,0);
  assert.ok(down.bottom<bands[3].bottom&&down.depth<bands[3].depth);
});
test('3D noise table joins across slices and midnight interpolation treats seven zones separately',()=>{
  const a=noiseTable();
  for(let x=0;x<256;x+=7)for(let y=0;y<256;y+=7)
    assert.equal(a[(y*256+x)*4+1],a[(((y+17)%256)*256+(x+37)%256)*4]);
  const base=tintAt({},0),other=structuredClone(base);
  other[4]=[1,0,.5];
  const mid=tintAt({1380:base,60:other},0);
  assert.deepEqual(mid[4],[1,.5,.75]);
  for(const i of [0,1,2,3,5,6])assert.deepEqual(mid[i],base[i]);
});

test('Moonlight follows lunar altitude and phase, daylight wins at noon',()=>{
  assert.equal(sourceLight(-.2,-.1,1).power,0);
  assert.equal(sourceLight(-.2,.6,0).power,0);
  assert.ok(sourceLight(-.2,.6,1).moon);
  assert.ok(sourceLight(-.2,.6,1).power>sourceLight(-.2,.6,.2).power);
  assert.deepEqual(sourceLight(.8,.6,1),{moon:false,power:1});
});
