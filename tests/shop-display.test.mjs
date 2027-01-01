import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {survey,building} from '../web/leviatham/v7/survey.js';
import {crownPlan} from '../web/leviatham/v7/crownPlan.js';
import {Trial} from '../web/leviatham/v7/sim.js';
import {cabinet,voxelRuns} from '../web/leviatham/v7/gabinete.js';
import '../web/leviatham/v7/gabinete/interaction.js';
import '../web/leviatham/v7/gabinete/native.js';
import {buyItem,stock} from '../web/items/world.js';

const read=n=>readFileSync('web/leviatham/v7/'+n,'utf8');
const underground=await survey(read('atlas.html'),false);
const source=cabinet(async n=>read('gabinete/datos/'+n));
const surface=cabinet(async n=>read('gabinete/crown/'+n),source);
async function room(id){
 const onBack=id.startsWith('S');
 const m=building((onBack?crownPlan():underground).plots.find(p=>p.id===id));
 const scene=Trial.scene(m,m.floors[0]),phy=Trial.physical(scene);
 const model=await (onBack?surface:source).model(id),usage={};
 function render(){
   const pins=[],data=voxelRuns(model,{pins,interior:true,contents:true});
   const kit=V7Kit.create(data,pins,usage,scene);
   kit.market={buyItem};kit.tick(0);return kit;
 }
 return {scene,phy,kit:render(),render};
}
for(const id of ['V0030','V0133','S0003']){
 test(id+' displays have visible stock without contact or weapon hits',async()=>{
   const {scene,phy,kit}=await room(id);
   const goods=scene.things.filter(b=>b.forSale);
   assert.ok(goods.length);
   assert.equal(kit.choices.filter(o=>o.type==='sale').length,goods.length);
   for(const b of scene.things.filter(b=>b.displayOnly)){
     assert.ok(!scene.solids.includes(b));
     assert.ok(!Trial.hit(b,b.x,b.z,1));
     assert.ok(!phy.push(b,1,0));
     assert.ok(!phy.strike(b,5));
     const o=kit.parts.find(o=>o.body===b);
     assert.ok(kit.live[o.start+3]>0);
     assert.equal(o.type,b.forSale?'sale':null);
   }
   assert.equal(phy.engine.bits.length,0);
   if(id!=='V0030')return;
   assert.equal(goods.length,8);
   for(const b of scene.things.filter(o=>o.name==='Expositor')){
     for(let z=-2;z<=2;z+=.1)assert.ok(scene.valid(b.x,b.z+z,.96));
   }
   assert.ok(scene.solids.some(o=>o.name==='Mesa de comedor'));
   const shelf=goods[0],dist=b=>Math.hypot(b.x-shelf.x,b.z-shelf.z);
   const other=scene.solids.filter(b=>!b.displayOnly).sort((a,b)=>dist(a)-dist(b))[0];
   assert.ok(dist(other)<11);
   assert.ok(phy.strike(other,12));
   assert.ok(phy.engine.bits.length);
   assert.ok(scene.things.filter(b=>b.displayOnly).every(b=>!b.dead&&!b.freed));
 });
}
test('stock requires a single local payment and becomes a normal prop on purchase',async t=>{
 const {scene,phy,kit,render}=await room('V0030');
 let bag={provisions:2};
 globalThis.localStorage={getItem:()=>JSON.stringify(bag),setItem:(_,raw)=>bag=JSON.parse(raw)};
 t.after(()=>{delete globalThis.localStorage});
 const [o,next]=kit.choices.filter(o=>o.type==='sale'),b=o.body;
 const p={x:b.x,z:b.z,heading:0,body:{}};
 assert.ok(!kit.use(o,p)&&!kit.grip&&b.displayOnly);
 bag.coin=2;
 assert.ok(!kit.use(o,{...p,x:p.x+12}));
 assert.ok(!kit.use(o));
 assert.ok(kit.use(o,p)&&kit.grip===o&&b.held);
 assert.ok(!kit.use(next,p)&&next.body.displayOnly);
 assert.deepEqual(stock(),{coin:1,provisions:2});
 assert.equal(kit.snack()[0],'Comer');
 assert.ok(kit.drop(p));
 assert.ok(Trial.hit(b,b.x,b.z,.3));
 const rebuilt=render(),same=rebuilt.parts.find(i=>i.body===b);
 assert.equal(same.type,'item');
 assert.ok(rebuilt.use(same,p)&&rebuilt.drop(p));
 assert.deepEqual(stock(),{coin:1,provisions:2});
 assert.ok(phy.strike(b,2)&&b.dead);
 assert.ok(scene.things.filter(a=>a.displayOnly).every(a=>!a.dead));
});

