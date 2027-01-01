import {errantGlb} from '../../mage/errant.js';
import {decode} from '../../mage/skin.js';
import {mageGrid} from '../../combat/volume.js';
import {bindBody,bodyFrame,damage} from '../../combat/injury.js';
import {strike} from '../../fauna/physics.js';
import {locomotion,advance} from '../../mage/motion.js';
import {meals} from './meals.js';
import {point,offset} from '../../magic/coordinates.js';

let avatar;
export function prepareTrial(bytes){
 const binary=errantGlb(bytes);
 return mageGrid(decode(binary),binary);
}
// A sandbox game tick with its own body, enemies and projectile. Never mutates
// the active character, bag or the real fauna, even on a failed trial.
export async function tryMeal(plate){
 avatar??=fetch(new URL('../../mage/maga.glb',import.meta.url)).then(async r=>{
  if(!r.ok)throw Error('Errante no disponible');
  return prepareTrial(new Uint8Array(await r.arrayBuffer()));
 }).catch(e=>{avatar=null;throw e});
 return capture(await avatar,plate);
}
const origin={lon:0,lat:0,z:0};
const round=Math.round;
export function capture(grid,plate){
 const original=Math.random;
 try{
 // Repeatable inputs, same impact point and initial wound on every run.
 let seed=8272;
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const id=plate.effects[0][0],throws=id>=11;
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
  if(i===39&&!s.serveMeal(plate))throw Error(plate.dish);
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
 if(throws&&!frames.some(f=>f[7]===id||f[10]))throw Error('No impact '+plate.dish);
 if(!frames.flat().every(Number.isFinite))throw Error('Non-finite '+plate.dish);
 return frames;
 }finally{Math.random=original}
}
