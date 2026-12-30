import test from 'node:test';
import assert from 'node:assert/strict';
import {point,offset} from '../web/magic/coordinates.js';
import {contactPaths,movePebbles,touch,relax} from '../web/flora/motion.js';
import {branchMotion} from '../web/flora/branches.js';
import {bendGrass,uploadTilts} from '../web/grass/contact.js';
import {visibleRoots} from '../web/grass/visibility.js';
import {stoneBody,moveStone} from '../web/rocks/dynamics.js';

const origin={lon:6.911,lat:45.926};
const body=(x,y,z=10)=>({...point(origin,x,y),contact:{size:1,height:.7,z},fade:1});

test('A foot only loads nearby uncut stems, then they rise after the foot leaves',()=>{
  const c={draw:{instanceCount:3},mid:10,bounds:{radius:12},i:0,j:0,
    roots:new Float32Array([.1,.1,10,.2,.44,0,0,1,0,0,0, .7,.1,10,.2,.5,0,0,1,0,0,0,
      .1,.1,13,.2,.4,0,0,1,0,0,0, .09,.05,10,0,0,0,0,-1,0,0,0])};
  const chunks=new Map([['0/0',c]]),p={x:0,y:0};
  const paths=contactPaths()(origin,origin,{height:10,joints:{9:[.02,.1,.29]}},[],[],[],.016);
  assert.equal(bendGrass(chunks,p,paths,.08),1);
  const stem=c.stems.get(0),tilt=stem.x;
  assert.ok(tilt>.3);
  let gpu;
  c.slots=new Int32Array(4);
  visibleRoots(c.roots,p,20,[],new Float32Array(44),1,c.slots);
  c.tiltBuffer={copyFromArrayView:a=>gpu=a.slice()};
  uploadTilts(c);
  assert.ok(gpu[0]>0&&gpu.slice(1).every(x=>x===0));
  bendGrass(chunks,p,[],.25);
  assert.ok(stem.x>0&&stem.x<tilt);
  stem.x=1.14; stem.u=0;
  bendGrass(chunks,p,[],.001); uploadTilts(c);
  assert.equal(gpu[0],127);
  assert.equal(bendGrass(chunks,p,[],1),0);
  uploadTilts(c);
  assert.ok(gpu.every(x=>x===0));
});

test('All nearby animals sweep continuously. Changing observer or teleporting does not drag grass',()=>{
  const step=contactPaths(),actors=Array.from({length:19},(_,i)=>body(i,0));
  const run=q=>step(q,origin,null,actors,[],[],.05);
  assert.equal(run(origin).length,19);
  assert.equal(run(point(origin,2,0))[18].speed,0);
  Object.assign(actors[18],point(origin,19,0));
  const p=run(origin)[18];
  const hit=touch(p,18.5,0,10,.35);
  assert.ok(hit.x>.7);
  assert.equal(touch(p,18.5,0,11,.4),undefined);
  Object.assign(actors[18],origin);
  assert.equal(run(origin)[18].speed,0);
});

test('A bird brushes a branch, not its rigid trunk or grass six metres below',()=>{
  const step=contactPaths(),motion=branchMotion(),bird=body(0,0,16);
  bird.contact.wings=[[1.1,0,0]];
  const paths=step(origin,origin,null,[bird],[],[],.05);
  const tree={...origin,tree:true,angle:0,id:'T',z:10,height:10,i:0,reach:5,
    batch:{roots:new Float32Array(8),gone:new Set(),blocks:[[0,0,.4,.1,.1,.8,0],[.12,0,.6,.04,.04,.06,1]]}};
  assert.equal(motion([paths[0]],()=>[tree],.05).size,0);
  for(const p of paths)assert.equal(touch(p,p.x,p.y,10,.7),undefined);
  const s=motion(paths,()=>[tree],.05).get('T');
  assert.ok(s.data[4]>0);
  assert.equal(motion([],()=>[],2).size,0);
  tree.boxes=tree.batch.blocks.slice(0,1);
  assert.equal(motion(paths,()=>[tree],.05).size,0);
});

test('An animal rolls a pebble but cannot launch a boulder. Flying overhead and standing still impart no kick',()=>{
  const step=contactPaths(),a=body(-.3,0);
  const b=stoneBody(origin,.09,0,10),big=stoneBody(origin,1,0,10);
  const frame=()=>movePebbles(step(origin,origin,null,[a],[],[],.05),origin,[b,big]);
  assert.equal(frame(),0);
  Object.assign(a,point(origin,-.1,0));assert.equal(frame(),1);
  assert.ok(b.u>0&&b.moved&&!big.moved);
  moveStone(b,.08,()=>10,origin);
  assert.ok(offset(origin,b)[0]>0&&b.angle>0);
  assert.equal(frame(),0);
  a.contact.z=16;frame();Object.assign(a,point(origin,.1,0));
  assert.equal(frame(),0);
});

test('Spring response and recovery are consistent at 30 and 120 Hz',()=>{
  function simulate(hz){
    const s={x:0,y:0,u:0,v:0};
    for(let i=0;i<hz/2;i++){
      if(i<hz/5)s.hit={x:1,y:0};
      relax(s,1/hz,24);
    }
    return s.x;
  }
  assert.ok(Math.abs(simulate(30)-simulate(120))<1e-6);
});
