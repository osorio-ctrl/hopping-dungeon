import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from '../web/leviatham/geometry.js';
import {loadDorsal} from '../web/leviatham/wild.js';
import {streetMap} from '../web/leviatham/footing.js';
import {banks} from '../web/leviatham/riverBanks.js';
import {escort} from '../web/leviatham/escort.js';
import {deckSPH} from '../web/leviatham/deckSPH.js';
import {migratingSpine} from '../web/leviatham/motion.js';

import {deckLayers,translucentWater} from '../web/leviatham/landRenderer.js';
import {deckFade} from '../web/leviatham/deckFade.js';
import {streetFrame} from '../web/leviatham/footing.js';
import {deckDrops} from '../web/leviatham/inkSurface.js';

const requested=[];
const model=build(await loadDorsal(path=>{
 requested.push(path);
 return new Response(readFileSync('web/'+path)).body;
}));
test('both live cameras use the uninhabited bed and load the valley and the Earth elevation data',()=>{
 assert.deepEqual(requested,['leviatham/valley.bin','terrain/regions/aconcagua/metadata.json','terrain/regions/aconcagua/elevation.bin']);
 for(const f of ['viewer','world'])assert.match(readFileSync('web/leviatham/'+f+'.js','utf8'),/from '.\/wild.js'/);
 assert.equal(model.trees,0);
 assert.equal(model.count,28086);
 assert.ok(!model.city.blocks&&!model.city.lanes&&!model.traffic);
 assert.ok(escort(false).length>9&&escort(false).every(a=>!a.resident));
 for(const p of model.landscape){
   assert.doesNotMatch(p.name,/ROAD|RAIL|Barrios|trees|understory|grass|Acceso|Paseo|Bulevar/);
   assert.ok(p.mesh.points.every(Number.isFinite));
   assert.ok(p.mesh.indices.every(i=>i*11<p.mesh.points.length));
 }
});
test('the river follows the original banks, with continuous relief on both sides',()=>{
 const map=streetMap(model);
 for(let i=6;i<=124;i++){
   const x=3000+20*i,[lo,hi]=banks[i];
   assert.ok(model.floor(x,(lo+hi)/2)<1110);
   for(const z of [lo-240,hi+240]){
     const h=model.floor(x,z);
     assert.ok(h>1120);
     const tread=map.sample(x,z);
     assert.ok(tread.terrain&&tread.height>1110&&tread.height%.25===0);
   }
   for(let z=-1240;z<=1240;z+=35)assert.ok(Number.isFinite(model.floor(x,z)));
 }
 assert.ok(model.floor(7310,0)<948&&model.floor(7300,980)>948);
});
test('the existing particle solver accepts the new bed through a dive and emersion',()=>{
 const sim=deckSPH(model),pose=migratingSpine();
 assert.ok(sim.water.initial>1000);
 for(const z of [6800,0,-2500,0,6800]){
   sim.update(1/60,pose(1,0),{z,pitch:0},[0,0],()=>{});
   assert.ok(sim.pack({x:0,y:1},[]).every(Number.isFinite));
 }
});

test('the central lattice meets the remaining survey on every edge',()=>{
 const {points:p,indices:idx}=model.landscape.find(part=>part.name.startsWith('Valle')).mesh;
 const edges=new Map();
 for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++){
   const a=idx[i+k],b=idx[i+(k+1)%3];
   if(p[a*11]<2900||p[a*11]>5700||Math.abs(p[a*11+2])>1390||
      p[b*11]<2900||p[b*11]>5700||Math.abs(p[b*11+2])>1390)continue;
   const key=Math.min(a,b)*p.length+Math.max(a,b);
   edges.set(key,(edges.get(key)??0)+1);
 }
 assert.ok(edges.size>50000);
 assert.equal([...edges.values()].filter(v=>v!==2).length,0);
 for(const x of [2939,2940,2941,5659,5660,5661]){
   for(let z=-1360;z<=1360;z+=2)assert.ok(Number.isFinite(model.floor(x,z)));
 }
});

