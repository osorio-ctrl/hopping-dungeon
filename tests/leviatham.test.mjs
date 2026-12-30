import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build,sub,dot,cross} from '../web/leviatham/geometry.js';
import {leviatham,spacing,count,length} from '../web/leviatham/motion.js';
import {deck} from '../web/leviatham/body.js';

test('Cada edificio tiene su propia malla y las calles recorren la espalda',()=>{
 const city=build();
 const {plots,batches}=city;
 assert(plots.length>450&&city.churches>=15&&city.bridges>=20&&city.bakeries>30&&city.trees>=600);
 assert.equal(new Set(plots.map(p=>[p.w,p.d,p.h].join('/'))).size,plots.length);
 const blocks=new Set();
 for(const b of batches){
   assert.equal(b.values.length,18*b.indices.length);
   assert(b.values.every(Number.isFinite));
   for(let i=0;i<b.values.length;i+=18){
     const v=b.values.slice(i,i+18);
     assert(dot(cross(v.slice(3,6),v.slice(6,9)),v.slice(9,12))>0);
     if(v[1]>deck(v[0])-10&&Math.abs(v[2])<35)blocks.add(Math.floor(v[0]/250));
   }
 }
 for(let i=2;i<49;i++)assert(blocks.has(i));
});
test('El cambio de rumbo se propaga a la cola, sin estirar los eslabones',()=>{
 const a=leviatham(),b=leviatham();
 a.command('Left');b.command('Right');
 a.step(.5);b.step(.5);
 assert(Math.abs(a.at(0).p[2]-b.at(0).p[2])>10);
 assert(Math.abs(a.at(length).p[2]-b.at(length).p[2])<10);
 for(const mode of ['Left','Right','Side','Back','Breach','Space','Peaks']){
   a.command(mode);
   for(let j=0;j<58;j++){
     a.step(.25);
     assert(a.spine.every(Number.isFinite));
     for(let k=1;k<count;k++){
       const p=a.at(k*spacing),q=a.at(k*spacing-spacing);
       assert(Math.abs(Math.hypot(...sub(p.p,q.p))-spacing)<.035);
       assert(dot(p.X,q.X)>.95);
       assert(dot(cross(p.X,p.Y),p.Z)>.999);
     }
   }
 }
});
test('El nivel sigue la inversión y el salto regresa al mar de nubes',()=>{
 const a=leviatham();
 a.command('Side');a.step(10);
 assert(Math.abs(a.at(6000).Y[1])<.16);
 a.command('Back');a.step(10);
 assert(a.at(6000).Y[1]<-.95);
 a.command('Breach');
 let high=false,low=false;
 for(let i=0;i<130;i++){
   a.step(.2);if(a.height<4500)low=true;
   if(a.height>14000&&a.at(4000).Y[1]<-.5)high=true;
 }
 assert(low&&high);assert.equal(a.mode,'Drift');
 a.command('Space');a.step(42);assert(a.height>80000);
 a.command('Peaks');a.step(42);assert(a.height>2800&&a.height<4500);
});

test('La envolvente contiene las vísceras y los huesos axiales, con las aletas articuladas aparte',async()=>{
 const {section}=await import('../web/leviatham/body.js');
 const city=build();
 const n=Array(13).fill(0);
 for(const {layer,values} of city.batches){
   n[layer]+=values.length/18;
   if(layer<2||layer>5)continue;
   for(let i=0;i<values.length;i+=18){
     if(values[i+17]!==0)continue;
     for(let corner=0;corner<8;corner++){
       const [x,y,z]=[0,1,2].map(j=>{
         let p=values[i+j];
         for(let k=0;k<3;k++)p+=values[i+j+3+3*k]*((corner>>k&1)-.5);
         return p;
       });
       const [w,h,c]=section(x);
       assert(Math.hypot(z/w,(y-c)/h)<1,'Fuera de la piel en '+x);
     }
   }
 }
 for(const layer of [1,2,3,4,5,10,12])assert(n[layer]>0);
 for(const layer of [6,7,8,9,11])assert.equal(n[layer],0);
 assert.equal(city.groups.filter(o=>o.name.startsWith('05 · Pulmón')).length,2);
 assert.equal(city.groups.filter(o=>o.name.startsWith('Cascada')).length,2);
 assert.deepEqual([city.plots.length,city.bakeries,city.bridges,city.churches],[497,38,24,17]);
 for(const animal of ['Zorro rojo','Corzo','Ciervo rojo'])assert(!city.groups.some(o=>o.name.startsWith(animal)));
});

