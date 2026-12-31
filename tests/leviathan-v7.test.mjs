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
 assert.equal(v.cut,k!=='Puente');assert.ok(Number.isFinite(v.sample(q.x,q.z,q.y).height),k)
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