test('the same Earth terrain model follows its measured guide, independently of the camera',async()=>{
 const {earthBed}=await import('../web/leviatham/earthBed.js');
 const read=name=>new Response(readFileSync('web/'+name)).body;
 const sample=await earthBed(read);
 // At this distance from the channel, only the regional relief controls height.
 for(const x of [3300,4100,4900,5400]){
   const z=1060;
   assert.ok(Math.abs(model.floor(x,z)-(1128+470*sample(x,z)))<.001);
 }
 const flat=await earthBed(name=>name.endsWith('.bin')
   ?new Response(new Uint8Array(readFileSync('web/'+name).length)).body:read(name));
 assert.ok(Math.abs(flat(4100,1060)-sample(4100,1060))>.01);
});

test('the two cameras reuse the actual wet meshes while SPH keeps its original seeds',()=>{
 const sim=deckSPH(model);
 const sheets=deckLayers(model).filter(p=>p.mesh.points[6]===4);
 assert.equal(sheets.length,3);
 for(const p of sheets){
   assert.match(p.name,/^(Manantial|Lago|WATER)/);
   assert.equal(translucentWater(p),false,'the continuous sheet must write depth before the town and hull');
   const seed=model.landscape.find(q=>q.mesh===p.mesh);
   assert.equal(seed.count,0);
   assert.equal(p.count,seed.mesh.indices.length);
   assert.ok(p.count>0);
 }
 assert.ok(sim.water.initial>1000);
});
test('boarding hides only the deck draw packet, not sea spray, pressure jets or physics',()=>{
 const sim=deckSPH(model);
 sim.update(1/60,migratingSpine()(1,0),{z:6800,pitch:0},[0,0],()=>{});
 const course={x:0,y:1};
 const spray=['pressure','tidal'].map(stream=>({stream,x:1,y:500,z:1,u:0,v:0,w:0,m3:10}));
 const pack=()=>sim.pack(course,spray);
 const original=pack().slice(),end=sim.end;
 assert.ok(end>0);
 assert.equal(original.length,end+10);
 const half=deckDrops(pack(),end,.5);
 assert.deepEqual(half,original); // opacity only, never shrink the drops
 assert.deepEqual(half.subarray(end),original.subarray(end));
 assert.deepEqual(deckDrops(pack(),end,0),original.subarray(end));
 assert.deepEqual(deckDrops(pack(),end,1),original);
});

test('camera proximity alone fades SPH smoothly on the moving river in both directions',()=>{
 const fade=deckFade(deckLayers(model));
 const spine=migratingSpine()(1,.4);
 const eye=metres=>streetFrame(spine,4380,1110+metres,(banks[69][0]+banks[69][1])/2).pos;
 const near=eye(20),far=eye(3200);
 assert.equal(fade.update(spine,far,null,false,0),1);
 for(const [camera,target] of [[near,0],[far,1]]){
   let last=1-target;
   for(let i=0;i<65;i++){
     const value=fade.update(spine,camera,null,false,1/60);
     assert.ok(Math.abs(value-last)<.031);
     assert.ok(target?value>=last:value<=last);
     last=value;
   }
   assert.equal(last,target);
   assert.equal(fade.changing,false);
 }
 assert.ok(fade.update(spine,near,null,false,5)>.95);
 for(let i=0;i<12;i++)fade.update(spine,far,near,false,.1);
 assert.equal(fade.update(spine,far,near,false,.1),0);
 assert.equal(fade.update(spine,far,null,true,.1),0);
});
test('an intermediate zoom holds a partial opacity even with time paused',()=>{
 const fade=deckFade(deckLayers(model)),pose=migratingSpine()(0,0);
 const eye=streetFrame(pose,4380,1885,(banks[69][0]+banks[69][1])/2).pos;
 const value=fade.update(pose,eye,null,false,0);
 assert.ok(value>.3&&value<.7);
 assert.equal(fade.update(pose,eye,null,false,0),value);
});

import {locomotion} from '../web/mage/motion.js';
import {chest} from '../web/mage/wading.js';
import {strideOnDeck,deckImmersion} from '../web/leviatham/footing.js';
import {contact,localPoint} from '../web/leviatham/traversal.js';

