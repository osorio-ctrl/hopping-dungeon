import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {survey} from '../web/leviatham/v7/survey.js';
import {boarded,session,tight,lens} from '../web/leviatham/v7/runtime.js';
import {strideOnDeck} from '../web/leviatham/footing.js';
import {residents} from '../web/leviatham/valleyFauna.js';
const data=await survey(readFileSync(new URL('../web/leviatham/v7/atlas.html',import.meta.url),'utf8'));
function start(id){
 const deck={placed:true,x:7296,y:951,z:-400,travel:0},state={deck,heading:0,range:13,tilt:38};
 session(data).start(state,id);return [deck,deck.v7,state]
}
test('A spectator, a climber and an escort cannot reveal the city',()=>{
 for(let q of [null,{},{placed:true,flank:1},{placed:true,wall:{}},{placed:true,escort:1}])assert.equal(boarded(q),false);
 assert.ok(boarded({placed:true,inside:true}));
});
test('Original V7 registry and transport survive the import',()=>{
 assert.equal(new Set(data.plots.map(p=>p.id)).size,2247);
 assert.equal(data.routes.length,168);
 for(let name of ['Universidad','Escuela','Iglesia','Tienda de tecnología'])assert.ok(data.plots.some(p=>p.use===name),name);
 for(let k of ['Estación','Metro','Cloaca','Puente'])assert.ok(data.routes.some(r=>r.kind===k));
});
test('Deck movement uses the real floor and a damaged wall stays damaged on returning',()=>{
 const [q,v,s]=start('V0891');
 const r=v.room,m=r.m,f=m.floors[0],block=f.scene.supports[0];
 assert.ok(r&&block);
 v.step(.016,null);
 const input={direction:0,strength:1,remaining:200};
 strideOnDeck(v,q,s.body,input,.016);v.step(.016,input);
 assert.ok(Number.isFinite(q.y+q.x+q.z));
 assert.ok(v.hit(m.originXYZ[0]+block.x,m.originXYZ[1]+1,m.originXYZ[2]+block.z,2));
 assert.ok(block.dead);
 v.leave();assert.equal(v.room,null);v.goto('V0891');
 assert.equal(v.room,r);assert.ok(block.dead);
 v.goto('lomo');assert.equal(q.v7,undefined);assert.equal(q.x,7296);
});
test('Collapse hands altitude back to the player and blocks entry into rubble',()=>{
 const [q,v,s]=start(data.plots.find(p=>p.spec.floors>1).id),r=v.room;
 assert.ok(v.enter(r,1));const y=q.y;v.fall();
 assert.ok(!v.cut&&v.hold&&!v.room);assert.equal(s.body.lift+q.y,y);
 assert.ok(!v.enter(r));for(let i=0;i<220;i++)v.step(.033);
 assert.ok(!v.room&&!v.hold&&r.fall.floors.every(f=>f.state==='escombro'));
});
test('Only confined tunnels trigger section mode',()=>{
 const cell={x:0,y:0,ceiling:8,floor:0},net={step:1,sample:()=>cell};
 assert.ok(!tight(net,cell));net.sample=()=>null;
 assert.ok(tight(net,cell));assert.ok(!tight(net,{...cell,open:true}));
 assert.ok(!tight({...net,kind:'barranco'},cell));
 const cam={pitch:.7,range:14};
 assert.equal(lens(cam,{},.05,false),cam);
 assert.ok(lens(cam,{tilt:45,heading:0,range:14},.05,true).pitch>.7);
});
test('Original cave and route meshes have a walkable arrival',()=>{
 const [q,v]=start('cueva-1');
 assert.ok(v.cave.mesh.vertices.length&&v.cave.net.cells.size);
 assert.ok(Number.isFinite(v.sample(q.x,q.z,q.y).height));
 for(let k of ['Estación','Metro','Cloaca','Puente']){
 v.goto(data.routes.find(r=>r.kind===k).id);v.step(.02);
 assert.equal(v.cut,k==='Cloaca');assert.ok(Number.isFinite(v.sample(q.x,q.z,q.y).height),k)
 }
});
test('Birds use the flight solver and marine residents swim below the local surface',()=>{
 const local=residents(),q={x:0,z:0,y:0};
 const land={zone:'a',groundAt:()=>({height:0,terrain:true})};
 let group;for(let i=0;i<15;i++)group=local(land,q,.05,i*50,Date.now());
 assert.ok(group.some(a=>a.alt>0));assert.ok(group.every(a=>Number.isFinite(a.x+a.z+a.alt)));
 const sea={zone:'b',groundAt:()=>({height:-50,level:0})};
 assert.ok(local(sea,q,.05,800,Date.now()).some(a=>a.alt<0&&a.g.water));
});

