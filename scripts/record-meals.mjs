// Non-interactive gameplay capture. Rebuild after changes to recipes, damage or motion.
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {errantGlb} from '../web/mage/errant.js';
import {decode} from '../web/mage/skin.js';
import {mageGrid} from '../web/combat/volume.js';
import {bindBody,bodyFrame,damage} from '../web/combat/injury.js';
import {strike} from '../web/fauna/physics.js';
import {locomotion,advance} from '../web/mage/motion.js';
import {meals} from '../web/leviatham/v7/meals.js';
import {point,offset} from '../web/magic/coordinates.js';
import '../web/leviatham/v7/gabinete/food.js';
import '../web/leviatham/v7/gabinete/kitchen.js';
const bytes=errantGlb(readFileSync('web/mage/maga.glb')),grid=mageGrid(decode(bytes),bytes);
const original=Math.random;
const origin={lon:0,lat:0,z:0};
const round=Math.round;
function run(r){
 // Repeatable inputs, same impact point and initial wound on every run.
 let seed=8272;
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const plate=V7Kitchen.result(r,'',1),id=r[4],throws=id>=11;
 const body=locomotion(),s={...origin,body,walkZ:0,bearing:0,heading:0,travel:0};
 const a={...point(origin,0,10),kind:'orca',heading:0,z:0},b={...a,...point(origin,0,13)};
 const frame=bindBody(s,grid,{...origin},2.15,p=>[p.x*2.15,p.z*2.15,p.y*2.15]);
 const cell=[...grid.cells.values()].filter(c=>c.part==='legR').sort((a,b)=>a.y-b.y)[30];
 const wound=()=>damage(s,{frame,cell},.45,[0,0,1]);
 if(id===0){wound();s.wound.delay=0}
 if(id===3)body.lift=7;
 const spells=[],step=meals(s,{actors:[a,b]},{impact(q,spell){spells.push(spell.op)}},()=>0);
 const frames=[];
 for(let i=0;i<=270;i++){
  if(i===39&&!s.serveMeal(plate))throw Error(r[1]);
  step(1/60);
  if(i===100&&id===9)wound();
  if(i===100&&id===11)strike(a,0,0,2,.29,0);
  if(i>=40&&[1,2,3,4,8].includes(id)){
   advance(body,s,{strength:id<=2?1:0,direction:0,run:true,jump:i===48&&id===8},1/60,()=>({height:0,water:id===1,ceiling:Infinity}));
  }
  if(i%5)continue;
  const shot=s.foodShot?.pos;
  frames.push([round(offset(origin,s)[1]*100),round(body.lift*100),round(s.swordScale*100),round(s.bowScale*100),
   s.wound?.holes.size||0,shot?round(offset(origin,shot)[1]*100):-1,shot?round(shot.z*100):0,
   a.mealStatus?.id??-1,a.wound?.holes.size||0,b.wound?.holes.size||0,spells.length,round(s.mealGuard*100)]);
 }
 if(throws&&!frames.some(f=>f[7]===id||f[10]))throw Error('No impact '+r[1]);
 if(!frames.flat().every(Number.isFinite))throw Error('Non-finite '+r[1]);
 return frames;
}
function sprite(g,axes){
 const pixels=new Map();
 for(const c of g.cells.values()){
  let [x,y,z]=axes.map(a=>Math.round(c[a]/g.step));
  const k=x+','+y;
  if(!pixels.has(k)||pixels.get(k)[3]<z)pixels.set(k,[x,y,c.color,z]);
 }
 return [...pixels.values()].map(([x,y,c])=>[x,y,c]);
}
const captures=V7Food.recipes.map(run);
Math.random=original;
const data={captures,player:sprite(grid,'xyz'.split('')),orca:sprite(bodyFrame({kind:'orca'}).grid,['y','z','x']),names:V7Food.recipes.map(r=>r[1])};
const packed=gzipSync(JSON.stringify(data),{level:9}).toString('base64');
console.log(captures.length,'replays',packed.length,'bytes',data.player.length,data.orca.length);
for(let i=0;i<17;i++){
 const t=captures[V7Food.recipes.findIndex(r=>r[4]===i)];
 console.log(i,t[0][4],t.at(-1),Math.max(...t.map(f=>f[1])));
}
writeFileSync('web/leviatham/v7/gabinete/tracks.js',"globalThis.V7Tracks='"+packed+"';\n");

