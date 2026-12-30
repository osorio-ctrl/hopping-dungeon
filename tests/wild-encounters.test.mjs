import test from 'node:test';
import assert from 'node:assert/strict';
import {animal,cellAt,delta,distance,shift,simulate} from '../web/fauna/ecology.js';
import {species} from '../web/fauna/species.js';
import {advance,refine,survey,surveyHeight,territory,bodyBase} from '../web/moth/range.js';
import {plume} from '../web/moth/dust.js';
import {animate} from '../web/moth/wild-pose.js';
import {notice} from '../web/fauna/attention.js';
import {tremors,pawEvents} from '../web/moth/footfalls.js';
import {harvestLog} from '../web/combat/harvest.js';

const origin=cellAt(7,46),utc=Date.UTC(2026,5,15,12);
test('a mature plume has a dense core above 100 m even for a juvenile forepaw',()=>{
  for(const r of [13,40,55,63])for(const t of [.3,.4,.5,.6,.7]){
    const walk=plume(r,false,t),jump=plume(r,true,t);
    for(const b of [walk,jump])assert.ok(b.height+.4*b.radius>100);
    assert.ok(jump.height>walk.height);
    const skirt=plume(r,false,t,0,true);
    assert.ok(2*(skirt.reach+skirt.radius)>440);
    assert.ok(skirt.height<skirt.radius);
  }
});
const sea=()=>({water:true,h:0,depth:45,metres:45});
const hill=p=>({h:1300+.47*delta(origin,p).dy,wet:false});
function giant(rabbit,land=hill){
  const c=territory({...origin,x:1,y:2});
  const a={...origin,id:'local',age:2200,genes:1,variant:0,clock:0,phase:0,time:0,
    heading:0,course:0,turn:0,mode:rabbit?'walk':'fly',rabbit,air:rabbit?0:1,
    z:land(origin).h+(rabbit?0:350),speed:0,leap:0,hunger:.2,fatigue:.12,cool:0};
  c.animals=[a];
  const ctx={utc,land,food:()=>true,cache:new WeakMap(),others:c.animals};
  return {a,ctx,tick:()=>advance([c],ctx,.04)};
}
test('a rabbit climbs a 47% grade, leaps, grazes and rests with the local sun below the horizon',()=>{
  const {a,ctx,tick}=giant(true);
  const start=a.z;let rise=0,peak=0,grazed=false;
  for(let i=0;i<850;i++){
    tick();rise=Math.max(rise,a.z-start);peak=Math.max(peak,bodyBase(a)-a.z);
    grazed||=a.mode==='graze';
  }
  assert.ok(rise>80&&peak>200&&grazed);
  ctx.sun={x:0,y:0,z:-1};
  for(let i=0;i<500;i++)tick();
  assert.equal(a.mode,'sleep');assert.ok(a.speed<.001);
});
test('nearby ground detail replaces the coarse sample under the walker and blends at the edge',()=>{
  const {a}=giant(true),s=survey(a,hill);
  const q=shift(a,33,14),{dx,dy}=delta(s,q);
  const outer=surveyHeight(s,dx+55,dy);
  refine(s,q,()=>1490);
  assert.ok(Math.abs(surveyHeight(s,dx,dy)-1490)<.01);
  assert.equal(surveyHeight(s,dx+55,dy),outer);
});
test('a healthy moth descends, walks using alternating planted feet, then flies again',()=>{
  const {a,tick}=giant(false,()=>({h:1200,wet:false}));
  const rig={};let start,last,up=false,walked=0,moved=false;
  for(let i=0;i<1900;i++){
    tick();
    if(a.mode==='walk'&&a.air<.01){
      start??={...a};
      walked=Math.max(walked,distance(start,a));
      const data=animate(a,rig);
      if(last&&data.some((x,i)=>i%16===2&&Math.abs(x-last[i])>.03))moved=true;
      last=data;
    }
    if(start&&a.air>.9)up=true;
  }
  assert.ok(walked>60&&moved&&up);
});
test('a dolphin watches, closes the gap, then flees when crowded, without entering combat',()=>{
  const a=animal(species['bottlenose-dolphin'],'d',origin,utc,.76,0);
  const c={...origin,at:utc,animals:[a],detritus:[],food:.7,fertility:.4};
  const player={...shift(a,11,0),body:{swimming:true,depth:2}};
  const actions=new Set();
  let closest=Infinity;
  for(let i=0;i<67;i++){
    player.body.depth=-a.alt;
    simulate([c],origin,utc,.1,sea,player);
    actions.add(a.action);closest=Math.min(closest,distance(a,player));assert.ok(!a.huntPlayer);
  }
  assert.ok(actions.has('observar')&&actions.has('acercarse')&&closest<9);
  Object.assign(player,shift(a,.9,0));player.body.depth=-a.alt;
  simulate([c],origin,utc,.1,sea,player);
  assert.equal(a.action,'huida');
});
test('a cautious bird notices a walker before bolting and ignores detached cameras and ridges',()=>{
  const s=species['kelp-gull'],a=animal(s,'bird',origin,utc,.43,0),flat=()=>({h:10,water:false});
  const p={...shift(a,12,0),walkZ:10};
  assert.equal(notice(a,s,p,.1,flat).kind,'observar');
  Object.assign(p,shift(a,5,0));
  assert.equal(notice(a,s,p,.1,flat).kind,'huida');
  assert.equal(notice(a,s,{...p,free:true},.1,flat),undefined);
  assert.equal(notice(a,s,p,.1,q=>({h:q===a?10:22})),undefined);
});
test('walking triggers local dust and a bounded tremor, clearing trunks without cutting the terrain',()=>{
  const {a}=giant(true);
  const harvest=harvestLog('test-giants'),hits=[];
  a.phase=.49;a.speed=21;
  const p=pawEvents({...a,phase:.51},a)[0].q;
  const shock=tremors({stomp(){assert.fail()}},{},(q,r,jump)=>{
    hits.push({q,r,jump});harvest.crush(['a','b']);
  });
  shock.tick([a],p,.04);a.phase=.51;shock.tick([a],p,.04);
  assert.ok(shock.power>.05&&shock.power<.1);
  assert.equal(hits.length,1);assert.equal(hits[0].jump,false);
  assert.equal(harvest.remaining('b'),0);assert.equal(harvest.remaining('c'),1);
});
