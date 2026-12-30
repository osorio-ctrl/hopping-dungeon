import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from '../web/leviatham/geometry.js';
import {loadDorsal} from '../web/leviatham/wild.js';
import {streetMap} from '../web/leviatham/footing.js';
import {meadows} from '../web/leviatham/meadow.js';
import {harvest} from '../web/leviatham/harvest.js';
import {hullIndex,townImpact} from '../web/leviatham/impact.js';
import {species} from '../web/fauna/species.js';
import {strike} from '../web/fauna/physics.js';
import {leviathamGrid,wildlifeGrid} from '../web/combat/volume.js';
import {bindBody,damage,mend} from '../web/combat/injury.js';
import {fly,shot} from '../web/mage/weapons.js';
import {residents} from '../web/leviatham/valleyFauna.js';

const model=build(await loadDorsal(path=>new Response(readFileSync('web/'+path)).body));
const map=streetMap(model),{chart}=map;
const q={x:4256,z:886,y:chart.elevation(4256,886)};
const meadow=meadows(chart),cuts=harvest(chart,meadow);
function update(x){
 meadow.update(x,q.z,true);
 cuts.update(.016,{...q,x});
}
update(q.x);
const list=()=>cuts.candidates(q.x,q.y,q.z,12);

test('dorsal arrows open the bark, the blade severs it and the cut survives streaming',()=>{
 const tree=list().find(a=>a.tree&&a.size>6);
 const {x,y,z}=tree;
 const origin={x:x-1.5,y:-z,z:y+1};
 const bolt=shot([x-1,y+1,z],[1,0,0],1);
 fly(bolt,.05,[0,0,0],([a,b,c],_,v)=>cuts.strike([tree],a,b,c,.057,'arrow',origin,v)==='wood');
 assert.ok(bolt.stuck);
 assert.ok(tree.p.roots[tree.i+3]<0);
 assert.ok(tree.boxes.length);
 for(let pass=0;pass<6&&!cuts.logs.length;pass++){
   for(let dx=-.94;dx<.96;dx+=.05){
     if(cuts.strike([tree],x+dx,y+1,z,.09,'sword',origin,[12,0,0])==='wood')break;
   }
 }
 assert.equal(cuts.logs.length,1);
 assert.ok(tree.mark.stump>0);
 for(let i=0;i<200;i++)cuts.update(.025,q);
 const log=cuts.logs[0];
 assert.ok(Math.abs(log.basis[8])<.8);
 assert.ok(cuts.batch.instances>0&&cuts.batch.roots.every(Number.isFinite));
 update(q.x+180);update(q.x);
 const back=list().find(a=>a.x===x&&a.z===z&&a.tree);
 assert.equal(back.mark.stump,tree.mark.stump);
 assert.ok(back.boxes.every(b=>b[2]+b[5]/2<=tree.mark.stump+.00001));
});
test('a grass cut remains passable and the lake rock loses actual volume',()=>{
 const grass=list().find(a=>a.p===meadow.grass);
 const {x,y,z}=grass,origin={x,y:-z,z:y};
 assert.equal(cuts.strike([grass],x,y+.1*grass.size,z,.05,'arrow',origin,[1,0,0]),'leaf');
 assert.equal(cuts.strike([grass],x,y+.1*grass.size,z,.05,'arrow',origin,[1,0,0]),undefined);
 const p=chart.reef.find(a=>a.rock);
 const [u,h,w]=p.roots;
 const rock=cuts.candidates(u,h,w,1).find(a=>a.p===p&&a.i===0);
 assert.equal(cuts.strike([rock],u,h+.2,w,.05,'sword',origin,[1,0,0]),'stone');
 const volume=boxes=>boxes.reduce((s,b)=>s+b[3]*b[4]*b[5],0);
 assert.ok(volume(rock.boxes)<volume(p.floorBoxes));
});
test('deformation changes collision and drawn tread even on a tile boundary',()=>{
 const {x,z}=q,h=chart.elevation(x,z),far=chart.elevation(x+3,z);
 cuts.dig(x,z,.4455);
 const y=chart.groundAt(x,z).height;
 assert.ok(y<h&&y>h-.45);
 assert.equal(chart.elevation(x+3,z),far);
 for(const v of [x-.25,x+.25])assert.ok(Math.abs(meadow.terrain.height(v,z)-chart.elevation(v,z))<.0001);
 update(x+160);update(x);
 assert.ok(Math.abs(meadow.terrain.height(x,z)-y)<.0001);
});
test('hull uses the visible shell, repeated hits pass through and regeneration closes the opening',()=>{
 const grid=leviathamGrid(model),hit=hullIndex(model,grid),boss={};
 const frame=bindBody(boss,grid,{lon:0,lat:0,z:0},1,c=>[c.x,c.y,c.z]);
 const z=chart.side(7310,530,1);
 const touch=()=>hit(7310,530,z-.03,.057,boss.wound?.holes);
 assert.ok(touch());
 assert.equal(hit(7310,3100,0,.057),undefined);
 damage(boss,{frame,cell:touch()},.22);
 assert.equal(touch(),undefined);
 const n=boss.wound.holes.size;
 mend(boss,3.4);
 assert.ok(boss.wound.holes.size<n);
 mend(boss,40);
 assert.ok(!boss.wound&&touch());
});
test('arrows can damage new London districts outside the old footprint',()=>{
 const {town}=chart,mask=map.damage.mask;
 const hit=townImpact(town,mask);
 const {x,y,z}=town.towns.find(t=>t.x>7200);
 assert.ok(hit(x,y,z,.06,false));
 assert.ok(mask.missing(x,y,z));
 assert.equal(hit(x,y,z,.06,false),false);
});
test('deck wildlife rebuilds missing cells, heart loss remains fatal',()=>{
 const nearby=residents(),now=Date.now();
 const a=nearby(chart,q,0,0,now)[0];
 const grid=wildlifeGrid(species[a.kind]);
 const frame=bindBody(a,grid,{lon:a.lon,lat:a.lat,z:q.y},1,c=>[c.x,c.y,c.z]);
 damage(a,{frame,cell:grid.heart},.3);
 assert.ok(a.wound.heart&&a.wound.holes.size);
 for(let i=0;i<200;i++)nearby(chart,q,.05,i*50,now);
 assert.equal(a.wound,undefined);
 damage(a,{frame,cell:grid.heart},.3);
 strike(a,1,0,0,.3,now,{frame,cell:grid.heart});
 assert.ok(a.dead);
 const size=a.wound.holes.size;
 nearby(chart,q,30,30000,now);
 assert.equal(a.wound.holes.size,size);
 nearby(chart,{...q,x:q.x+160},.016,31000,now);
 assert.ok(!nearby(chart,q,.016,31001,now).some(b=>b.id===a.id));
});
