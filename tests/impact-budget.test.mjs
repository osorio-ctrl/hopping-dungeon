import test from 'node:test';
import assert from 'node:assert/strict';
import {volume,wildlifeGrid} from '../web/combat/volume.js';
import {bindBody,damage,mend,worldCell} from '../web/combat/injury.js';
const origin={lon:0,lat:0,z:0};
function setup(g){
  const a={},pieces=[];
  const f=bindBody(a,g,origin,1,c=>[c.x,c.y,c.z],(...args)=>pieces.push(args));
  return {a,f,pieces};
}
import {species} from '../web/fauna/species.js';
test('a new hit after streaming a wounded raven cannot reference missing cells',()=>{
  const simple=wildlifeGrid(species.raven),{a,f}=setup(simple);
  const edge=simple.cells.values().next().value;
  damage(a,{frame:f,cell:edge},.3);
  const model=volume(simple.step,simple.origin);
  for(const c of simple.cells.values())if(c.x>=0)model.put(c.x,c.y,c.z,0,c.part,c.color);
  model.finish([0,0,.2]);
  const frame=bindBody(a,model,origin,1,c=>[c.x,c.y,c.z]);
  damage(a,{frame,cell:model.heart},.25);
  assert.ok(a.wound.heart&&a.wound.exposed);
  assert.ok(a.wound.queue.every(id=>model.cells.has(id)&&a.wound.holes.has(id)));
  assert.equal(a.wound.holes.size,a.wound.queue.length);
  mend(a,100);assert.equal(a.hp,1);
});
test('each emitted piece is a unique missing cell, including on death',()=>{
  const g=wildlifeGrid(species.raven),{a,f,pieces}=setup(g);
  damage(a,{frame:f,cell:g.heart},.48);
  const old=new Set(a.wound.holes);
  pieces.length=0;
  assert.equal(damage(a,{frame:f,cell:g.heart},.62),true);
  const seen=new Set();
  const byPosition=new Map([...g.cells.values()].map(c=>[JSON.stringify(worldCell(f,c)),c.id]));
  for(const [q] of pieces){
    const id=byPosition.get(JSON.stringify(q));
    assert.ok(a.wound.holes.has(id)&&!old.has(id)&&!seen.has(id));
    seen.add(id);
  }
  assert.ok(seen.size>1&&seen.has(g.heart.id));
});
import {integrate} from '../web/combat/fragments.js';
import {visitStems} from '../web/grass/contact.js';
import {heightSampler} from '../web/heights.js';
test('sleeping fragments check support once and wake immediately over a fresh hole',()=>{
  const p={...origin,z:.05,size:.1,u:0,v:0,w:0,spin:0,angle:0,life:3};
  let floor=0,n=0;
  function probe(){n++;return {floor,water:-Infinity}}
  integrate(p,.05,probe);
  assert.ok(p.settled);
  n=0;integrate(p,.05,probe);assert.equal(n,1);
  floor=-2;integrate(p,.05,probe);
  assert.ok(!p.settled&&p.z<.05&&p.w<0);
});
test('a weapon reuses contact bins and visits only intersected metres across the origin',()=>{
  const stems=(i,x)=>({i,j:0,roots:Float32Array.from([x,...Array(10).fill(0),i*16+7,...Array(10).fill(0)])});
  for(const c of [stems(-1,-.02),stems(0,.02)]){
    const found=[];
    visitStems(c,-1,-1,0,0,k=>found.push(k));
    const bins=c.bins;
    visitStems(c,-1,-1,0,0,k=>found.push(k));
    assert.equal(c.bins,bins);
    assert.deepEqual(found,[0,0]);
  }
});
test('repeated debris probes use live voxel tops without stale point entries',()=>{
  const mesh={voxelTops:[2,4,6,8],voxelSide:2};
  const root={data:{mesh,renderedMesh:mesh},rectangle:{west:0,east:1,south:0,north:1}};
  const h=heightSampler({Rectangle:{contains:()=>true}},{_surface:{_levelZeroTiles:[root]}});
  const p={longitude:.7,latitude:.3};
  assert.equal(h.get(p),8);
  mesh.voxelTops[3]=6;
  assert.equal(h.get(p),6);
});
test('local voxel search matches an exhaustive impact at faces, edges and centre',()=>{
  const g=volume(.1,[0,0,0],16,16);
  for(let i=0;i<4096;i++)g.put((i%16+.5)/10,((i>>4)%16+.5)/10,((i>>8)+.5)/10,0,'body',1);
  g.finish([.7,.7,.7]);
  for(const id of [0,15,255,256,4095,g.heart.id]){
    const {a,f}=setup(g),cell=g.cells.get(id);
    damage(a,{frame:f,cell},.48);
    const expected=new Set([...g.cells.values()].filter(c=>c!==g.heart&&
      Math.hypot(c.x-cell.x,c.y-cell.y,c.z-cell.z)<=g.step*(1.05+3.2*.48)).map(c=>c.id));
    assert.deepEqual(a.wound.holes,expected);
  }
});
