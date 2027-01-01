import test from 'node:test';
import assert from 'node:assert/strict';
import {companions} from '../web/moth/companions.js';
import {create,territory,advance} from '../web/moth/range.js';
import {distance,shift} from '../web/fauna/ecology.js';
import {chew} from '../web/mage/feeding.js';
import {carrots} from '../web/mage/carrots.js';
import {visit,flyBeside} from '../web/moth/expedition.js';
import {giantContact} from '../web/moth/contact.js';
const origin={lon:6.911,lat:45.926,walkZ:120};
const flat=()=>({wet:false,top:120,h:120});
function family(){
 const cell=territory({...origin,key:'test'}),pets=companions(),garden=carrots(()=>120,()=>false);
 const ctx={cache:new WeakMap(),land:flat,food:()=>true,utc:0,player:origin,others:cell.animals,adopt:pets.adopt,carrots:garden};
 function add(rabbit,y){
   const a=create(cell,shift(origin,0,y),rabbit,0,.5,2400);
   a.z=rabbit?120:550;a.heading=a.course=Math.PI;cell.animals.push(a);return a;
 }
 const run=n=>{for(let i=0;i<n;i++)advance([cell],ctx,1/30)};
 return {pets,cell,ctx,add,run,garden};
}
test('feeding keeps the extracted lattice, follows the mouth, and finishes before another meal',()=>{
 const {add,run,garden}=family(),a=add(true,145);
 const root={...origin,key:'food',z:123,out:1,angle:1,tilt:1.5,cuts:new Set([77])};
 garden.roots.set(root.key,root);
 run(2);
 const meal=garden.updateMeal();
 assert.equal(meal.root,root);
 assert.equal(meal.rabbit,a);
 assert.equal(garden.anchor(root),undefined);
 garden.roots.set('extra',{...root,key:'extra',eaten:false});
 assert.equal(garden.food(a),undefined);
 const view={spine:{yaw:a.heading},prev:{bite:[0,1,30]},pose:{bite:[0,7,30]},u:{tween:.5}};
 const start=chew(meal,view);
 assert.equal(root.z,123);
 run(75);
 const jaw=chew(meal,view);
 assert.ok(Math.abs(jaw.z-start.z)<.01);
 assert.ok(distance(root,jaw)<20&&distance(root,jaw)>7);
 assert.ok(root.cuts.has(77)&&root.cuts.size>100);
 const before=root.cuts.size;
 run(78);chew(meal,view);
 assert.ok(root.cuts.size>before&&a.hearts>0);
 run(9);chew(meal,view);assert.ok(meal.finished);
 garden.roots.delete('extra');
 run(44);assert.equal(garden.updateMeal(),null);
});
test('only the rabbit taking the extracted root bonds, approaches, rests and can roam again',()=>{
 const {pets,cell,add,run,garden}=family(),a=add(true,420),b=add(true,1050);
 const root={...origin,key:'food',out:0};garden.roots.set('food',root);
 assert.equal(garden.food(a),undefined);
 root.out=1;run(5);
 assert.equal(a.intent,'carrot');assert.equal(b.intent,'carrot');
 run(950);
 assert.ok(root.eaten&&a.bonded&&a.following&&!b.bonded);
 assert.equal(pets.known.size,1);
 assert.ok(distance(origin,a)>120&&distance(origin,a)<180);
 assert.equal(a.mode,'sleep');
 pets.request(true,origin,cell.animals,true);
 assert.equal(a.following,false);assert.equal(a.bonded,true);
});
test('calling never spawns or teleports and a travelling moth survives region switches without duplication',()=>{
 const {cell,add,pets,run}=family();
 assert.equal(pets.request(true,origin,[]),undefined);
 assert.equal(pets.request(false,origin,[]),undefined);
 const a=add(false,1300),start=distance(a,origin);
 assert.equal(pets.request(false,origin,cell.animals),a);
 assert.equal(distance(a,origin),start);
 run(150);
 assert.ok(distance(a,origin)<start-20);
 assert.equal(pets.sync([]).animals[0],a);
 assert.equal(pets.sync([cell]).animals.length,0);
 assert.equal(cell.animals[0],a);
});
test('lake dive stays above the new bed and escort uses local moving coordinates',()=>{
 const chart={groundAt:()=>({level:948,height:921}),interior:()=>assert.fail('no shaft through lake'),side:()=>940};
 const q={visit:'inside'},b={};visit(q,chart,b);
 assert.ok(!q.inside&&q.submerged&&q.dive>0&&q.y===926&&b.holdDepth);
 const d={visit:'escort'};visit(d,chart,b);
 for(let i=0;i<180;i++)flyBeside(d,chart,{x:0,y:1,rise:true,dive:false,boost:true},1/60);
 assert.equal(d.z,1007);assert.ok(d.y>530&&Number.isFinite(d.x));
});
test('local support carries the rider through a large hop and turns the camera',()=>{
 const contact=giantContact(()=>0),s={...origin,body:{lift:0,vy:0},heading:0,travel:0};
 const patch=(hi,yaw)=>({...origin,S:Math.sin(yaw),C:Math.cos(yaw),id:'animal',bonded:true,
   patch:new Map([[0,{id:0,left:-3,right:3,back:-3,front:3,lo:10,hi}]])});
 contact.update(s,patch(120,0),.02);
 contact.update(s,patch(129,.1),.02);
 assert.equal(s.walkZ,129);assert.ok(Math.abs(s.heading-.1)<1e-5);
 assert.ok(contact.closest(s,'animal').d<2);
 contact.update(s,undefined,.02);assert.equal(s.supportFrame,undefined);
});

