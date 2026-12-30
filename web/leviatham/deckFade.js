import {spacing,count} from './motion.js';

// Keep one sample per 64 m cell of the existing lake and river. Follow
// their bones, including roll and breaches, rather than the whale's centre.
export function deckFade(layers){
 const cells=new Map();
 for(const {mesh} of layers){
   const p=mesh.points;
   if(p[6]!==4)continue;
   for(let j=0;j<p.length;j+=11){
     const x=p[j],z=p[j+2],key=Math.floor(x/64)*1024+Math.floor(z/64);
     if(cells.has(key))continue;
     const n=Math.min(count-2,Math.floor(x/spacing));
     cells.set(key,{x,i:16*n,t:x/spacing-n,y:p[j+1],z});
   }
 }
 const samples=[...cells.values()];
 let phase,nearest,changing=false;
 function distance(b,eye,player){
   let best=Infinity,near=165**2;
   nearest=null;
   for(const sample of samples){
     const {i,t,y,z}=sample;
     const x0=b[i+12]+y*b[i+4]+z*b[i+8],x=x0+t*(b[i+28]+y*b[i+20]+z*b[i+24]-x0);
     const y0=b[i+13]+y*b[i+5]+z*b[i+9],h=y0+t*(b[i+29]+y*b[i+21]+z*b[i+25]-y0);
     const z0=b[i+14]+y*b[i+6]+z*b[i+10],w=z0+t*(b[i+30]+y*b[i+22]+z*b[i+26]-z0);
     const d=(eye[0]-x)**2+(eye[1]-h)**2+(eye[2]-w)**2;
     if(d<near){near=d;nearest=sample}
     best=Math.min(best,d);
     if(player)best=Math.min(best,(player[0]-x)**2+(player[1]-h)**2+(player[2]-w)**2);
   }
   return Math.sqrt(best);
 }
 return {
   get nearest(){return nearest},
   get changing(){return changing},
   update(spine,eye,player,aboard,dt){
     const d=distance(spine,eye,player);
     // Ease across a wide interval. Rate limit even instantaneous camera
     // changes in real seconds, independent of bestiary playback speed.
     const target=aboard?0:Math.min(1,Math.max(0,(d-200)/1150));
     const step=Math.min(.1,Math.max(0,dt))/.85;
     if(phase===undefined||Math.abs(target-phase)<=step)phase=target;
     else phase+=Math.sign(target-phase)*step;
     changing=phase!==target;
     return phase*phase*(3-2*phase);
   }
 };
}
