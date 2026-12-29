import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadDorsal} from '../web/leviatham/dorsal.js';
import {build} from '../web/leviatham/geometry.js';
import {leviatham,migratingSpine} from '../web/leviatham/motion.js';
import {worldScale} from '../web/fauna/species.js';
import {random} from '../web/leviatham/body.js';
import {fleet,vehicleMesh,paintShop} from '../web/leviatham/vehicles.js';
import {addTraffic,contact,impact,traffic,motorStride} from '../web/leviatham/traffic.js';
import {hydraulics} from '../web/leviatham/hydraulics.js';

const model=build(await loadDorsal(async path=>new Blob([await readFile('web/'+path)]).stream()));
const {lanes}=model.city;

test('Nueve siluetas de cubos a escala de la maga, con ruedas, frenos y dos niveles de detalle',async()=>{
 const glb=await readFile('web/mage/maga.glb');
 const scene=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)));
 const mage=scene.meshes.find(a=>a.name==='Maga');
 const bounds=scene.accessors[mage.primitives[0].attributes.POSITION];
 const height=(bounds.max[1]-bounds.min[1])*worldScale;
 assert(Math.abs(height-1.70*worldScale)<.02);
 assert.equal(fleet.length,9);
 assert(fleet[3].h<height&&fleet[2].h>height&&fleet[4].h>height*2.5);
 for(const {type,h,l} of fleet){
   const {points,indices}=vehicleMesh(type);
   assert(points.every(Number.isFinite)&&indices.every(i=>i<points.length/11));
   assert(indices.length>vehicleMesh(type,true).indices.length);
   const channels=new Set();
   let top=0,front=0;
   for(let i=0;i<points.length;i+=11){
     top=Math.max(points[i+1],top);front=Math.max(points[i+2],front);
     channels.add(points[i+9]);
   }
   assert(top>=h-.02&&top<h+.6&&Math.abs(front-l*.5)<.35);
   assert(channels.has(2)&&channels.has(5));
 }
});

test('Calzadas de Londres, movimiento, colas y luz roja del paso del puente',()=>{
 assert.equal(lanes.length,16);
 for(const lane of lanes)assert(lane.nodes.every(n=>n.best<=2&&n.y>1112));
 const t=traffic(lanes),sim=leviatham();
 assert.equal(t.cars.length,t.capacity);
 assert.equal(new Set(t.cars.map(c=>c.type)).size,9);
 const bus=t.cars[0],start=bus.d;
 const step=()=>{sim.step(.1);t.update(.1,sim.spine)};
 for(let i=0;i<125;i++)step();
 assert(t.stats.waiting>0&&t.stats.contacts>0&&bus.wheel>0&&bus.d>start);

 assert(t.cars.every(c=>c.pos.every(Number.isFinite)));
 // Isolate one approach from cross traffic. Place a stopped bus far
 // enough back to reach the crossing during the red part of the cycle.
 const approach=traffic(lanes,null,1),vehicle=approach.cars[0];
 const line=vehicle.lane.stops.at(-1);
 vehicle.d=line.d-205;vehicle.speed=0;
 for(let i=0;i<155;i++)approach.update(.1,sim.spine);
 assert(line.red(approach.clock)&&vehicle.braking&&vehicle.speed<.1);
 assert(Math.abs(vehicle.d+vehicle.spec.l/2-line.d)<.5);
 for(let i=0;i<25;i++)approach.update(.1,sim.spine);
 assert(!line.red(approach.clock)&&vehicle.speed>0);
});