import {session,freeArms} from '../web/leviatham/v7/runtime.js';
import {intersect,objectActions} from '../web/leviatham/v7/objectActions.js';
import {strideOnDeck} from '../web/leviatham/footing.js';
import {createRequire} from 'node:module';
const Cesium=createRequire(import.meta.url)('cesium');
function enter(id){
 const q={placed:true,x:7336,y:948,z:-792,travel:0},state={deck:q,heading:0,range:16,tilt:39,tool:{id:'none'}};
 session(underground).start(state,id);return {q,v:q.v7,state};
}
test('walking onto a spiral, landing and climbing back uses adjacent real floors',async()=>{
 const {q,v}=enter('V0891'),m=v.room.m,[u,y,w]=m.originXYZ;
 const model=await source.model(v.room.p.id);
 const from=m.floors[0].stair.ports[0];
 q.x=u+from.x;q.z=w+from.z;
 v.step(.016,{strength:1});assert.ok(v.ride.stairs);
 for(const target of [1,0]){
  if(target===0)assert.ok(v.climb(m.floors[1].stair.ports.find(t=>t.dir===-1)));
  let time=0;
  while(v.ride&&++time<360){
   const {x,y,z}=q;
   v.step(1/60);
   assert.ok(Math.hypot(q.x-x,q.y-y,q.z-z)<.19);
  }
  assert.ok(!v.ride&&time>20);
  const f=m.floors[target],pins=[];
  assert.equal(v.level,target);assert.equal(q.y,y+f.base);
  assert.ok(f.scene.valid(q.x-u,q.z-w,.96));
  voxelRuns(model,{level:target,interior:true,contents:true,pins,stair:f.stair});
  assert.ok(!pins.some(o=>o.k==='obj:Ascensor'));
 }
});
test('same entrance stays visible inside, opens, permits exit on foot and closes outside',async()=>{
 const {q,v,state}=enter('V0030'),r=v.room,m=r.m,f=m.floors[0];
 const model=await source.model(r.p.id);
 const make=inside=>{
  const pins=[],buf=voxelRuns(model,{interior:inside,pins,contents:true});
  const kit=V7Kit.create(buf,pins,f.usage??={},inside?f.scene:{exterior:true,things:[],doors:f.scene.doors,blocks:f.scene.blocks,solids:f.scene.solids});
  kit.tick(0);return kit;
 };
 const inner=make(true),outer=make(false);
 const d=f.scene.doors.find(d=>d.kind==='entrada'),door=inner.choices.find(o=>o.bar===d.bar);
 assert.ok(door&&inner.live[door.start+3]>0);assert.equal(inner.live[door.start+12],0);
 v.kits=[{rec:r,kit:inner,level:0}];
 const [x,z]=d.center,[a,b]=d.axis,sign=Trial.inside(x+2*b,z-2*a,m.footprint)?1:-1;
 const X=m.originXYZ[0]+x,Z=m.originXYZ[2]+z;
 q.x=X+2*b*sign;q.z=Z-2*a*sign;
 v.step(.016);assert.ok(v.operate(v.actions.findIndex(t=>t.o===door)));
 for(let i=0;i<100;i++)v.step(1/60);
 assert.ok(Number.isFinite(v.sample(X,Z).height));
 const input={strength:1,direction:Math.atan2(X-q.x,q.z-Z),remaining:200};
 for(let i=0;i<80&&v.room;i++){strideOnDeck(v,q,state.body,input,1/60);v.step(1/60,input)}
 assert.ok(!v.room);
 for(let i=0;i<90&&Math.hypot(q.x-X,q.z-Z)<4.9;i++){strideOnDeck(v,q,state.body,input,1/60);v.step(1/60,input)}
 const aside={...input,direction:Math.atan2(Math.cos(door.a),-Math.sin(door.a))};
 for(let i=0;i<75&&(q.x-X)*Math.cos(door.a)+(q.z-Z)*Math.sin(door.a)<2.7;i++){strideOnDeck(v,q,state.body,aside,1/60);v.step(1/60,aside)}
 v.kits=[{rec:r,kit:outer,level:null}];v.step(.016);
 assert.ok(v.operate(v.actions.findIndex(t=>t.o.bar===d.bar)));
 for(let i=0;i<100;i++)v.step(1/60);
 assert.equal(v.sample(X,Z).height,Infinity);
});
test('two hands, a sword, a shield and a bow check availability before charging',async t=>{
 let coins=5;
 globalThis.localStorage={getItem:()=>JSON.stringify({coin:coins}),setItem:(_,raw)=>coins=JSON.parse(raw).coin};
 t.after(()=>{delete globalThis.localStorage});
 const {kit}=await room('V0030'),[a,b,c]=kit.choices.filter(o=>o.type==='sale');
 const p={x:b.x,z:b.z,heading:0,body:{}};
 const select=(id,shield=false)=>p.available=freeArms({tool:{id,shield}});
 select('bow');assert.ok(!kit.use(a,p));
 select('sword',true);assert.ok(!kit.use(a,p));
 select('sword');assert.ok(kit.use(a,p)&&kit.hands.L===a);
 select('none');assert.ok(kit.use(b,p)&&kit.hands.R===b);
 assert.ok(!kit.use(c,p));assert.equal(coins,3);
 kit.tick(.05,p);assert.ok(p.body.houseHand.hold&&p.body.houseLeft.hold);
 assert.ok(kit.selectHeld(a)&&kit.consume());assert.equal(kit.grip,b);
 assert.ok(kit.use(c,p));assert.equal(coins,2);
});
test('screen symbol and object ray both select the same bread on a tilted deck',async t=>{
 const make=()=>({style:{},dataset:{},firstChild:{style:{}},append(){},setAttribute(){}});
 globalThis.document={body:make(),createElement:make};t.after(()=>delete globalThis.document);
 const {q,v,state}=enter('V0030'),r=v.room,f=r.m.floors[0],pins=[];
 const buf=voxelRuns(await source.model('V0030'),{interior:true,pins,contents:true});
 const kit=V7Kit.create(buf,pins,{},f.scene),o=kit.choices.find(o=>o.type==='sale');
 q.x=r.m.originXYZ[0]+o.x;q.z=r.m.originXYZ[2]+o.z;
 v.kits=[{rec:r,level:0,kit}];v.step(.02);
 const {Matrix4:M,Matrix3:Rot,Cartesian3:V}=Cesium;
 q.frame=M.fromRotationTranslation(Rot.fromRotationX(.39),new V(6e6,3e5,1e6));
 const inv=M.inverseTransformation(q.frame,new M());
 const scene={canvas:{clientWidth:420,clientHeight:860,getBoundingClientRect:()=>({left:0,top:0})},postRender:new Cesium.Event(),
  camera:{getPickRay:pt=>({origin:M.multiplyByPoint(q.frame,new V((pt.x-210)/48,(430-pt.y)/48,15),new V()),direction:M.multiplyByPointAsVector(q.frame,new V(0,0,-1),new V())})}};
 const C={Matrix4:M,Cartesian2:Cesium.Cartesian2,Cartesian3:V,SceneTransforms:{worldToWindowCoordinates:(_,p)=>{
  const a=M.multiplyByPoint(inv,p,new V());return {x:210+a.x*48,y:430-a.y*48};
 }}};
 const ui=objectActions(C,scene,state,{panel:{hidden:true},bag:[]});
 ui.update(v,true,false);scene.postRender.raiseEvent();
 const pick=y=>ui.pick({clientX:210,clientY:y,button:0,pointerType:'mouse'});
 const marker=pick(418);assert.ok(marker.title.includes(o.name));
 assert.equal(pick(435),marker);
 assert.ok(!pick(700));
 assert.ok(!Number.isFinite(intersect({x:10,y:0,z:0},{x:0,y:1,z:0},{x:0,y:0,z:0,w:1,h:1,d:1,a:.4})));
});

import {whaleAtlas} from '../web/leviatham/atlas.js';
import {build} from '../web/leviatham/geometry.js';
test('whale map projects the real voxel layers and interior streets once per overview',t=>{
 let fills=0,lines=0;
 const ctx=new Proxy({fill(){fills++},lineTo(){lines++},createRadialGradient:()=>({addColorStop(){}}),measureText:()=>({width:38})},{get:(o,k)=>o[k]??(()=>{})});
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 t.after(()=>delete globalThis.document);
 const {q}=enter('V0030'),atlas=whaleAtlas(),chart={sample:()=>({}),atlasBatches:build(()=>({})).batches};
 assert.equal(atlas.draw(ctx,144,144,q,chart,false),'');
 assert.ok(fills>20000&&lines>underground.roads.length);
 fills=0;atlas.draw(ctx,144,144,q,chart,false);
 assert.ok(fills<30);
 atlas.magnify(.01,72,72,false,144,144);
 assert.equal(atlas.draw(ctx,144,144,q,chart,false),'');
 assert.ok(fills>2);
});
