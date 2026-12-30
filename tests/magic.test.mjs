import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decode} from '../web/mage/skin.js';
import {locks,solveKnee,pose} from '../web/mage/procedural.js';
import {recipe,book,glyphs} from './fixtures/elemental/book.js';
import {formation} from './fixtures/elemental/patterns.js';
import {landscape,offset,point} from '../web/magic/field.js';
const q={lon:6.911,lat:45.926,range:24};
const air={u:5,v:0,temp:16,rh:42,pressure:1000,cloud:20,turb:10,w:0};
function advance(f,n=1,where=q){for(let i=0;i<n;i++)f.tick(.05,where,air,()=>true)}
function init(store){let f=landscape(store);advance(f);return f}
test('Todos los símbolos y parejas producen blancos válidos en tres formas',()=>{
 assert.equal(glyphs.length,16);assert.equal(book.length,136);
 assert.equal(new Set(book.map(p=>p.id)).size,136);
 for(const p of book){
   assert.equal(recipe(p.b,p.a),p);
   for(let level=1;level<=3;level++){
     const hits=formation(p,level,1.2,q);
     assert(hits.length);
     for(const h of hits){
       assert(Math.hypot(...offset(q,h.q))<32);
       assert(h.spell.family);assert([1,2,3].includes(h.level));
     }
   }
 }
 for(const [a,b] of [[0,10],[6,8],[3,7]])assert.equal(formation(recipe(a,b),3,0,q).filter(h=>h.spell===recipe(a,b)).length,3);
});
test('El relieve sigue en las mismas coordenadas al viajar, recargar y restaurar',()=>{
 let data;const store={getItem:()=>data,setItem:(_,v)=>{data=v}};
 const f=init(store);f.impact(q,recipe(8),3,0);const h=f.delta(q);
 assert(h<-3);assert(f.delta(point(q,0,7))>0);
 advance(f,1,point(q,800,0));assert.equal(f.delta(q),0);
 advance(f);assert.equal(f.delta(q),h);
 f.save();const again=init(store);assert.equal(again.delta(q),h);
 again.impact(q,recipe(9),2,0);assert.equal(again.delta(q),0);
 again.impact(q,recipe(3,7),3,0);advance(again,15);
 assert(again.delta(q)>10);again.clear();advance(again);assert.equal(again.delta(q),0);
 assert.equal(init(store).delta(q),0);
});
test('El fuego quema, se propaga con viento, se extingue y deja carbón. Cura regenera',()=>{
 const f=init();f.impact(q,recipe(0),3,0);assert(f.fires.length>0);
 const warm=f.affect({...air},q.lon,q.lat);assert(warm.temp>air.temp&&warm.rh<air.rh);
 advance(f,65);
 assert(f.edits.some(x=>x.lon>q.lon));
 f.impact(q,recipe(1),3,0);assert(f.cell(q).wet>.8);assert(f.cell(q).heat<=0);
 assert(f.cell(q).char>.9);
 f.impact(q,recipe(9),3,0);assert.equal(f.cell(q).char,0);
 f.impact(q,recipe(1,2),3,0);assert(f.cell(q).heat<-.8);
});
test('El agua libre no arde, el viento cambia la celda y el clima se recupera',()=>{
 const f=init();f.impact(q,recipe(0),2,0,true);assert.equal(f.fires.length,0);assert(f.sources[0].steam);
 f.impact(q,recipe(2),2,Math.PI/2);
 assert(f.affect({...air},q.lon,q.lat).u>15);
 advance(f,650);assert.equal(f.sources.length,0);assert.equal(f.affect({...air},q.lon,q.lat).u,5);
});
test('Las coletas tienen inercia, respuesta gradual y puntas más flexibles',()=>{
 const step=locks(),values={};
 function blow(u){step(1/60,u,0,0,(i,x)=>values[i]=x)}
 for(let i=0;i<150;i++)blow(14);
 assert(values[18]>values[15]);assert(values[30]>0);blow(-14);assert(values[30]>0);
 for(let i=0;i<150;i++)blow(-14);
 assert(values[18]<0&&values[30]<0);
});
test('La rodilla conserva la longitud de ambos segmentos',()=>{
 const [k,f]=solveKnee([0,0,0],[0,-.21,0],[0,-.34,0],[0,0,1],.21,.22);
 assert(Math.abs(Math.hypot(...k)-.21)<1e-6);
 assert(Math.abs(Math.hypot(...k.map((n,i)=>n-f[i]))-.22)<1e-6);
 assert(k[2]>0);
});
test('El rig de la maga se adapta a la pendiente, suelta el apoyo al saltar y diferencia los gestos',()=>{
 const rig=decode(readFileSync('web/mage/maga.glb'));
 const model={getNode:()=>({})};
 const step=pose({Matrix4:{fromArray:m=>{assert(m.every(Number.isFinite));return m}}},model,rig);
 const slope=(lon,lat)=>offset(q,{lon,lat})[1]*.25;
 const {contacts}=step('Idle',0,.06,q,0,0,slope,air);
 // Facing east, the right boot (-X in glTF) is south on this north-rising slope.
 assert(contacts[0].dy<0&&contacts[1].dy>0);
 for(const foot of contacts)assert(Math.abs(foot.dy-.25*foot.x*foot.weight)<.005);
 assert.equal(step('Jump',.4,.04,q,0,0,slope,air).contacts.length,0);
 const gems=new Set();
 for(const spell of book){
   const {ruby}=step('Spell',.31,.04,q,0,0,slope,air,{progress:.31,spell,level:3});
   gems.add(ruby.h.toFixed(4));
 }
 assert(gems.size>20);
});
test('El hielo aguanta sobre el agua, el fuego lo derrite y el agua no se incendia',()=>{
 const f=init();f.impact(q,recipe(1,2),2,0,true);
 assert(f.cell(q).heat<-.5);
 f.impact(q,recipe(0),2,0,true);
 assert.equal(f.fires.length,0);assert.equal(f.cell(q).heat,0);assert(f.cell(q).wet>.5);
});
