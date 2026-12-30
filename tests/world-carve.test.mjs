import {sandBed} from '../web/anywater/reef.js';
import {marineCuts} from '../web/anywater/cuts.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {carve,closest,notch,section,splitWood} from '../web/combat/carve.js';
import {landscape,point} from '../web/magic/field.js';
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
test('Weapon impacts deform the same sampled surface used for support and survive reload',()=>{
 const s=storage(),field=landscape(s),q={lon:6.911,lat:45.926};
 field.tick(.01,q);
 field.quarry(q,{angle:0,radius:.55,mesh:1,depth:.2});
 const weak=field.delta(q);
 assert.ok(weak<0);
 field.quarry(q,{angle:0,radius:.55,mesh:1});
 const deep=field.delta(q);
 assert.ok(deep<weak);
 for(const x of [.1,.25,.5,.75]){
   const h=field.delta(point(q,x,0));
   assert.ok(h>deep&&h<0);
   assert.ok(Math.abs(h-deep*(1-x))<1e-6);
 }
 assert.equal(field.delta(point(q,4,0)),0);
 assert.equal(field.earth.holes.length,0);
 field.save();
 const reload=landscape(s);
 reload.tick(.01,q);
 assert.equal(reload.delta(q),deep);
 assert.equal(reload.earth.delta(q),0);
});
test('Large impacts have a continuous slope with no abrupt rim or steps',()=>{
 const s=storage(),land=excavations(s),q={lon:2,lat:0};
 land.crush(q,500,300);
 const reload=excavations(s);
 assert.equal(reload.delta(q),-180);
 assert.ok(reload.delta(point(q,100,0))<reload.delta(point(q,101,0)));
 assert.ok(Math.abs(reload.delta(point(q,299.9,0)))<.001);
 assert.equal(reload.delta(point(q,301,0)),0);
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
 assert.ok(Math.abs(land.depth(10,0)-.5)<1e-7);
 const vertices=[],indices=[];
 const bed=sandBed(vertices,indices,floor,1.5,12,land.deformation);
 assert.ok(Math.abs(bed(10,0)+10.5)<1e-7);
 assert.ok(bed(11,0)>bed(10,0)&&bed(11,0)<-10);
 assert.equal(bed(16,0),-10);
 let inclined=0;
 for(let k=0;k<indices.length;k+=3){
   const tri=indices.slice(k,k+3).map(j=>vertices.slice(j*6,j*6+3));
   const [x,y,z]=[0,1,2].map(i=>tri.reduce((sum,p)=>sum+p[i],0)/3);
   if(Math.abs(z+10)>1e-6)inclined++;
   assert.ok(Math.abs(bed(x,y)-z)<1e-7);
 }
 assert.ok(inclined>1);
});

test('Old weapon columns blend into the relief when revisiting, without double damage or lost marks',()=>{
 const s=storage(),q={lon:0,lat:0};
 const cuts=Array.from({length:48},(_,i)=>({lon:i/100,lat:0,z:800,size:.14,depth:.5}));
 cuts.push({...cuts[0],lon:.2/111195});
 s.setItem('hd.excavation.1',JSON.stringify(cuts));
 const field=landscape(s);
 field.tick(.01,q);
 assert.equal(field.delta(q),-.5);
 assert.ok(field.delta(point(q,.4,0))<0);
 field.tick(.01,cuts[47]);
 assert.equal(field.delta(cuts[47]),-.5);
 field.tick(.01,q);
 assert.equal(field.delta(q),-.5);
 field.earth.crush({lon:2,lat:0},500,300);
 field.save();
 const reload=landscape(s);
 reload.tick(.01,q);
 assert.equal(reload.delta(q),-.5);
 reload.clear();reload.tick(.01,q);
 assert.equal(reload.delta(q),0);
});