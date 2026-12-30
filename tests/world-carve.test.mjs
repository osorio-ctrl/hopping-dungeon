import {marineCuts} from '../web/anywater/cuts.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {carve,closest,notch,section,splitWood} from '../web/combat/carve.js';
import {excavations} from '../web/combat/earth.js';
import {bodyFrame,bindBody,damage,mend,lining} from '../web/combat/injury.js';
import {volume} from '../web/combat/volume.js';
import {collideHull,deflect} from '../web/leviatham/collision.js';
import {travel,encounter} from '../web/leviatham/battle.js';
import {cleanSpawn} from '../web/magic/runoff.js';
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
const total=boxes=>boxes.reduce((s,b)=>s+b[3]*b[4]*b[5],0);
test('A notch removes solids, preserves material and opens a path for a second shot',()=>{
 const original=[[0,0,.5,1,1,1,0,1,[],true]];
 const cut=[-.5,-.25,.4,.5,.25,.6];
 const boxes=carve(original,cut);
 assert.ok(Math.abs(total(boxes)-.9)<1e-7);
 assert.equal(closest(boxes,[0,0,.5],.02),undefined);
 assert.equal(section(boxes,.5),.5);
 const {stump,trunk}=splitWood(boxes,.5);
 assert.ok(Math.abs(total(stump)+total(trunk)-.9)<1e-7);
 assert.ok(trunk.every(b=>b[2]>=b[5]/2-1e-8));
 const chip=weapon=>total(carve(original,notch([0,0,.5],1,weapon)));
 assert.ok(chip('sword')<chip('arrow')&&chip('arrow')<1);
});
test('A small arrow cut and an overlapping sword cut survive a reload together with large terraced impacts',()=>{
 const s=storage(),land=excavations(s);
 const q=land.dig({lon:0,lat:0},90,false);
 assert.equal(land.delta(q),-.14);
 land.dig(q,89.86,true);
 land.crush({lon:2,lat:0},500,300);
 const reload=excavations(s);
 assert.ok(Math.abs(reload.delta(q)+.42)<1e-6);
 assert.equal(reload.delta({lon:2,lat:0}),-180);
 assert.equal(reload.delta({lon:2.01,lat:0}),0);
});
test('Old spell water is removed only once at spawn',()=>{
 const s=storage(),k='hopping.runoff.2',data='[[6.911,45.926,8,0],[4,45,3,0]]';
 s.setItem(k,data);cleanSpawn(s);
 assert.equal(s.getItem(k),'[[4,45,3,0]]');
 s.setItem(k,data);cleanSpawn(s);assert.equal(s.getItem(k),data);
});
function hull(){
 const a={},g=volume(100,[0,-500,0]);
 for(let x=0;x<10;x++)for(let z=0;z<8;z++)g.put(x*100,0,z*100,0,'body',0);
 g.finish([550,50,550]);
 bindBody(a,g,{lon:0,lat:0,z:0},1,c=>[c.y,c.x,c.z]);
 return a;
}
test('Only an opened heart can end recovery. The cut walls follow surviving cells',()=>{
 const a=hull(),frame=bodyFrame(a),cell=frame.grid.heart;
 assert.equal(damage(a,{frame,cell},.25),false);
 assert.ok(a.wound.exposed);
 assert.ok(lining(frame.grid,a.wound).length);
 assert.ok(lining(frame.grid,a.wound).every(c=>!a.wound.holes.has(c.id)));
 mend(a,100);assert.equal(a.wound,undefined);
 damage(a,{frame,cell},.25);assert.ok(damage(a,{frame,cell},.25));
 mend(a,100);assert.equal(a.wound.heart,false);assert.equal(a.hp,0);
});
test('A mountain damages a moving hull, deflects and brakes the spine. Water is traversable',()=>{
 const a=hull(),arena=encounter(),field={earth:excavations()};
 const pose=()=>({lon:0,lat:0,z:0,heading:0,pitch:0,speed:600,vertical:0});
 const p=pose(),env={field,surface:q=>({wet:false,z:q.lon<0?1200:800})};
 assert.equal(collideHull(a,p,{field,surface:()=>({wet:true,z:900})},.2),undefined);
 const impact=collideHull(a,p,env,.2);
 assert.ok(impact.blocked&&a.wound.holes.size>0);
 assert.ok(field.earth.delta(impact.q)<0);
 deflect(arena,p,impact);
 for(let i=0;i<9;i++)travel(arena,Object.assign(p,pose()),null,.04,env);
 assert.ok(p.speed<300&&p.speed>0&&p.heading>0&&p.pitch>0&&arena.trail.length);
 const low=collideHull(hull(),pose(),{field,surface:()=>({wet:false,z:10})},.2);
 assert.ok(!low.blocked&&low.brake<impact.brake);
});

test('Reef rock, flexible kelp and sand retain cuts across seabed rebuilds',()=>{
 const a={lon:0,lat:0},land=marineCuts(),floor=()=>-10;
 const rock=[.5,.5,-5,1,1,2,0],leaf=[3,0,-7,.4,.4,1,1];
 land.reset(a,0,1.5);land.split(rock);land.split(leaf);
 assert.equal(land.strike({lon:.5/111195,lat:.5/111195,z:-5},.05,'arrow',floor),'stone');
 assert.equal(land.strike({lon:3/111195,lat:0,z:-7},.05,'sword',floor),'leaf');
 assert.equal(land.strike({lon:10/111195,lat:0,z:-10},.1,'sword',floor),'stone');
 land.reset(a,0,1.5);
 assert.ok(total(land.split(rock))<total([rock]));
 assert.ok(total(land.split(leaf))<total([leaf]));
 assert.equal(land.depth(10,0),.5);
});

test('The local cut slots can be reused without rebuilding the old ground elsewhere',()=>{
 const storage1=storage(),land=excavations(storage1);
 for(let i=0;i<48;i++)land.dig({lon:i/100,lat:0},800,false);
 const later=excavations(storage1);
 later.select({lon:0,lat:0});
 assert.equal(later.delta({lon:0,lat:0}),-.14);
});