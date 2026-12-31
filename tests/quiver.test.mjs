import test from 'node:test';
import assert from 'node:assert/strict';
import {strike} from '../web/fauna/physics.js';
import {home,cable,pixel,electric} from '../web/mage/line.js';
import {absolute,relative,stun} from '../web/mage/tether.js';
import {carrots,carrotBlocks} from '../web/mage/carrots.js';
import {point,offset} from '../web/magic/coordinates.js';
import {weaponMesh} from '../web/mage/weapons.js';

test('a suspended cable keeps endpoint contacts, responds to weight and detects a moving anchor',()=>{
 const l=cable(60);
 assert.equal(l.count,60/pixel);
 const a=[0,0,4],b=[60,0,4];
 l.update(a,b,.016);
 const mid=l.sample(.5);
 for(let i=0;i<120;i++)l.update(a,b,1/60,.5,1.5);
 assert.deepEqual(l.sample(0),a);assert.deepEqual(l.sample(1),b);
 assert.ok(l.sample(.5)[2]<mid[2]);
 assert.ok(l.gait(.5,2).shake<.57);
 l.update(a,[60,1,4],.016,.5);
 assert.ok(l.gait(.5,2).shake>.57);
 for(let i=0;i<80;i++)l.update(a,[60,1,4],.08,.5);
 assert.ok(l.nodes.every(Number.isFinite));
 assert.ok(l.gait(.5,2).shake<.57);
});
test('guidance turns in flight without changing speed even behind the bow',()=>{
 for(const target of [[-5,0,0],[0,5,0],[0,0,5]]){
   const a={p:[0,0,0],v:[45,0,0]};
   home(a,target,.03);
   assert.ok(Math.abs(Math.hypot(...a.v)-45)<1e-5);
   assert.ok(a.v[0]<45&&a.v[0]>44);
   for(let i=0;i<30;i++)home(a,target,.03);
   assert.ok(a.v.reduce((dot,x,i)=>dot+x*target[i],0)>224);
 }
});
test('world and whale tether coordinates round trip',()=>{
 for(const o of [{lon:-43,lat:-20,z:40},{x:4500,y:-211,z:444}])
  assert.ok(relative(o,absolute(o,[10,23,-1])).every((x,i)=>Math.abs(x-[10,23,-1][i])<.001));
});
test('roots are sparse, dry, twenty metres long, and emit dust on extraction and dragging',()=>{
 const events=[],c=carrots(()=>58,()=>false,{quarry(){events.push('hole')}},{dust(p,burst){events.push(burst?'lift':'trail')}});
 const q={lon:5,lat:11,z:58};
 c.survey(q,.016);
 assert.ok(c.roots.size>0&&c.roots.size<35);
 const a=[...c.roots.values()][0],soil={...a};
 const layers=[];
 carrotBlocks(a,(p,w,d,h,col)=>{if(col>=0xe00000)layers.push(p[2]-h*.5,p[2]+h*.5)});
 assert.equal(Math.max(...layers)-Math.min(...layers),20);
 assert.equal(c.hit(a),a);
 const goal={...point(a,25,0),z:58,walkZ:58,body:{lift:0}};
 for(let i=0;i<80;i++)c.pull(a,goal,1,1/60);
 assert.equal(a.out,0);
 const tow=()=>{Object.assign(goal,point(goal,.14,0));c.pull(a,goal,1,1/60);c.step(goal,1/60)};
 for(let i=0;i<44;i++)tow();
 const progress=a.out;
 assert.ok(progress>0&&progress<1);
 for(let i=0;i<60;i++)c.pull(a,goal,1,1/60);
 assert.equal(a.out,progress);
 for(let i=0;i<178;i++)tow();
 assert.equal(a.out,1);
 assert.equal(events.filter(e=>e==='lift').length,1);
 assert.equal(events.filter(e=>e==='hole').length,1);
 assert.ok(events.filter(e=>e==='trail').length>2);
 assert.ok(offset(soil,a)[0]>3);
 assert.equal(c.food(q),a);
 c.consume(a);assert.equal(c.food(q),undefined);
 const lake=carrots(()=>58,()=>true);lake.survey(q,.02);
 assert.equal(lake.roots.size,0);
});
test('a tether can lift a fish without inflicting an injury or initiating an attack',()=>{
 const a={kind:'clownfish',variation:.22,hp:1,heading:0,towed:true,alt:-1};
 assert.ok(strike(a,0,0,0,0,Date.now()));
 assert.ok(a.ragdoll);
 assert.equal(a.hp,1);
 assert.ok(!a.retaliate&&!a.wound);
});
test('the discharge is nonlethal, timed, and the electric arc fits in the shared mesh',()=>{
 const a={hp:.56},start=performance.now();
 assert.ok(stun(a));
 assert.ok(a.stiffUntil>=start+4000&&a.stiffUntil<=performance.now()+4000);
 assert.equal(a.hp,.56);assert.equal(stun({dead:true}),false);
 const mesh=weaponMesh(24000);
 electric(mesh,[2,3,4],1,.1);
 const old=mesh.array().slice();mesh.clear();electric(mesh,[2,3,4],1,.3);
 assert.ok(old.length>0&&old.every(Number.isFinite)&&mesh.array().some((x,i)=>x!==old[i]));
});
