import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {catalog} from '../web/fauna/species.js';
import {decode as readAnimal} from '../web/fauna/rig.js';
import {decode} from '../web/mage/skin.js';
import {advance,locomotion} from '../web/mage/motion.js';
import {mageGrid,wildlifeGrid,leviathamGrid} from '../web/combat/volume.js';
import {bindBody,canCast,mobility,contact,damage,mend,worldCell} from '../web/combat/injury.js';
import {integrate} from '../web/combat/fragments.js';
import {build} from '../web/leviatham/geometry.js';
import {bindAttribute} from '../web/combat/skin.js';
const bytes=readFileSync('web/mage/maga.glb'),grid=mageGrid(decode(bytes),bytes);
const origin={lon:0,lat:0,z:0};
function setup(g){
  const a={},pieces=[];
  const f=bindBody(a,g,origin,1,c=>[c.x,c.y,c.z],(...args)=>pieces.push(args));
  return {a,f,pieces};
}
test('mage loses the struck arm, needs only one arm to cast, and regrows in stages',()=>{
  const {a,f,pieces}=setup(grid);
  assert.equal(decode(bindAttribute(bytes)).bones.length,decode(bytes).bones.length);
  const lose=part=>{
    for(const c of grid.cells.values()){
      if(a.wound?.lost[part])break;
      if(c.part===part)damage(a,{frame:f,cell:c},.62);
    }
    assert.ok(a.wound.lost[part]);
  };
  lose('armR');
  assert.ok(canCast(a)&&!a.wound.lost.armL);
  assert.ok(pieces.length&&pieces.every(([q])=>q.lon<0));
  lose('armL');lose('legR');lose('legL');
  assert.ok(!canCast(a)&&mobility(a)<.25&&a.wound.heart);
  const body=locomotion();
  advance(body,{lon:0,lat:0},{strength:1,direction:0,jump:true,dodge:true,mobility:mobility(a)},.08,()=>({height:0}));
  assert.equal(body.lift,0);assert.equal(body.roll,0);
  const n=a.wound.holes.size;
  mend(a,2.9);assert.equal(a.wound.holes.size,n);
  mend(a,.4);assert.ok(a.wound.holes.size<n&&a.wound.holes.size>0);
  mend(a,15);
  assert.ok(canCast(a)&&!a.wound&&a.hp===1&&mobility(a)===1);
});
function removeHeart(g){
  const {a,f,pieces}=setup(g);
  const q=worldCell(f,g.heart);
  const h=contact(a,q,g.step);
  assert.equal(h.cell,g.heart);
  assert.equal(damage(a,h,.68),false);
  assert.ok(a.wound.heart&&a.wound.exposed);
  assert.equal(damage(a,contact(a,q,g.step),.3),true);
  assert.equal(pieces.filter(p=>p[4]).length,1);
  mend(a,100);assert.ok(!a.wound.heart&&a.hp===0);
}
test('the chest must open before extraction, and the heart cannot regenerate itself',()=>removeHeart(grid));
test('all streamed or procedural species have a reachable protected core',()=>{
  for(const s of catalog){
    const b=s.procedural?null:Uint8Array.from(gunzipSync(readFileSync('web/fauna/models/'+s.id+'.bin'))).buffer;
    const g=wildlifeGrid(s,readAnimal(b,s));
    assert.ok(g.cells.size>10,s.id);
    removeHeart(g);
  }
});
test('the atlas heart of Leviatham is behind the ribs, independent of tail damage',()=>{
  const g=leviathamGrid(build(()=>({}))),{a,f}=setup(g);
  assert.ok(Math.abs(g.heart.x-4320)<=120&&Math.abs(g.heart.z+390)<=120);
  const tail=[...g.cells.values()].find(c=>c.part==='tail');
  damage(a,{frame:f,cell:tail},1);
  assert.ok(a.wound.heart&&!a.wound.exposed&&mobility(a)<1);
  removeHeart(g);
});
test('debris rebounds off solid ground, loses speed and sinks more slowly in water',()=>{
  const p={...origin,size:.2,z:.125,u:1,v:0,w:-3,angle:0,spin:2,life:3};
  const dry=()=>({floor:0,water:-Infinity});
  integrate(p,.02,dry);assert.ok(p.z>=.1&&p.w>0&&p.u<1);
  const dryPart={...p,z:4,w:0},wet={...dryPart};
  integrate(dryPart,.35,dry);integrate(wet,.35,()=>({floor:0,water:8}));
  assert.ok(wet.z>dryPart.z&&wet.u<dryPart.u);
});