const map=streetMap(model),chart=map.chart;
function ride(q){
 const body=locomotion();
 function tick(input={},dt=1/30){
   strideOnDeck(map,q,body,{direction:0,strength:0,run:true,...input},dt);
   deckImmersion(q,body,0,7000,dt);
   assert.ok(Number.isFinite(q.y+q.z+q.x+body.depth));
 }
 return {tick,body};
}
test('one welded Earth terrace mesh replaces every dry patch and shares its treads with collision',()=>{
 const dry=deckLayers(model).filter(a=>a.mesh.points[6]===3);
 assert.equal(dry.length,1);
 assert.equal(dry[0].mesh,chart.mesh);
 const {tiles,points,indices}=chart.mesh;
 assert.equal(tiles.reduce((n,t)=>n+t.count,0),indices.length);
 assert.ok(indices.every(i=>i*11<points.length));
 for(let k=0;k<points.length/2;k+=44*197){
   const {height,base}=chart.sample(points[k]+8,points[k+2]+8);
   assert.equal(points[k+1],height);
   assert.equal(base,points[k+points.length/2+1]);
   assert.ok(base<height);
 }
});
test('dive through the lake into the body, stop at skin and resurface',()=>{
 const q={x:7310,z:0,y:948-chest,lake:948};
 const {body,tick}=ride(q);
 tick();
 assert.equal(body.action,'Swim');
 for(let k=0;k<7000;k++)tick({dive:true});
 assert.ok(q.inside&&q.y< -750);
 assert.equal(q.y,chart.interior(q.x,q.z).height);
 for(let k=0;k<7000;k++)tick({rise:true});
 assert.ok(!q.inside);
 assert.equal(q.y,948-chest);
 assert.equal(body.action,'Swim');
});
test('under a bank neither the rock ceiling nor the two skin walls can be crossed',()=>{
 for(const side of [1,-1]){
   const q={x:7310,z:0,y:0,dive:948-chest,inside:true,lake:948};
   const {body,tick}=ride(q);body.holdDepth=true;
   for(let k=0;k<3500;k++)tick({direction:side>0?Math.PI:0,strength:1},.1);
   assert.ok(q.z*side>900&&q.z*side<1155);
   const roof=chart.interior(q.x,q.z).ceiling;
   assert.ok(Number.isFinite(roof));
   for(let k=0;k<1200;k++)tick({rise:true},.1);
   assert.ok(q.y<=roof-2.35&&q.inside);
 }
});
test('attach at either outer skin face on a bent spine and climb across the overhang to the voxel rim',()=>{
 for(const s of [1,-1]){
   const x=7310,y=530,z=s*(chart.side(x,y,s)+.45);
   const spine=migratingSpine()(1,.4);
   const pos=streetFrame(spine,x,y,z).pos;
   const local=localPoint(spine,pos,streetFrame);
   assert.ok(local&&Math.abs(local.x-x)<.05);
   const q=contact(chart,local);
   assert.equal(q?.flank,s);
   const {body,tick}=ride(q);
   for(let k=0;k<5000&&(q.flank||q.wall);k++){
     const {y,z}=q;
     tick({strength:1,direction:s>0?0:Math.PI});
     assert.ok(Math.hypot(q.y-y,q.z-z)<1.6);
   }
   assert.equal(q.y,chart.groundAt(q.x,q.z).height);
   assert.ok(!body.ledge&&q.y>700);
 }
});
test('a moving outer course catches the player between frames without catching teleports',()=>{
 const x=7310,y=530,z=chart.side(x,y,1);
 const end={x,y,z:z-9};
 assert.equal(contact(chart,end,{x,y,z:z+11})?.flank,1);
 assert.equal(contact(chart,end,{x,y,z:z+500}),undefined);
});