import {square} from '../web/leviatham/v7/rail.js';
import {vehicleRide} from '../web/leviatham/v7/metro.js';
import {marketCars,stepCar,coach} from '../web/leviatham/v7/streetCars.js';
test('Live lines serve only settled islands, the cave towns and the plaza at street grade',()=>{
 const {stops,edges}=data.rail;
 assert.equal(stops.size,42);
 const reach=new Set([stops.get(42)]);
 for(const n of reach){
   const [x,y,z]=n.p;
   assert.ok(n.station===42||data.plots.some(p=>p.district===n.station));
   data.focus(x,y,z,n.id);
   assert.equal(data.chart.sample(x,z).height,y);
   for(const e of n.exits)reach.add(e.to);
 }
 assert.equal(reach.size,42);
 for(let i=0;i<41;i++)assert.ok(reach.has(stops.get(i)));
 assert.equal([...reach].filter(n=>n.cave).length,20);
 for(const edge of edges){
   const {samples:p,length,at}=edge.curve;
   assert.deepEqual(p[0],edge.a.p);assert.deepEqual(p.at(-1),edge.b.p);
   assert.ok(Number.isFinite(length)&&length>0);
   for(let i=1;i<p.length;i++){
     const a=p[i-1],b=p[i],c=p[i+1];
     const d=Math.hypot(a[0]-b[0],a[2]-b[2]);
     assert.ok(d>0&&Math.abs(b[1]-a[1])/d<.14,edge.id);
     if(c)assert.ok(((b[0]-a[0])*(c[0]-b[0])+(b[2]-a[2])*(c[2]-b[2]))/d/Math.hypot(b[0]-c[0],b[2]-c[2])>.98,edge.id);
   }
   for(const n of [edge.a,edge.b]){
     const q={},t=vehicleRide(q,n.exits.find(e=>e.edge===edge));
     t.step(5,{});assert.deepEqual([q.x,q.y,q.z],n.p);
     t.step(2,{climbAxis:1});t.step(2,{});
     assert.equal(t.velocity,0);
     assert.ok(Math.abs(t.odometer-24)<.01);
     const s=t.position;t.step(9);assert.equal(t.position,s);
     t.step(1,{climbAxis:-1});
     assert.ok(Math.abs(Math.abs(s-t.position)-4)<.01);
     assert.ok(at(t.position-17).every(Number.isFinite)&&at(t.position+17).every(Number.isFinite));
   }
 }
});
test('A driver can pass a station, reverse and get out onto the same street',()=>{
 const [q,v]=start('plaza');
 q.z=square.z+5;
 const exit=v.suggest(Math.PI/2);
 assert.equal(exit.edge.id,'M1-8');assert.ok(v.depart(exit));
 assert.ok(v.ride.vehicle&&!v.cancelTravel()&&!v.cut);
 v.step(60);assert.equal(v.ride.position,0);
 const t=v.ride;
 let i=0;
 while(t.edge===exit.edge&&i++<1000){
   const {x,y,z}=q;
   v.step(.05,{climbAxis:1,strength:1});
   assert.ok(Math.hypot(q.x-x,q.y-y,q.z-z)<2.001);
   assert.equal(v,q.v7);
 }
 assert.notEqual(t.edge,exit.edge);
 v.step(3);assert.equal(t.velocity,0);assert.ok(!v.alight());
 for(let j=0;j<182;j++)v.step(1/60,{climbAxis:-1,strength:1});
 v.step(3);assert.equal(t.platform()?.station,5);
 assert.ok(v.alight()&&!v.ride&&!v.route&&!v.cut);
 assert.equal(q.y,v.sample(q.x,q.z).height);
 assert.ok(v.options().includes(exit.to.exits.find(e=>e.edge===exit.edge)));
});
test('Ground is finite on every neighbourhood grid and the rendered tread equals the collision surface',()=>{
 for(const s of data.infra.stations){
   const [a,h,b]=s.entry;
   data.focus(a,h,b,'acceso-'+s.id);
   for(let i=-128;i<=128;i+=8)for(let j=-128;j<=128;j+=8){
     const x=a+i,z=b+j,y=data.chart.sample(x,z).height;
     assert.ok(Number.isFinite(y)&&Math.abs(y-data.chart.layer)<=13,s.name);
     assert.ok(Math.abs(data.chart.elevation(x,z)-y)<.002);
   }
 }
});
test('Street vehicles use the existing fleet and release beside the stop',()=>{
 for(const car of marketCars()){
   const [q,v,state]=start('plaza');
   assert.ok(coach(car.type,.05625).length>80);
   q.vehicle=car;
   for(let i=0;i<1200&&q.vehicle;i++)stepCar(q,state,car,.016);
   assert.ok(!q.vehicle&&car.s===car.curve.length);
   assert.ok(Math.hypot(q.x-car.x,q.z-car.z)>car.spec.w*.5);
 }
});