test('La mirada sigue a un observador lejano desde ambos flancos, incluso al invertir el lomo',async()=>{
 const {gazeAt,toWhaleFrame}=await import('../web/leviatham/gaze.js');
 const actor=leviatham();
 for(const mode of ['Drift','Back']){
   actor.command(mode);actor.step(12);
   const {X,Y,Z,p}=actor.at(2600);
   for(const side of [-1,1]){
     const i=side===-1?0:2;
     const eye=p.map((v,k)=>v+Y[k]*95+Z[k]*side*1531);
     const target=(a,b,c)=>eye.map((v,k)=>v+X[k]*a+Y[k]*b+Z[k]*side*c);
     const left=gazeAt(actor.spine,target(-100000,70000,200000));
     const right=gazeAt(actor.spine,target(100000,-70000,200000));
     assert.ok(left[i]<-30&&left[i+1]>12);
     assert.ok(right[i]>30&&right[i+1]<-12);
     const straight=gazeAt(actor.spine,target(0,0,150000));
     assert.ok(Math.hypot(straight[i],straight[i+1])<.01);
     const close=gazeAt(actor.spine,target(100,0,50));
     assert.ok(close[i]>Math.abs(close[2-i])*2);
     const moving=gazeAt(actor.spine,target(100000,-70000,200000),left.slice(),1/60);
     assert.ok(moving[i]>left[i]&&moving[i]<right[i]);
     assert.ok(Math.hypot(close[i]/78,close[i+1]/35)<=1.00001);
   }
 }
 const h=1.3,t=-.24,course={x:Math.sin(h),y:Math.cos(h),z:Math.sin(t),w:Math.cos(t)};
 const forward=toWhaleFrame({x:course.x*course.w,y:course.y*course.w,z:course.z},course);
 assert.ok(Math.hypot(forward[0]+1,forward[1],forward[2])<1e-8);
});

test('El agua y los parques del lomo tienen superficies continuas y vegetación arraigada',async()=>{
 const {withinPatch}=await import('../web/leviatham/landscape.js');
 const {trees,landscape}=build();
 const patches=name=>landscape.filter(p=>p.name===name);
 const near=name=>patches(name).filter(p=>!p.from);
 const instances=parts=>parts.reduce((sum,p)=>sum+p.roots.length/6,0);
 for(const [name,n] of Object.entries({lake:1,shore:1,mountain:1,river:1,falls:2,sluice:2,pool:1,jet:12})){
   assert.equal(patches(name).length,n);
 }
 assert(patches('garden').length>40);
 assert.equal(instances(near('trees')),trees);
 assert(instances(near('grass'))>10000&&instances(near('understory'))>400);
 for(const {mesh:{points,indices},roots,name} of landscape){
   assert.equal(roots.length%6,0);assert(roots.every(Number.isFinite));
   assert(points.length>0&&points.every(Number.isFinite));
   assert.equal(points.length%11,0);
   if(!indices)continue;
   const n=points.length/11;
   assert.equal(indices.length%6,0);
   assert(indices.every(i=>i<n));
   assert.equal(new Set(indices).size,n);
   // Each cell consists of two triangles sharing their diagonal.
   for(let i=0;i<indices.length;i+=6){
     assert.equal(indices[i+2],indices[i+3]);
     assert.equal(indices[i+1],indices[i+4]);
   }
   if(name==='river')assert.equal(roots[5],-1);
 }
 const heights=name=>patches(name)[0].mesh.points.filter((_,i)=>i%11===1);
 const lake=heights('lake'),bank=heights('shore'),mountain=heights('mountain');
 assert(lake.every(y=>y===lake[0]));
 assert(bank.some(y=>y>lake[0]+2)&&bank.some(y=>y<lake[0]-2));
 assert(Math.max(...mountain)-deck(9520)>100);
 const close=patches('trees').filter(p=>withinPatch(p,9520,250));
 assert(close.some(p=>!p.from&&Math.abs(p.x-9520)<=p.reach));
 assert.equal(instances(close),trees);
 const far=patches('trees').filter(p=>withinPatch(p,9520,6000));
 assert(far.every(p=>p.from)&&instances(far)===trees);
 assert(!patches('grass').some(p=>withinPatch(p,9520,6000)));
 for(const name of ['shore','mountain']){
   const {x,mesh:{points},roots}=patches(name)[0];
   const side=Math.sqrt(points.length/11);
   const step=points[11]-points[0];
   let count=0;
   for(const p of near('grass'))for(let i=0;i<p.roots.length;i+=6){
     if(p.roots[i+5]!==x)continue;
     assert.equal(p.roots[i+5],roots[5]);
     const a=(p.roots[i]-points[0])/step,b=(p.roots[i+2]-points[2])/step;
     const u=a%1,v=b%1,k=Math.floor(a)+Math.floor(b)*side;
     const h=j=>points[j*11+1];
     const floor=u+v<=1?h(k)*(1-u-v)+u*h(k+1)+v*h(k+side):
       h(k+side+1)*(u+v-1)+(1-v)*h(k+1)+(1-u)*h(k+side);
     assert(Math.abs(floor-p.roots[i+1])<.05);
     if(name==='shore')assert(floor>lake[0]);
     count++;
   }
   assert(count>100);
 }
});