import {setTown} from '../web/leviatham/townSwitch.js';
import {errantGlb} from '../web/mage/errant.js';
import {worldScale} from '../web/fauna/species.js';
import {drawTown,scale} from '../web/leviatham/londonDeck.js';
test('the London kit uses dry plots on both banks and every district joins the same road graph',()=>{
 const {towns,edges,lamps,layers}=chart.town;
 assert.equal(towns.length,22);
 assert.ok(lamps>towns.length*8);
 for(const t of towns){
   assert.ok(t.lots.length>=8);
   for(const lot of t.lots)for(const dx of [-4.95,0,4.95])for(const dz of [6,11,15.5]){
     const h=chart.sample(lot.x+dx*scale,lot.lane+dz*lot.s*scale);
     assert.ok(h.terrain&&h.level===undefined&&h.height<t.y);
   }
   for(const dx of [-40,-20,0,20,40])assert.equal(map.sample(t.x+dx,t.z,t.y).height,t.y);
 }
 const reached=new Set([towns[0].w]);
 const links=[...edges,...towns.map(t=>({a:t.w,b:t.e}))];
 for(let old=0;old!==reached.size;){
   old=reached.size;
   for(const {a,b} of links)if(reached.has(a)||reached.has(b)){reached.add(a);reached.add(b)}
 }
 for(const {a,b} of links)assert.ok(reached.has(a)&&reached.has(b));
 for(const l of layers){
   assert.equal(l.roots.length,l.instances*14);
   assert.ok(l.roots.every(Number.isFinite));
 }
});
test('walkable grades, swim clearance and road collision between junctions',()=>{
 let water=0;
 for(const {a,b,len} of chart.town.edges){
   assert.ok(Math.abs(a.y-b.y)<=.38*len+1e-8);
   for(let i=0;i<=4;i++){
     const t=i*.25,x=a.x+t*(b.x-a.x),z=a.z+t*(b.z-a.z),y=a.y+t*(b.y-a.y);
     const road=map.sample(x,z,y);
     assert.ok(road.town&&Math.abs(road.height-y)<.4);
     const h=chart.sample(x,z);
     if(h.level!==undefined&&h.level>h.height+3){
       assert.ok(road.height>=h.level+6);
       if(i===2&&!map.sample(x,z,h.level-1).blocked)water++;
     }
   }
 }
 assert.ok(water>20);
});
test('the viewer switch removes all London draws, street support and wall collision, and restores them',()=>{
 const {spawn:{x,y,z,lots},layers}=chart.town;
 const q={x,y,z,travel:Math.PI/2},r=ride(q);
 for(let i=0;i<55;i++)r.tick({direction:Math.PI/2,strength:1});
 assert.ok(q.onTown&&q.x>x+2&&Math.abs(q.y-y)<.3);
 const wall=lots[0],u=wall.x+4.92*scale,v=wall.lane+wall.s*10*scale;
 assert.ok(map.sample(u,v,y).blocked);
 const active=layers.filter(p=>drawTown(p,x,0,q));
 assert.equal(active.filter(p=>p.near).length,1);
 try{
   setTown(false);
   assert.ok(layers.every(p=>!drawTown(p,x,0,q)));
   assert.deepEqual(map.sample(u,v,y),chart.groundAt(u,v));
   for(let i=0;i<100;i++)r.tick();
   assert.equal(q.y,chart.groundAt(q.x,q.z).height);
 }finally{setTown(true)}
 assert.deepEqual(layers.filter(p=>drawTown(p,x,0,q)),active);
 assert.ok(map.sample(u,v,y).blocked);
});

import {meadows} from '../web/leviatham/meadow.js';
test('the close-up Earth steps match the moving feet, with rooted grass, flowers and trees outside London and water',()=>{
 const {layers,update}=meadows(chart);
 update(5100,645,true);
 const [land,grass,...plants]=layers;
 assert.equal(land.instances,192*192);
 assert.ok(grass.instances>10000);
 assert.ok(plants.slice(0,7).every(p=>p.instances>0));
 for(let i=0;i<land.instances*6;i+=6*79){
   const [x,y,z]=land.roots.subarray(i,i+3);
   assert.equal(map.sample(x,z,y).height,y);
   assert.equal(y%.25,0);
 }
 const {x,z}=chart.town.spawn;
 update(x,z,true);
 for(const p of layers.slice(1,9))for(let i=0;i<p.instances*6;i+=6){
   const [u,h,v]=p.roots.subarray(i,i+3);
   assert.equal(chart.surface(u,v),undefined);
   assert.equal(chart.town.occupied(u,v,0),false);
   assert.ok(Math.abs(chart.elevation(u,v)-h)<.2);
 }
 const rev=land.revision;
 update(x+.01,z+.01,true);
 assert.equal(land.revision,rev);
 update(7310,0,false);
 assert.equal(land.instances+grass.instances,0);
});