import {Trial} from '../web/leviatham/v7/sim.js';
import {gunzipSync} from 'node:zlib';
test('Market cars clear the real V7 buildings and plaza furniture around both bends',()=>{
 const src=readFileSync(new URL('../web/leviatham/abyss.b64',import.meta.url),'utf8');
 const {walls}=JSON.parse(gunzipSync(Buffer.from(src,'base64')));
 const plots=data.nearby(square.x,square.z,100).filter(p=>Math.abs(p.floor-square.y)<4);
 assert.ok(plots.length&&walls.length);
 for(const {curve,spec} of marketCars()){
   const l=spec.l/2+.35,w=spec.w/2+.35;
   const nx=Math.ceil(8*l),nz=Math.ceil(8*w);
   for(let i=0;i<=Math.ceil(curve.length*4);i++){
     const s=Math.min(i/4,curve.length),[x,,z]=curve.at(s),a=curve.at(s-2),b=curve.at(s+2);
     const angle=Math.atan2(b[2]-a[2],b[0]-a[0]),c=Math.cos(angle),d=Math.sin(angle);
     for(let j=0;j<=nx;j++)for(let k=0;k<=nz;k++){
       const u=l*(2*j/nx-1),v=w*(2*k/nz-1),X=x+u*c-v*d,Z=z+v*c+u*d;
       for(const p of plots)assert.ok(!Trial.inside(X,Z,p.foot),p.id);
       for(const [px,pz,hw,hd] of walls)assert.ok(Math.abs(X-square.x-px)>=hw||Math.abs(Z-square.z-pz)>=hd);
     }
   }
 }
});
test('Walking downhill keeps the same loaded district until an explicit level change',()=>{
 const [q,v,state]=start('plaza'),layer=v.chart.layer;
 const x=4646.92,z=-640.25;
 Object.assign(q,{x,z,y:v.chart.sample(x,z).height});
 v.step(1/60);
 assert.equal(v.chart.layer,layer);
 const startY=q.y;
 strideOnDeck(v,q,state.body,{strength:1,direction:Math.PI/2,canGrip:false},.06);
 assert.ok(q.x>=4647&&q.y<startY&&state.body.lift>0);
 for(let i=0;i<90;i++){
   strideOnDeck(v,q,state.body,{strength:0,direction:0,canGrip:false},1/60);
   v.step(1/60);
   assert.equal(v.chart.layer,layer);
 }
 assert.equal(state.body.lift,0);
 assert.equal(q.y,v.chart.elevation(Math.floor(q.x*2)/2+.25,Math.floor(q.z*2)/2+.25));
 v.goto('acceso-0');assert.notEqual(v.chart.layer,layer);
});
test('Street colliders hit the visible half-metre column even along parcel edges',()=>{
 for(const i of [0,5,14,19,42]){
   const [a,y,b]=i===42?[4600,-383.7,-712]:data.infra.stations[i].entry;
   data.focus(a,y,b,'acceso-'+i);
   for(let u=-105;u<=105;u+=3)for(let w=-105;w<=105;w+=3){
     const x=Math.floor(a)+u,z=Math.floor(b)+w;
     assert.ok(Math.abs(data.chart.sample(x+.48,z+.48).height-data.chart.elevation(x+.25,z+.25))<.002);
   }
 }
});
test('Every through service leaves on the opposite side and trains stay parked after a transfer',()=>{
 for(const line of data.rail.lines)for(let i=1;i<line.length-1;i++){
   const n=line[i],side=to=>n.exits.find(e=>e.to===to).side;
   assert.notEqual(side(line[i-1]),side(line[i+1]),n.name);
 }
 const [q,v]=start('plaza');
 q.z=square.z+5;
 assert.ok(v.depart(v.suggest(Math.PI/2)));
 v.step(1,{climbAxis:1});v.step(2);
 const {x,y,z}=q;
 assert.ok(v.alight());
 const next=v.options().find(e=>e.edge.line===3);
 assert.ok(v.depart(next));
 assert.ok(Math.hypot(x-q.x,y-q.y,z-q.z)<.001);
});
test('The actual V7 carriage envelope clears the relocated building footprints',()=>{
 for(const edge of data.rail.edges){
   for(let i=0;i<edge.curve.length;i+=2){
     const [x,y,z]=edge.curve.at(i);
     for(const p of data.nearby(x,z,4)){
       if(p.floor>y+7||p.floor+p.spec.height<y)continue;
       const X=p.foot.map(a=>a[0]),Z=p.foot.map(a=>a[1]);
       assert.ok(x<Math.min(...X)-3||x>Math.max(...X)+3||z<Math.min(...Z)-3||z>Math.max(...Z)+3,p.id+' on '+edge.id);
     }
   }
 }
});
