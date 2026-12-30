import test from 'node:test';
import assert from 'node:assert/strict';
import {mothWind,wingLoad} from '../web/moth/downwash.js';
import {wingLayer,side} from '../web/weather/air.js';
import {offset,point} from '../web/magic/coordinates.js';

const origin={lon:0,lat:0,range:9},view={pose:()=>null};
const moth=()=>({...origin,rabbit:false,age:1800,genes:1,clock:1,z:105,air:1,vz:0,turn:0,heading:0});
const survey=()=>({...origin,high:0,r:180,grid:new Float32Array(81)});

test('the downstroke follows both animated panels and accounts for ground height on each side',()=>{
  const a=moth(),s=survey();
  const l=wingLoad(a,s,0,-1),r=wingLoad(a,s,0,1);
  assert.ok(l.strength>.35&&l.strength===r.strength);
  assert.ok(l.q.lon<0&&r.q.lon>0&&l.dx===-r.dx);
  assert.ok(wingLoad(a,s,Math.PI/2,1).q.lat<0);
  for(let j=0;j<9;j++)for(let i=0;i<4;i++)s.grid[9*j+i]=-140;
  assert.equal(wingLoad(a,s,0,-1).strength,0);
  assert.equal(wingLoad(a,s,0,1).strength,r.strength);
  a.clock=1.55;
  assert.equal(wingLoad(a,s,0,1).strength,0);
});

test('one spatialized sound per beat, independent of frame rate and render culling',()=>{
  for(const hz of [30,60,120]){
    const a=moth(),s=survey(),calls=[];
    const w=mothWind({foley:(...args)=>calls.push(args)});
    let peak=0;
    for(let i=0;i<hz*4.3;i++){
      a.clock=i/hz;
      w.tick([{a,s}],origin,1/hz,view);
      peak=Math.max(peak,w.sources.length);
    }
    assert.equal(peak,2);assert.equal(calls.length,3);
    assert.ok(calls.every(([key,v,,q])=>key==='mothWind'&&v>0&&v<=1&&Number.isFinite(q.z+q.lon+q.lat)));
    for(const patch of [{z:405},{air:0},{rabbit:true},{dead:true},point(a,1200,0)]){
      const other={...moth(),...patch};
      w.tick([{a:other,s}],origin,.2,view);
      assert.equal(w.sources.length,0);
    }
    assert.equal(calls.length,3);
  }
});

test('wind cells recover their actual forecast after overlapping pulses and weather refreshes',()=>{
  const grid=()=>new Float32Array(side*side);
  const cells={u:grid().fill(-2),v:grid(),w:grid(),z:grid()};
  const apply=wingLayer(cells,(lon,lat)=>offset(origin,{lon,lat}));
  const p={q:origin,floor:0,radius:72,dx:1,dy:0,strength:.8};
  const center=(side*side-1)/2;
  assert.equal(apply([],true),false);
  apply([p],false);
  assert.ok(cells.u[center]>4&&cells.w[center]<0&&cells.wash[center]>.7);
  assert.equal(cells.u[0],-2);assert.equal(cells.wash[0],0);
  const u=cells.u.slice();
  apply([p],false);assert.deepEqual(cells.u,u);
  cells.u.fill(3);cells.v.fill(1);cells.w.fill(.5);
  apply([p,p],true);assert.equal(cells.wash[center],1);
  apply([],false);
  assert.equal(cells.u[center],3);assert.equal(cells.v[center],1);assert.equal(cells.w[center],.5);
  assert.equal(cells.wash,undefined);
});