import {residents} from '../web/leviatham/valleyFauna.js';
import {species} from '../web/fauna/species.js';
import {nearReef} from '../web/leviatham/lakeReef.js';

test('the flooded ledge opens into the hull and vertical swim input drives the pose in both directions',()=>{
 const q={x:7310,z:-339,y:948-chest,lake:948};
 assert.ok(chart.groundAt(q.x,q.z).opening);
 const {tick,body}=ride(q);
 for(let i=0;i<170;i++)tick({dive:true});
 assert.ok(q.inside&&body.sink>0&&body.sink===q.sink);
 for(let i=0;i<50;i++)tick({rise:true});
 assert.ok(body.sink<0&&body.sink===q.sink);
});

test('normal residents move in the local lake and on dry land without leaving their habitat',()=>{
 for(const [x,z,water] of [[7310,-339,true],[4256,886,false]]){
   const q={x,z,y:water?946:chart.groundAt(x,z).height};
   const step=residents(),utc=Date.UTC(2026,5,11);
   const start=step(chart,q,0,0,utc);
   assert.ok(start.length>=10&&start.length<=56);
   const locations=start.map(a=>[a.id,a.kind,a.x,a.z]);
   assert.deepEqual(residents()(chart,q,0,0,utc).map(a=>[a.id,a.kind,a.x,a.z]),locations);
   assert.ok(new Set(start.map(a=>a.kind)).size>=3);
   for(let i=0;i<90;i++){
     for(const a of step(chart,q,1/30,i*1000/30,utc)){
       const h=chart.groundAt(a.x,a.z);
       assert.ok(species[a.kind]&&!a.ghost&&!a.dead);
       assert.equal(a.g.water,water);
       assert.ok(!chart.town?.occupied(a.x,a.z,.65));
       if(water)assert.ok(a.alt<0&&h.level+a.alt>h.height&&a.g.h===h.level);
       else assert.ok(a.dry&&a.g.h===h.height);
     }
   }
   assert.ok(start.some((a,i)=>a.x!==locations[i][2]));
   assert.ok(step(chart,q,.01,4000,utc,true).length<=30);
 }
});

test('corals and voxel outcrops share local anchors on bone and organ faces',()=>{
 const rocks=chart.reef.find(p=>p.rock).roots;
 const corals=chart.reef.filter(p=>p.internal&&!p.rock);
 assert.ok(rocks.length>0&&corals.reduce((n,p)=>n+p.roots.length,0)===rocks.length);
 const levels=new Set();
 for(const {layer,values:v} of model.batches)if(layer>=2&&layer<=5){
   for(let j=0;j<v.length;j+=18)levels.add(layer+'/'+Math.fround(v[j+1]+v[j+7]*.5));
 }
 const groups=new Set();
 for(let i=0;i<rocks.length;i+=6){
   for(const layer of [2,3,4,5])if(levels.has(layer+'/'+rocks[i+1]))groups.add(layer);
 }
 assert.ok(groups.has(2)&&groups.has(3)&&groups.has(4)&&groups.has(5));
 // The old shelf at -339 is open water. Follow the actual east bank.
 let bank=0;
 while(bank<1200&&chart.groundAt(7310,bank).opening)bank+=4;
 assert.ok(bank>560&&bank<1200);
 let visible=0;
 for(const p of chart.reef){
   assert.ok(p.roots.every(Number.isFinite)&&p.mesh.points.every(Number.isFinite));
   if(!p.internal)visible+=nearReef(p,{x:7310,z:bank-8,y:938},p.roots.slice());
 }
 assert.ok(visible>0&&visible<2000);
});

