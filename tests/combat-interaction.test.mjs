import test from 'node:test';
import assert from 'node:assert/strict';
import {capture,closest,restraint} from '../web/fauna/contact.js';
import {beginAttack,threaten} from '../web/fauna/attacks.js';
import {wrap} from '../web/fauna/reach.js';
import {hydraulics} from '../web/leviatham/hydraulics.js';
import {migratingSpine} from '../web/leviatham/motion.js';
import {waveField} from '../web/water/waves.js';
import {point} from '../web/magic/coordinates.js';

test('Swept extremities hit during crossing, miss beyond reach, and release a grip on dodge',()=>{
  assert.ok(closest([-2,0,-1],[2,0,3],2).distance<1e-6);
  assert.equal(closest([0,0,4],[0,0,3],2).distance,1);
  const player={lon:0,lat:0,walkZ:0,body:{}};
  const s={size:2,body:'octopus'},a={lon:0,lat:0};
  const rig={joints:[{name:'arm',ends:[{x:0,y:0,z:1}]}]};
  let hits=0;
  for(const miss of [true,false]){
    const p=beginAttack(a,s,1);
    Object.assign(p,{hostile:true,bearing:0,time:p.wind-.05});
    for(const x of [-1,1]){
      capture(a,s,rig,{anchor:{...player,z:0},scale:1,transform:()=>[x,miss?1:0,1]});
      p.time+=.02;
    }
    for(let i=0;i<4;i++)threaten(a,s,player,.035,true,.6,2,0,()=>hits++,true);
    assert.equal(hits,miss?0:1);
  }
  assert.ok(restraint(player,.02)<.3);
  player.body.roll=.2;
  assert.equal(restraint(player,.02),1);
});

test('Round contact rolls over the crown instead of treating it as an infinite trunk',()=>{
 const p=[.2,0,.9];
 const a=wrap(p,[0,0,0,1,1],.16,1,0);
 const b=wrap(p,[0,0,0,1,0],.16,1,0);
 assert.ok(a[2]>0&&b[2]<0);
 assert.ok(Math.abs(Math.hypot(...p.map((x,i)=>x+a[i]))-1.012)<1e-6);
});

test('A real sea trough has two raised banks and releases its pressure',()=>{
 const flow=hydraulics({landscape:[]}),solve=migratingSpine();
 const p={pitch:0,z:0,speed:0,heading:0,beat:.4};
 flow.force={...p,id:'jet',f:1,beam:[[[0,6400,10],[0,8500,-50]]]};
 for(let i=0;i<10;i++)flow.update(.08,solve(.4,0,p),p);
 const before=flow.seaAt(-7400,0)[0];
 assert.ok(before< -100);
 for(const side of [-1,1])assert.ok(flow.seaAt(-7400,side*300)[0]>15);
 flow.force=null;
 for(let i=0;i<34;i++)flow.update(.08,solve(.4,0,p),p);
 assert.ok(flow.seaAt(-7400,0)[0]>before);
 assert.ok(Math.abs(flow.inventory())<.02);
 const w=waveField(),q={lon:0,lat:0};
 w.center(q,0,()=>true);
 w.divide(point(q,0,-18),point(q,0,18),1);
 assert.ok(Math.abs(w.v.reduce((x,y)=>x+y,0))<.001);
 w.step(.05,q,()=>({u:0,v:0}),false);
 assert.ok(w.height(q)<0&&w.height(point(q,2.5,0))>0);
});

test('Tidal packets rise to the live head height with no added water',()=>{
 const flow=hydraulics({landscape:[]}),solve=migratingSpine();
 const p={pitch:1.29,z:1200,speed:0,heading:0,beat:.4};
 flow.force={...p,id:'surge',f:1,beam:[]};
 let head;
 for(let i=0;i<36;i++){
   const bones=solve(p.beat,p.pitch,p);
   head=p.z+bones[13]*Math.cos(p.pitch)-bones[12]*Math.sin(p.pitch);
   flow.update(.08,bones,p);
 }
 const top=Math.max(...flow.parts.filter(p=>p.stream==='tidal').map(p=>p.y));
 assert.ok(Math.abs(top/head-1)<.05);
 assert.ok(Math.abs(flow.inventory())<.02);
});
