import test from 'node:test';
import assert from 'node:assert/strict';
import {network,stops} from '../web/caves/network.js';
import {roomAt} from '../web/caves/world.js';
import {shell} from '../web/caves/mesh.js';
import {footprint} from '../web/caves/portal.js';

for(const kind of Object.keys(stops))test(kind+' retains only connected air and cuts exactly the exposed cells',()=>{
  const signatures=new Set();
  for(let i=0;i<22;i++){
    const site={...stops[kind],lon:7+i,kind};
    const n=network(site,(x,y)=>(kind==='marina'?-22:220)+y*.013);
    const mask=footprint(n);
    const seen=new Set([n.sample(0,0)]);
    for(const c of seen){
      const index=(c.i+128+c.j*256)*4;
      assert.equal(mask[index]===255,!!(c.open||c.cap));
      if(!c.open&&!c.cap)assert.ok(Math.abs(n.datum+(mask[index+1]*256+mask[index+2]-32768)/8-c.ceiling)<.126);
      for(const d of [1,-1,1024,-1024]){
        const b=n.neighbour(c,d);
        if(b&&!b.open&&!c.open)assert.ok(c.ceiling<b.ground);
        if(b&&Math.abs(c.floor-b.floor)<.751&&Math.min(c.ceiling,b.ceiling)-Math.max(c.floor,b.floor)>2)seen.add(b);
      }
    }
    assert.equal(seen.size,n.cells.size);
    if(!n.marine&&kind!=='gruta')assert.ok([...seen].some(c=>c.side&&c.open));
    signatures.add(JSON.stringify([n.centres,n.chambers,n.routes]));
  }
  assert.equal(signatures.size,22);
});
test('shafts cross supported decks, low points flood, and cliff entries climb',()=>{
  const n=network({...stops.gigante,kind:'gigante',featured:true},()=>300);
  const mesh=shell(n);
  assert.ok(mesh.pools>0&&n.shelves.length>0);
  const cells=[...n.cells.values()];
  for(const shelf of n.shelves){
    assert.ok(cells.some(c=>c.shelf===shelf&&c.pier&&c.spire>0));
    const c=cells.find(c=>c.shelf===shelf&&!c.pier);
    assert.equal(roomAt(n,c.x,c.y,c.floor).ceiling,shelf.bottom);
    assert.equal(roomAt(n,c.x,c.y,shelf.top).height,shelf.top);
  }
  const cliff=network({...stops.karst,kind:'karst'},(x,y)=>140+y*.56);
  assert.ok(cliff.sample(0,cliff.step*cliff.run).floor>cliff.datum);
});