test('the back keeps its hills, flowers and groves beyond the close meadow',()=>{
 const {layers,terrain,update}=meadows(chart);
 const land=layers.filter(p=>p.name.startsWith('Terrazas '));
 const trees=layers.slice(6,12);
 function locations(group,accept){
   const set=new Set();
   for(const p of group)for(let k=0;k<p.instances*6;k+=6){
     const [x,y,z]=p.roots.subarray(k,k+3);
     if(accept(x,y,z))set.add(p.name+'/'+x+'/'+z);
   }
   return set;
 }
 update(4256,886,true);
 assert.deepEqual(land.map(p=>p.instances),[36864,18432,20416,19200]);
 for(const x of [4256-636,4256+636])assert.equal(terrain.height(x,880),chart.sample(x,880).height);
 assert.ok(locations(layers.slice(-4),x=>Math.abs(x-4256)>96).size>500);
 const near=locations(trees,(x,y,z)=>x>=4290&&x<4300&&Math.abs(z-880)<43);
 assert.ok(near.size>0);
 const rev=land[0].revision;
 update(4257,886,true);
 assert.equal(land[0].revision,rev);
 update(4352,886,true);
 const far=locations(trees.slice(3),()=>true);
 for(const id of near)assert.ok(far.has(id),id);
 update(4352,886,true,900);
 assert.equal(land[0].instances+land[1].instances,0);
 assert.ok(land[2].instances>20000&&land[3].instances>15000);
 update(4352,886,false);
 assert.ok(locations(trees.slice(3),x=>Math.abs(x-4352)>1200).size>1000);
});

test('terrain LOD never plugs the lake or uploads non-finite dimensions',()=>{
 const {layers,update}=meadows(chart);
 for(const range of [0,850]){
   update(7310,0,true,range);
   for(const p of layers){
     assert.ok(p.instances*6<=p.roots.length);
     assert.ok(p.roots.subarray(0,p.instances*6).every(Number.isFinite),p.name);
     if(p.name.startsWith('Terrazas '))for(let k=0;k<p.instances*6;k+=6){
       assert.ok(chart.elevation(p.roots[k],p.roots[k+2]));
       assert.ok(p.roots[k+3]>0);
     }
   }
 }
});

test('the live streets retain the original fittings and avatar clearance in every home',()=>{
 const bytes=Buffer.from(errantGlb(readFileSync('web/mage/maga.glb')));
 const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
 const top=Math.max(...gltf.meshes.flatMap(m=>m.primitives.map(p=>gltf.accessors[p.attributes.POSITION].max[1])));
 assert.ok(Math.abs(scale*1.7-top*worldScale)<1e-6);
 const {towns,portals,layers}=chart.town;
 assert.equal(portals.length,2);
 assert.equal(portals[0].y,portals[1].y);
 assert.equal(towns.filter(t=>t.wheel).length,1);
 assert.equal(towns.filter(t=>t.icon).length,2);
 let flats=0;
 for(const t of towns){
   assert.ok(t.squares.length&&t.lots.length>=12);
   assert.ok(new Set(t.lots.map(p=>p.lane)).size>2);
   const {roots}=layers.find(p=>p.district===t&&p.near);
   const materials=new Set();
   for(let i=7;i<roots.length;i+=14)materials.add(roots[i]);
   for(const id of [1,3,5,6,7,10])assert.ok(materials.has(id));
   for(const p of t.lots){
     let u=0,v=-1,y=t.y+.12*scale;
     function walk(a,b){
       const steps=Math.ceil(Math.hypot(a-u,b-v)/.08);
       for(let k=0;k<=steps;k++){
         const x=p.x+(u+(a-u)*k/steps)*scale;
         const z=p.lane+p.s*(6.07+v+(b-v)*k/steps)*scale;
         const h=map.sample(x,z,y);
         assert.ok(h.town&&Math.abs(y-h.height)<.55&&h.ceiling-h.height>=1.70*scale);
         y=h.height;
       }
       u=a;v=b;
     }
     walk(0,1.2);walk(3.94,1.2);
     for(let j=1;j<(p.show?3:3+p.id%3);j++){
       walk(3.94,7.99);walk(2.14,7.99);walk(2.14,3.52);
       assert.ok(Math.abs(y-t.y-(.125+3.42*j)*scale)<.03);
       walk(-1.72,3.52);walk(-1.72,5.67);walk(-1.72,3.52);
       walk(.36,3.52);walk(.36,7.35);walk(.36,3.52);
       walk(2.14,3.52);walk(2.14,1.2);walk(3.94,1.2);
       flats++;
     }
   }
 }
 assert.ok(flats>1000);
});