test('El impulso frena al que alcanza al otro y separa las carrocerías en el carril',()=>{
 const t=traffic(lanes),lane=lanes[0];
 const car=(d,speed)=>({...t.cars[1],lane,d,speed,...lane.sample(d)});
 const a=car(1200,24),b=car(1208,0);
 for(const c of [a,b]){c.fx=Math.sin(c.yaw);c.fz=Math.cos(c.yaw)}
 assert.equal(contact(a,{...b,y:b.y+30}),null);
 assert(contact(a,b)&&impact(a,b));
 assert(a.speed<24&&b.speed>0);
 assert.equal(contact(a,b),null);
});
test('Al invertir el lomo se sueltan, caen y caducan. La flota se recupera en seco',()=>{
 const t=traffic(lanes),sim=leviatham();
 const run=n=>{for(let i=0;i<n;i++){sim.step(.1);t.update(.1,sim.spine)}};
 sim.command('Back');run(60);
 assert(t.stats.falls>200&&t.cars.every(c=>c.state==='fall'));
 const bus=t.cars[0],y=bus.pos[1];
 run(10);assert(bus.pos[1]<y);
 run(170);assert.equal(t.cars.length,0);
 sim.command('Drift');run(310);
 assert(t.cars.length>180&&t.cars.every(c=>c.state==='road'&&c.id!==bus.id));
});
test('Inmersión del bestiario con la superficie del solver y las instancias de dibujo',()=>{
 const flow=hydraulics(model),t=addTraffic(model,flow),sim=leviatham();
 const bus=t.cars[0],compact=t.cars.find(c=>c.type===0);
 const original=compact.paint.slice();
 sim.command('Dive');
 const advance=n=>{for(let i=0;i<n;i++){
   sim.step(.1);flow.update(.1,sim.spine);t.update(.1,sim.spine);
 }};
 advance(240);
 assert.equal(bus.state,'float');
 assert.equal(compact.state,'float');
 assert.deepEqual(compact.paint,original);
 assert(t.stats.floats>100);
 const [x,y,z]=bus.pos,level=flow.seaAt(x,z)[0];
 assert(Math.abs(y-level)<bus.spec.h*1.5);
 const patches=model.landscape.filter(p=>p.motor&&p.name.startsWith('Tráfico'));
 assert.equal(patches.reduce((sum,p)=>sum+p.instances,0),t.cars.length*2);
 assert(patches.every(p=>p.roots.every(Number.isFinite)));
 for(const patch of patches.slice(0,2)){
   const cars=t.cars.filter(c=>c.type===0);
   assert.equal(patch.instances,cars.length);
   cars.forEach((c,i)=>{
     const j=i*motorStride;
     assert.deepEqual([...patch.roots.slice(j+6,j+8)],c.paint);
   });
 }
 advance(160);
 assert.equal(t.cars.length,0);
 advance(240);
 assert(!t.cars.includes(bus)&&t.cars.some(c=>c.state==='road'));
});
test('La posición geográfica de la ballena determina si el agua cubre los vehículos del globo',()=>{
 const spine=migratingSpine()(0,0),t=traffic(lanes);
 const pose={pitch:0,z:5000,speed:50,vertical:0};
 t.update(.1,spine,pose);
 assert(t.cars.every(c=>c.state==='road'));
 pose.z=-2300;t.update(.1,spine,pose);
 assert(t.cars.every(c=>c.state==='float'&&Math.abs(c.pos[1]+pose.z)<c.spec.h));
 for(let i=0;i<180;i++)t.update(.1,spine,pose);
 assert.equal(t.cars.length,0);
 pose.z=5000;t.update(.2,spine,pose);
 assert(t.cars.length>0);
});
test('Los cruces compartidos siguen dando paso tras varios ciclos de semáforo',()=>{
 const t=traffic(lanes),{spine}=leviatham();
 for(let minute=0;minute<4;minute++){
   const start=t.stats.removed;
   for(let i=0;i<300;i++)t.update(.2,spine);
   assert(t.stats.removed>start+10);
   assert(t.cars.filter(c=>c.speed>1).length>t.capacity*.25);
 }
});

test('Cada modelo agota su paleta antes de repetir y las señales de servicio conservan sus colores',()=>{
 const next=paintShop(random(1815));
 const firstChoice=paintShop(random(27))(0)[0];
 assert.notEqual(paintShop(random(27))(0,[firstChoice])[0],firstChoice);
 for(const [type,count] of [10,10,8,8,1,1,8,1,1].entries()){
   const first=Array.from({length:count},()=>next(type));
   assert.equal(new Set(first.map(([body])=>body)).size,count);
   assert(first.some(([body])=>body===fleet[type].paint));
   if(count>1)assert.notDeepEqual(first.at(-1),next(type));
   else assert.deepEqual(first[0],next(type));
   for(const far of [false,true]){
     const {points}=vehicleMesh(type,far),channels=new Set();
     for(let i=9;i<points.length;i+=11)channels.add(points[i]);
     assert.equal(channels.has(-1),count>1);
     assert.equal(channels.has(-2),count>1);
   }
 }
});
