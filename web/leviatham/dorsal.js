// TQ3280 by AccuCities, adapted under CC BY-SA 4.0. See CREDITS.md.
import {random} from './body.js';
import {grid} from './landscape.js';
import {boroughs} from './boroughs.js';
import {fountain,thames} from './water.js';

import {download,readChart,ground} from './chart.js';
export const charts=['leviatham/valley.bin','leviatham/tq3280.bin'];
export async function loadDorsal(read=download){
 const [land,london]=await Promise.all(charts.map((file,i)=>readChart(file,i===1,read)));
 const valley=land.parts.find(p=>p.name.startsWith('Valle')).mesh;
 const floor=ground(valley);
 return g=>{
   const r=random(8841);
   for(const {name,x,reach,mesh} of land.parts)g.land.surface(name,x,-1,mesh,reach);
   thames(g,london.parts.find(p=>p.name==='WATER').mesh);
   const city=boroughs(g,london.parts);
   let trees=0;
   for(let i=0;i<land.roots.length;i+=4){
     const x=land.roots[i],z=land.roots[i+2],y=floor(x,z);
     if(y===undefined||r()>.18||x>=3000&&x<=5600&&Math.abs(z)<=1300)continue;
     g.land.plant((x>7850?50:40)+Math.floor(3*r()),x,y-.55,z,land.roots[i+3],r()*6.28,x);
     trees++;
   }
   const p=valley.points;
   for(let i=0;i<p.length;i+=11){
     const x=p[i],y=p[i+1],z=p[i+2];
     if(p[i+4]<p[i+3]*1.09||p[i+4]<.38||x>2990&&x<5610&&Math.abs(z)<1310)continue;
     g.land.plant(0,x,y,z,1.2+3*r(),6.28*r(),x);
     if(r()<.07)g.land.plant(45+Math.floor(5*r()),x,y-.3,z,2+5*r(),6.28*r(),x);
   }
   // The fountain rises from the lake, behind the western island.
   g.group('Fuente del lago',6910);
   fountain(g,6910,918,-120);
   for(const sign of [-1,1]){
     g.land.surface('falls',12350,-1,grid(16,42,(s,t)=>[
       12350+85*t,450-310*t*t,sign*((1+30*s)*(1+.45*t)+275*t),.31,.66,.75,5,s,t,0,0
     ]),80);
   }
   g.layer=0;g.detail=0;
   return {trees,city,floor,source:'AccuCities TQ3280'};
 };
}
