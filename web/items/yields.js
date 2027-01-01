import {biomes} from '../flora/catalog.js';
import {offset} from '../magic/coordinates.js';

let sink;
export function receive(fn){sink=fn}
export function drop(q,id,count=1,source){return sink?.(q,id,count,source)}
export function plantLoot(q,plant,tree,leaf,source,roll=Math.random()){
 drop(q,'coin',1,source);
 const species=biomes[Math.floor(plant/10)]?.species[plant%10];
 const kind=species?.habit,suffix=species?':'+plant:'';
 if(kind==='cactus')return drop(q,'cactus'+suffix,1,source);
 if(tree&&!leaf)return drop(q,'wood',1,source);
 if(tree){
   if(roll<.25)return drop(q,'leaf'+suffix,1,source);
   if(roll<.35)return drop(q,'treeSeed'+suffix,1,source);
   return;
 }
 if(kind==='bush'||kind==='mat'||!species)return drop(q,'bush'+suffix,1,source);
 if(species.bud!=='-')return drop(q,'flower'+suffix,1,source);
 return drop(q,kind==='tuft'?'grass':'bush'+suffix,1,source);
}
export function creatureLoot(a,s,q,ghost=false){
 if(a.dorsal){
   const [x,y]=offset({lon:0,lat:0},q);q={x,y,z:q.z};
 }
 drop(q,'coin',ghost?3:1,a.id);
 if(s?.body==='fungus')return;
 drop(q,'bone');drop(q,'heart');
 if(ghost)drop(q,'ectoplasm');
 else if(['bird','penguin'].includes(s?.body))drop(q,'feather');
 else if(['fish','fin','angler','snake','turtle'].includes(s?.body))drop(q,'scale');
 else if(!s||s.body==='whale'||!s.water)drop(q,'leather');
}