test('mounted rabbit advances from rest during takeoff and keeps a focus order without a rider',()=>{
 const {ctx,add,run}=family(),a=add(true,0);
 ctx.pilot={giant:a,input:{toggle:true,x:0,y:0},groundYaw:Math.PI};
 run(82);
 assert.ok(a.leap>.19&&a.leap<.78);
 assert.ok(distance(origin,a)>60);
 ctx.pilot=null;a.following=true;
 ctx.objective=()=>({...shift(origin,0,-2000),z:200,clearance:170});
 run(230);
 assert.equal(a.intent,'focus');
 assert.ok(distance(origin,a)>240);
});

test('flute switches the active follower without losing bonds or keeping a previous route',()=>{
 const {pets,cell,ctx,add,run}=family(),rabbit=add(true,340),moth=add(false,1700);
 pets.adopt(rabbit);
 run(24);
 assert.equal(rabbit.intent,'follow');
 const before=distance(moth,origin);
 const call=species=>pets.request(species,origin,cell.animals,false,a=>ctx.cache.delete(a));
 assert.equal(call(false),moth);
 assert.equal(rabbit.following,false);
 assert.equal(rabbit.bonded,true);
 assert.ok(!ctx.cache.has(rabbit));
 run(30*45);
 assert.ok(moth.air<.05);
 assert.equal(moth.intent,'rest');
 assert.ok(distance(moth,origin)<before/3);
 assert.notEqual(rabbit.intent,'follow');
 assert.equal(call(true),rabbit);
 assert.ok(rabbit.following&&moth.bonded&&!moth.following);
});
test('a missing moth cannot summon a rabbit or take away its existing order',()=>{
 const {pets,cell,add}=family(),rabbit=add(true,390);
 pets.adopt(rabbit);
 assert.equal(pets.request(false,origin,cell.animals),undefined);
 assert.ok(rabbit.following);
 assert.equal(cell.animals.length,1);
});

test('tapping the moth icon calls the moth, even with a closer bonded rabbit',async t=>{
 const {whistle}=await import('../web/mage/whistle.js');
 function element(){
   return {children:[],style:{},classList:{toggle(){}},append(n){this.children.push(n)},
     setAttribute(){},addEventListener(){},setPointerCapture(){},closest(){return this},click(){this.onclick()}};
 }
 const original=globalThis.document;
 globalThis.document={body:element(),head:element(),createElement:element};
 t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document});
 const {pets,cell,add}=family(),rabbit=add(true,240),moth=add(false,900);
 pets.adopt(rabbit);
 let called;
 const giantPrey={request:(kind,p,free)=>called=pets.request(kind,p,cell.animals,free)};
 whistle({}, {giantPrey},origin,{id:'flute'},{});
 const [list]=document.body.children;
 const target=list.children[0].children.find(el=>el.ariaLabel==='Polilla');
 const e={pointerId:1,button:0,target,clientX:18,clientY:90,preventDefault(){},stopPropagation(){}};
 list.onpointerdown(e);list.onpointerup(e);
 assert.equal(called,moth);
 assert.ok(moth.following&&!rabbit.following);
});
