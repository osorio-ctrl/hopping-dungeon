import test from 'node:test';
import assert from 'node:assert/strict';
import {gustSide,gustStep} from '../web/weather/gust-map.js';
import {wingClouds,plume} from '../web/moth/dust.js';
import {mothWind,wingLoad,gustTravel} from '../web/moth/downwash.js';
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

const dry=()=>({h:20,wet:false});
function pass(hz,land=dry,changes={}){
  const a={...moth(),z:125,...changes},s=survey(),hits=[];
  s.high=20;s.grid.fill(20);
  const w=mothWind({},land,f=>hits.push({...f}));
  for(let i=0;i<hz*4.3;i++){
    a.clock=i/hz;
    w.tick([{a,s}],origin,1/hz,view);
  }
  return hits;
}
test('dust emits once per wing per low downstroke and only above dry, loaded terrain',()=>{
  for(const hz of [15,30,60,120]){
    const hits=pass(hz);
    assert.equal(hits.length,6);
    assert.equal(hits.filter(f=>f.dx<0).length,3);
    assert.equal(pass(hz,q=>({h:20,wet:q.lon<0})).length,3);
    assert.equal(pass(hz,q=>({h:q.lon<0?1:20,wet:false}),{z:160}).length,3);
    for(const patch of [{z:235},{air:0},{dead:true},{rabbit:true}])
      assert.equal(pass(hz,dry,patch).length,0);
    for(const land of [()=>undefined,()=>({h:0}),()=>({h:30,wet:true})])
      assert.equal(pass(hz,land).length,0);
  }
});
test('dense plumes rise above 100 m in a fast fan aligned with each gust',()=>{
  const [left,right]=pass(60);
  for(const f of [left,right])for(const mobile of [true,false]){
    const clouds=wingClouds(f,mobile,()=>.5);
    assert.equal(clouds.length,mobile?5:9);
    for(const b of clouds){
      assert.ok(b.x*f.dx+b.y*f.dy>.5);
      assert.ok(b.life<2);
      if(!b.skirt){
        const p=plume(b.r,false,.4,b.seed);
        assert.ok(p.height+.4*p.radius>100);
      }
    }
    assert.ok(gustTravel(.5,f.power)>160);
  }
});
test('a departing moth leaves a moving pressure front beyond the local grid which fades completely',()=>{
  const w=mothWind({},dry),a={...moth(),clock:1.05,z:125},s=survey();
  s.grid.fill(20);s.high=20;
  w.tick([{a,s}],origin,.04,view);
  assert.equal(w.fronts.length,2);
  const grid=()=>new Float32Array(gustSide*gustSide);
  const cells={u:grid(),v:grid(),w:grid()};
  const apply=wingLayer(cells,(lon,lat)=>offset(origin,{lon,lat}),gustSide,gustStep);
  const mid=(gustSide*gustSide-1)/2;
  apply(w.active,false);
  assert.equal(cells.wash[mid+26],0);
  w.tick([],origin,.5,view);
  apply(w.active,false);
  assert.ok(cells.wash[mid+26]>.32&&cells.u[mid+26]>6);
  assert.ok(cells.wash[mid-26]>.32&&cells.u[mid-26]<-6);
  assert.equal(cells.wash[mid],0);
  w.tick([],origin,.9,view);
  apply(w.active,false);
  assert.equal(w.active.length,0);
  assert.equal(cells.wash,undefined);
  assert.ok(cells.u.every(x=>x===0));
});