test('St Paul’s steps meet the pavement with solid masonry, even without the player radius',()=>{
 const {x,y,z}=chart.town.towns.find(t=>t.icon==='cathedral');
 const boxes=[];
 for(const {district,roots:r} of chart.town.layers){
   if(district)continue;
   for(let i=0;i<r.length;i+=14){
     if(r[i+7]!==2||Math.abs(r[i]-x)>.01||Math.abs(r[i+8]/scale-9.4)>.001)continue;
     boxes.push({z:r[i+2],d:r[i+10]/2,lo:r[i+1]-r[i+9]/2,hi:r[i+1]+r[i+9]/2});
   }
 }
 for(let i=0;i<=240;i++){
   const v=z-(6.05+(16.4-6.05)*i/240)*scale;
   const footing=boxes.find(b=>Math.abs(v-b.z)<=b.d+.001&&b.lo<y&&Math.abs(b.hi-y-.12*scale)<.001);
   assert.ok(footing&&footing.lo<=chart.groundAt(x,v).height);
 }
 const q={x,y:y+.12*scale,z:z-5*scale,travel:0},r=ride(q);
 for(let i=0;i<480&&q.z>z-17*scale;i++){
   r.tick({direction:0,strength:1,run:false});
   assert.ok(q.onTown&&r.body.lift<.01);
 }
 assert.ok(q.z<=z-17*scale&&Math.abs(q.y-y-6.17*scale)<.01);
});

test('mitered road and bridge edges meet above the existing terrain, including tight turns',()=>{
 const incoming=new Map();
 for(const e of chart.town.edges){
   const {a,b,left,right,dx,dz,len}=e;
   const prev=incoming.get(a);
   if(prev&&!a.junction){
     assert.ok(Math.abs(prev.dx*prev.right-prev.dz-(dx*left-dz))<1e-6);
     assert.ok(Math.abs(prev.dz*prev.right+prev.dx-(dz*left+dx))<1e-6);
   }
   incoming.set(b,e);
   const start=a.junction&&Math.abs(dz)>.99?3.8:0;
   const end=b.junction&&Math.abs(dz)>.99?len-3.8:len;
   for(const lat of [-3.75,-3,-1.4,0,1.4,3,3.75])for(let k=0;k<=12;k++){
     const t=k/12,d=(start+left*lat)*(1-t)+(end+right*lat)*t;
     const x=a.x+d*dx-lat*dz,z=a.z+d*dz+lat*dx,y=a.y+(b.y-a.y)*t;
     const bed=chart.groundAt(x,z);
     if(bed.terrain)assert.ok(bed.height<y);
     if(Math.abs(lat)>3.3)continue;
     const q=map.sample(x,z,y);
     assert.ok(q.town&&Math.abs(q.height-y)<.48);
   }
 }
});

import {hullBatches} from '../web/leviatham/voxelHull.js';
import {hullIndex} from '../web/leviatham/impact.js';
import {leviathamGrid} from '../web/combat/volume.js';
import {bindBody,damage} from '../web/combat/injury.js';
import {heart,heartBearing} from '../web/leviatham/appearance.js';

