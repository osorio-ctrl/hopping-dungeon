import test from 'node:test';
import assert from 'node:assert/strict';
import {sitesNear,network} from '../web/caves/network.js';
import {shell} from '../web/caves/mesh.js';
import {roomAt} from '../web/caves/world.js';
import {render,touch} from '../web/mage/taproot.js';

test('exploration finds repeatable regional sites across sector boundaries',()=>{
  const base={lon:6.911,lat:45.926};
  const sites=sitesNear(base);
  assert.ok(sites.length>1);
  assert.deepEqual(sites,sitesNear(base));
  const seen=new Set();
  let populated=0;
  for(let j=0;j<200;j++){
    const p={lon:-179.999+j*1.73,lat:-74+j*.72};
    const list=sitesNear(p);
    populated+=Number(list.some(s=>s.distance<=335));
    assert.equal(new Set(list.map(s=>s.id)).size,list.length);
    for(const s of list)seen.add(s.kind);
  }
  assert.ok(populated>=175,populated);
  for(const kind of ['gruta','karst','barranco','gigante'])assert.ok(seen.has(kind));
  assert.ok(sitesNear(base,true).every(s=>s.kind==='marina'));
  const ids=lon=>sitesNear({lon,lat:38}).map(s=>s.id);
  assert.deepEqual(ids(-180),ids(180));
});

test('the same coordinates regenerate the same chambers, different sites vary',()=>{
  const sites=[];
  for(let k=0;k<60&&sites.length<4;k++)
    sites.push(...sitesNear({lon:8+.01*k,lat:40}).filter(s=>s.kind==='karst'));
  const layout=s=>{
    const n=network(s,(x,y)=>400+y*.04);
    assert.ok(n.cells.size&&n.rows<=256);
    assert.ok([...n.cells.values()].every(c=>n.sample(c.x,c.y)===c));
    return [n.rows,n.run,n.width,n.chambers,n.routes,n.shafts,n.centres];
  };
  const shapes=sites.map(s=>JSON.stringify(layout(s)));
  assert.equal(shapes[0],JSON.stringify(layout(sites[0])));
  assert.ok(new Set(shapes).size>=4);
});

test('the rim follows individual outer treads in both mesh and collision without rebuilding',()=>{
  const c={x:1,y:1,i:0,j:0,open:true,core:true,land:10,ground:10,floor:9,ceiling:Infinity,light:1};
  const n={step:2,cells:new Map([[0,c]]),rand:()=>.1,neighbour:()=>undefined,sample:()=>c};
  let height=11;
  const m=shell(n,(x,y)=>x>2&&y>1?height:10);
  const step=y=>roomAt(n,1.95,y,9,.12).height;
  assert.equal(step(.45),10);assert.equal(step(1.6),11);
  assert.ok(m.vertices.includes(11));
  height=12;
  assert.ok(m.refresh(m.vertices).data.includes(12));
  assert.equal(step(1.6),12);
  assert.equal(m.refresh(m.vertices),undefined);
  assert.ok(!m.vertices.includes(11));
});

test('a planted carrot has the same twenty metres of skin as its free root',()=>{
  const a={lon:0,lat:0,z:20,angle:0,out:0};
  const extent=()=>{
    const layers=new Set();
    render(a,[0,0,0],{face(p,f,c,i,size){if(i!==2)layers.add(Math.round(c[2]/size))}},'root');
    return [...layers].sort((x,y)=>x-y);
  };
  const layers=extent();
  assert.equal(layers[0],-49);assert.ok(layers.length>=50);
  assert.ok(touch(a,{lon:.8/111195,lat:0,z:.4},.5));
  a.out=1;assert.deepEqual(extent(),layers);
});
