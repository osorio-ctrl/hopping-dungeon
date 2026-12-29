import test from 'node:test';
import assert from 'node:assert/strict';
import {capture,closest,restraint} from '../web/fauna/contact.js';
import {beginAttack,threaten} from '../web/fauna/attacks.js';
import {wrap} from '../web/fauna/reach.js';
import {cyclone,start,resolve,steer,geo} from '../web/leviatham/battle.js';
import {migration} from '../web/leviatham/migration.js';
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

test('Atmospheric advection bends the same column that supplies rotation',()=>{
 const a={side:-1,charge:1};
 for(let i=0;i<90;i++)cyclone(a,{u:12,v:-6,rh:84,w:1,turb:55},1/60);
 assert.ok(a.column.spin<0&&a.column.phase<0&&a.column.lift>0);
 assert.ok(a.column.x>0&&a.column.y<0&&a.column.wet>.8);
});

test('Lightning and meteorites commit once per impact, never in the inspector',()=>{
 for(const id of ['rocks','storm'])for(const preview of [false,true]){
   const base=migration(Date.parse('2026-12-29T23:00:00Z'));
   const target=geo(base,[300,2300,30-base.z]),player={...target,walkZ:30,body:{}};
   const a=start(id,base,target,preview,false),solve=migratingSpine();
   let strikes=0;
   const field={squall:{},impactSurface:()=>({z:30}),bossImpact:q=>{assert.equal(q.z,30);strikes++}};
   for(let i=0;i<115;i++){
     const p={...base};
     if(!steer(a,p,player,.08))break;
     resolve(a,p,solve(p.beat,p.pitch,p,a.strike),player,.08,{},{},()=>{},field);
   }
   assert.ok(a.stones.length>2);
   assert.equal(strikes,preview?0:a.stones.length);
 }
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

test('Pressure must sweep a swimming target even when a pillar advances hundreds of metres per tick',()=>{
  for(const id of ['surge','jet','vents']){
    const flow=hydraulics({landscape:[]}),solve=migratingSpine(),base=migration(Date.parse('2026-12-29T23:00:00Z'));
    const target=geo(base,[5200,-6100,-base.z]),player={...target,walkZ:0,body:{swimming:true}};
    const a=start(id,base,target,false,true);
    let hits=0,high=0,head=0,min=99;
    for(let i=0;i<92;i++){
     const p={...base};
     if(!steer(a,p,player,.08))break;
     const bones=solve(p.beat,p.pitch,p,a.strike);
     resolve(a,p,bones,player,.08,flow,{disturb(){}},()=>hits++,{});
     flow.update(.08,bones,p);
     if(a.age>0&&a.age<a.duration){head=Math.max(head,p.z+bones[13]*Math.cos(p.pitch)-bones[12]*Math.sin(p.pitch));high=Math.max(high,...flow.parts.filter(v=>v.stream).map(v=>v.y));min=Math.min(min,flow.seaAt(-8200,0)[0])}
    }
    assert.ok(hits>0,id);
    assert.ok(Math.abs(flow.inventory())<.02);
    if(id==='jet')assert.ok(min< -100);
    if(id==='surge')assert.ok(Math.abs(high/head-1)<.05);
  }
});
