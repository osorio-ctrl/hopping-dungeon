// Non-interactive gameplay capture. Rebuild after changes to recipes, damage or motion.
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {prepareTrial,capture} from '../web/leviatham/v7/trialMeal.js';
import {bodyFrame} from '../web/combat/injury.js';
import '../web/leviatham/v7/gabinete/food.js';
import '../web/leviatham/v7/gabinete/kitchen.js';
const grid=prepareTrial(readFileSync('web/mage/maga.glb'));
function run(r){return capture(grid,V7Kitchen.result(r,'',1))}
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

const data={captures,player:sprite(grid,'xyz'.split('')),orca:sprite(bodyFrame({kind:'orca'}).grid,['y','z','x']),names:V7Food.recipes.map(r=>r[1])};
const packed=gzipSync(JSON.stringify(data),{level:9}).toString('base64');
console.log(captures.length,'replays',packed.length,'bytes',data.player.length,data.orca.length);
for(let i=0;i<17;i++){
 const t=captures[V7Food.recipes.findIndex(r=>r[4]===i)];
 console.log(i,t[0][4],t.at(-1),Math.max(...t.map(f=>f[1])));
}
writeFileSync('web/leviatham/v7/gabinete/tracks.js',"globalThis.V7Tracks='"+packed+"';\n");

