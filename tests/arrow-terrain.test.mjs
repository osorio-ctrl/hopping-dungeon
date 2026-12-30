import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {network,stops} from '../web/caves/network.js';
import {shell} from '../web/caves/mesh.js';
import {destination,roomAt} from '../web/caves/world.js';
import {offset,point} from '../web/magic/coordinates.js';
import {add,heldBow,shot,fly,forward} from '../web/mage/weapons.js';
import {decode} from '../web/mage/skin.js';
import {errantGlb} from '../web/mage/errant.js';
import {pose} from '../web/mage/procedural.js';
import {locomotion} from '../web/mage/motion.js';
import {weaponTerrain} from '../web/mage/play-tools.js';
import {marineCuts} from '../web/anywater/cuts.js';

const radius=.057,wind=[0,0,0];
const field={cell:()=>({})};
function shoot(base,z,axis,terrain,time=.45){
 const arrow=shot([0,0,z],axis,1);
 for(let t=0;t<time&&!arrow.stuck;t+=.05){
   fly(arrow,.05,wind,([x,y,h])=>terrain({...point(base,x,y),z:h}));
 }
 return arrow;
}

for(const kind of ['gruta','marina'])test('An arrow crosses the entrance and hits real walls and vaults in '+kind,()=>{
 const site={...stops[kind],kind},marine=kind==='marina',exterior=marine?-21:180;
 const net=network(site,()=>exterior);
 shell(net);
 const base=destination(kind),caves={
   locate:(q,z,r)=>roomAt(net,...offset(site,q),z,r),disturb(){},
 };
 const start=caves.locate(base,exterior-15,0).height+1.55;
 // The entire shot is below the elevation of the uncut exterior.
 assert.ok(start<exterior);
 let sand=0;
 const scene={reefStrike(){sand++;return 'stone'},waterDepth:()=>21};
 const probe=q=>weaponTerrain(q,radius,'arrow',scene,{...field,caves},()=>marine?0:exterior,()=>false);
 const a=shoot(base,start,forward(0),probe,.32);
 assert.ok(!a.stuck&&a.p[1]>14);
 assert.equal(sand,0);
 const wall=shoot(base,start,forward(Math.PI/2),probe);
 assert.ok(wall.stuck&&Math.abs(wall.p[0]-net.width/2)<.16);
 const below=point(base,0,10);
 const room=caves.locate(below,start,0);
 for(const side of [-1,1]){
   const b=shoot(below,start,[0,0,side],probe);
   assert.ok(b.stuck);
   assert.ok(Math.abs(b.p[2]-(side<0?room.height:room.ceiling))<.16);
 }
});

for(const level of [0,187])test('Arrows cross water at elevation '+level+' and stop at the bed',()=>{
 const base={lon:1,lat:2},lake=level>0;
 const scene={waterDepth(q,inLake){assert.equal(inLake,lake);return 12}};
 const probe=q=>weaponTerrain(q,radius,'arrow',scene,field,()=>level,()=>lake);
 const a=shoot(base,level-3,forward(0),probe);
 assert.ok(!a.stuck&&a.p[1]>20);
 const b=shoot(base,level+2,[0,0,-1],probe);
 assert.ok(b.stuck&&Math.abs(b.p[2]-level+12)<.15);
 const c=shoot(base,level-4,[0,0,1],probe);
 assert.ok(!c.stuck&&c.p[2]>level);
});

test('Loaded sand and reef voxels take precedence over the depth chart',()=>{
 const base={lon:0,lat:0},cuts=marineCuts();
 cuts.reset(base,0,1.5);
 cuts.split([0,7,-6,1,1,2,0]);
 const scene={reefStrike:(q,r,w)=>cuts.strike(q,r,w,()=>-12),waterDepth:()=>4};
 const probe=q=>weaponTerrain(q,radius,'arrow',scene,field,()=>0,()=>false);
 const a=shoot(base,-6,forward(0),probe);
 assert.ok(a.stuck&&Math.abs(a.p[1]-6.5)<.15);
 assert.ok(cuts.dirty);
});

test('The actual bow clears the player while walking on the bed and swimming above it',()=>{
 const bytes=errantGlb(readFileSync('web/mage/maga.glb'));
 for(const action of ['Walk','Swim']){
   const swim=action==='Swim',step=pose(null,null,decode(bytes));
   const body={...locomotion(),action,swimming:swim,onBed:!swim,depth:swim?5:8,immersionBlend:+swim};
   const base={lon:0,lat:0,range:8,tool:{id:'bow',pull:1,aim:1,down:true,x:0,y:0,pitch:0}};
   let joints;
   for(let i=0;i<60;i++)joints=step(action,0,1/60,base,Math.PI/2,-body.depth,()=>-8,wind,null,body).joints;
   const {grip,dir}=heldBow(joints,0,0);
   const a=shot(add(grip,dir,.05),dir,1);
   const scene={waterDepth:()=>8};
   fly(a,.31,wind,([x,y,h])=>weaponTerrain({...point(base,x,y),z:h-body.depth+.025-.805*body.immersionBlend},
     radius,'arrow',scene,field,()=>0,()=>false));
   assert.ok(!a.stuck&&a.p[1]>14);
 }
});

test('An ordinary land shot flies free, then sticks at the impact sample',()=>{
 const base={lon:0,lat:0};
 let last;
 const a=shoot(base,43,forward(0,-.23),q=>{
   last=q.z;
   return weaponTerrain(q,radius,'arrow',{},field,()=>40,()=>false);
 });
 assert.ok(a.stuck&&a.p[1]>10);
 assert.equal(a.p[2],last);
 assert.ok(Math.abs(last-40)<.1);
});
