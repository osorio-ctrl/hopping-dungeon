import {gameStore} from '../saves.js';
// Stable procedural placement IDs survive chunk rebuilds and changes of LOD.
export function harvestLog(name){
 const key='hd.harvest.v1.'+name;
 let marks=new Map();
 try{marks=new Map(JSON.parse(gameStore().getItem(key)||'[]'))}catch{}
 function mark(id,damage){
   const rest=Math.max(0,(marks.get(id)??1)-damage);
   marks.set(id,rest);
   if(marks.size>4096)marks.delete(marks.keys().next().value);
   return rest;
 }
 function save(){
   try{gameStore().setItem(key,JSON.stringify([...marks]))}catch{}
 }
 return {remaining:id=>marks.get(id)??1,
   cut(id,damage){const rest=mark(id,damage);save();return rest},
   crush(ids){if(ids.length){for(const id of ids)mark(id,1);save()}}
 };
}
export function splinters(scene,q,wood,count){
 for(let n=0;n<count;n++){
   const color=(wood?[0x8a5732,0xb17c46,0x587539,0xdaaf75]:[0x847c70,0x605d5b,0xafa593])[n%(wood?4:3)];
   scene.fragment?.(q,.06+Math.random()*.115,color,[(Math.random()-.5)*11,(Math.random()-.5)*11,5+Math.random()*8]);
 }
}
