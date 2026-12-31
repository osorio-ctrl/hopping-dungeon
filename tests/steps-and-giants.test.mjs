import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,locomotion} from '../web/mage/motion.js';
import {branchMotion} from '../web/flora/branches.js';
import {giantContact,contactPatch} from '../web/moth/contact.js';
import {tremors,pawEvents} from '../web/moth/footfalls.js';
import {poseJob} from '../web/moth/wild-pose.js';
import {Steering,MothBack} from '../web/moth/steering.js';
import {landscape} from '../web/magic/field.js';
import {point,offset} from '../web/magic/coordinates.js';
import {network,stops} from '../web/caves/network.js';
import {shell} from '../web/caves/mesh.js';

const origin={lon:0,lat:0};
const player=()=>({...origin,body:locomotion(),walkZ:0});
test('the visual root crosses a full tread continuously and settles at rest',()=>{
  for(const hz of [30,60,120])for(const h of [-1,1]){
    const s=player(),ground=(x,y)=>({height:y>0?h:0,terrain:true});
    advance(s.body,s,{strength:1,direction:0},1/hz,ground);
    assert.ok(s.lat>0&&Math.abs(h+s.body.stepOffset)<.16);
    for(let i=0;i<hz;i++)advance(s.body,s,{strength:0,direction:0},1/hz,ground);
    assert.ok(Math.abs(s.body.stepOffset)<.001);
  }
});
test('a vertical contact depresses foliage even without lateral motion',()=>{
  const a={...origin,tree:false,id:'leaf',angle:0,height:1,reach:1,z:0,i:0,
    batch:{roots:new Float32Array(8),gone:new Set(),blocks:[[0,0,.5,.5,.5,.5,1]]}};
  const path={q:origin,x:0,y:0,z:.47,h:.34,r:.22,dx:0,dy:0,dz:-.12,speed:0,d:0};
  const apply=branchMotion();
  assert.ok(apply([path],()=>[a],.05).get('leaf').data[6]>.07);
  assert.equal(apply([],()=>[],1).size,0);
});
const block=(left,right,lo=0,hi=6)=>({id:0,left,right,back:-2,front:2,lo,hi});
const patch=(...boxes)=>({...origin,id:1,S:0,C:1,patch:new Map(boxes.map(b=>[b.id,b]))});
test('an animated flank can be climbed, carries the grip, and releases above the ground',()=>{
  const s=player(),c=giantContact(()=>0);
  c.update(s,patch(block(.4,6)),.02);
  const input={y:1,arms:true,jump:true,direction:Math.PI/2,strength:1};
  assert.ok(c.control(s,input,.02));
  input.jump=false;
  for(let i=0;i<20;i++)c.control(s,input,.02);
  c.update(s,patch(block(.9,6.5)),.02);
  assert.ok(s.walkZ>1.6&&offset(origin,s)[0]>.4);
  c.control(s,{...input,dive:true},.02);
  assert.ok(!s.body.ledge&&s.body.lift>1.6);
});
test('a descending paw ejects sideways through adjacent voxels without teleporting on top',()=>{
  const c=giantContact(()=>0),s=player();
  c.update(s,patch(block(-5,.4,4,80)),.05);
  c.update(s,patch(block(-5,.4,0,76),{...block(.4,1),id:1}),.05);
  assert.ok(offset(origin,s)[0]>1.2&&s.body.ragdoll);
  assert.equal(s.walkZ,0);
});
test('both real prey rigs supply finite contact geometry and a free area beyond them',()=>{
  for(const rabbit of [true,false]){
    const spine=new Steering(),frames=new MothBack().step(.01,1,{spine,air:0,pitch:0,lean:0},false,0);
    const a={...origin,z:13,rabbit,body:!rabbit,variant:0,mode:'walk',clock:1,time:1,phase:.2,leap:0,speed:1,air:0,links:spine.links};
    const pose=poseJob(a,{}),v={pose,spine,frames,shell:pose.body,u:{scaleMetres:1,bank:0,habit:{x:0,y:0,z:0},flight:0,clock:1,breath:0,tween:1}};
    const grid={...origin,r:90,grid:new Float32Array(81)};
    const hits=contactPatch(v,a,{...player(),walkZ:15},grid).patch;
    assert.ok(hits.size>0);
    const s={...player(),scout:{giant:a}},c=giantContact(()=>0);
    assert.ok(c.mount(s,contactPatch(v,a,s,grid,true),.02));
    assert.ok(s.scout.seated&&s.walkZ>13);
    assert.ok(Math.abs(c.surface(s,s,0).height-s.walkZ)<1e-5);
    for(const b of hits.values())assert.ok(Number.isFinite(b.hi+b.lo+b.right+b.left));
    assert.equal(contactPatch(v,a,{...player(),lon:.1},grid).patch.size,0);
  }
});
test('steps shake locally, a landing deforms the shared field only once per foot',()=>{
  const a={...origin,rabbit:true,age:1801,clock:1,heading:0,genes:1,phase:.49,leap:0,speed:20};
  const field=landscape(),shock=tremors(field,{});
  const event=pawEvents({...a,phase:.51},a)[0];
  const q=pawEvents({...a,leap:.79},a)[0].q;
  field.tick(.02,q);shock.tick([a],event.q,.01);a.phase=.51;shock.tick([a],event.q,.01);
  assert.ok(shock.power>0);assert.equal(field.delta(q),0);
  a.leap=.79;shock.tick([a],q,.02);field.tick(.02,q);
  const z=field.delta(q);
  assert.ok(field.crushed(q)&&z<-.2&&z>=-.6);
  shock.tick([a],q,.02);field.tick(.02,q);
  assert.equal(field.delta(q),z);
  shock.tick([a],point(q,1200,0),2);
  assert.ok(shock.power<.001);
});
test('a wet cave has no water polygons in the stone mesh or caps over exits',()=>{
  const net=network({...stops.gigante,kind:'gigante',featured:true},()=>300);
  const m=shell(net);
  assert.ok(m.pools>0);
  for(let i=3;i<m.vertices.length;i+=6)if(m.vertices[i]===6)assert.fail('painted water');
  for(const c of net.cells.values())if(c.open)assert.ok(!c.cap);
});

test('a sloped surface follows each triangle instead of the enclosing box',()=>{
  const s=player(),c=giantContact(()=>0),box=block(-2,2,0,6);
  box.vertices=Array.from({length:8},(_,i)=>[i&1?2:-2,(i&2?2:0)+(i&1?4:0),i&4?2:-2]);
  const p=patch(box);p.mesh={facets:p.patch,keys:[0]};
  s.walkZ=4;c.update(s,p,.02);
  assert.equal(c.surface(s,s,0).height,4);
  assert.ok(Math.abs(c.surface(s,point(s,1,0),0).height-5)<.01);
});
test('world climbing transfers a bestiary grip along a rendered flank',()=>{
  const s=player(),c=giantContact(()=>0),box=block(.4,6,0,10);
  box.vertices=Array.from({length:8},(_,i)=>[i&1?6:.4,i&2?10:0,i&4?2:-2]);
  const p=patch(box);p.mesh={facets:p.patch,keys:[0]};
  c.update(s,p,.02);
  const input={x:0,y:1,arms:true,jump:true,direction:Math.PI/2,strength:1};
  assert.ok(c.control(s,input,.02));
  input.jump=false;
  for(let i=0;i<26;i++)c.control(s,input,.02);
  assert.ok(s.body.ledge.climber.count>0&&s.walkZ>1.5);
});