test('climbing survives a reversed camera, a pause on the lip and alternating frame lengths',()=>{
 for(const s of [-1,1]){
   const x=7310,y=530,q={x,y,z:s*(chart.side(x,y,s)+.45),flank:s};
   const {tick,body}=ride(q);
   let paused=false;
   for(let i=0;i<8000&&(q.flank||q.wall);i++){
     tick({strength:1,direction:s>0?Math.PI:0,climbAxis:1},i%2?1/90:1/30);
     if(q.crossing&&!paused){
       const {y,z}=q;
       tick({climbAxis:0});
       assert.ok(body.ledge.climbing&&q.y===y&&q.z===z);
       paused=true;
     }
   }
   assert.ok(paused&&!q.flank&&!q.wall&&!body.ledge);
   assert.equal(q.y,chart.groundAt(x,q.z).height);
   assert.ok(q.y>700);
 }
});
test('the lake is open down to the belly even beyond the old central shaft',()=>{
 let count=0;
 for(let x=6504;x<8500;x+=16)for(let z=-1208;z<1208;z+=16){
   const h=chart.groundAt(x,z);
   if(h.level!==948||!(h.height<948))continue;
   assert.ok(h.opening&&Number.isFinite(h.height)&&h.height<0);
   assert.equal(chart.interior(x,z).ceiling,Infinity);
   count++;
 }
 assert.ok(count>5000);
 for(const {layer,values:v} of hullBatches(model)){
   if(layer!==1)continue;
   for(let i=0;i<v.length;i+=18){
     if(v[i+1]<=0||v[i]<6450||v[i]>8550)continue;
     assert.ok(!chart.open(v[i],v[i+2]),'upper shell blocks a flooded cell');
   }
 }
});
test('swim from the former shelf to the beating heart in deep ocean and damage it',()=>{
 const q={x:7310,z:560,y:948-chest,lake:948};
 const {body,tick}=ride(q);
 for(let i=0;i<2000&&q.y>heart.y;i++)tick({dive:true});
 for(let i=0;i<60;i++)tick();
 assert.ok(q.inside&&body.swimming&&Math.abs(q.y-heart.y)<10);
 deckImmersion(q,body,0,-5500,1/30);
 assert.ok(Math.abs(body.depth-q.dive)<.01);
 const move=direction=>tick({direction,strength:1,factor:1.48});
 for(let i=0;i<1000&&q.z>heart.z;i++)move(0);
 tick();
 assert.match(heartBearing(q,-Math.PI/2),/♥ ↑/);
 for(let i=0;i<5000&&q.x>heart.x;i++)move(-Math.PI/2);
 assert.ok(q.inside&&body.swimming&&Math.hypot(q.x-heart.x,q.z-heart.z)<2);
 const grid=leviathamGrid({...model,batches:hullBatches(model)}),hit=hullIndex(model,grid);
 const reach=[];
 for(const clock of [0,.18/.69]){
   const boss={},frame=bindBody(boss,grid,{lon:0,lat:0,z:0},1,c=>[c.x,c.y,c.z]);
   function strike(){
     for(let x=4800;x>4100;x-=.5){
       const cell=hit(x,q.y+2.3,q.z,.1,boss.wound?.holes,clock);
       if(cell){
         if(!boss.wound)reach.push(x);
         return damage(boss,{frame,cell},.4);
       }
     }
     assert.fail('missed heart');
   }
   assert.equal(strike(),false);
   assert.ok(boss.wound.exposed&&boss.wound.heart&&boss.hp<1);
   assert.equal(strike(),true);
   assert.equal(boss.wound.heart,false);
 }
 assert.ok(reach[0]>reach[1]+25);
});

import {divePass} from '../web/water/divePass.js';
test('hull illumination goes through water absorption, the surface and bubbles',()=>{
 const output=divePass.indexOf('out_FragColor');
 assert.ok(output>0);
 for(const operation of ['texture(depthTexture','transmission*=','outsideSea(','texture(bubbleMap']){
   assert.ok(divePass.slice(0,output).includes(operation),operation);
 }
 assert.match(divePass,/dot\(ray,waterUp\)/);
 for(const kind of [5,30,32])assert.equal(translucentWater({mesh:{points:{6:kind}}}),true);
});

test('deep hull resolves the far ribs but still extinguishes distant scenery',()=>{
 // Sample the actual coefficients used by the underwater shader.
 const [,start,end]=divePass.match(/cavity=aboard\?smoothstep\(([\d.]+),([\d.]+),diveDepth\):0\./).map(Number);
 assert.ok(start>=35&&end>start&&end<607);
 const [,slope,k,radius]=divePass.match(/cavityPath=distanceEye\*\(([\d.]+)\+([\d.]+)\/\(([\d.]+)\+distanceEye/).map(Number);
 const path=d=>d*(slope+k/(radius+d));
 assert.match(divePass,/mix\(distanceEye\*scale,cavityPath,cavity\)/);
 assert.ok(path(2)>1.7&&path(2)<=2);
 assert.ok(path(1000)<93 && path(3000)>160);
 assert.match(divePass,/distanceEye\*incidence-diveDepth/);
});
