// Deterministic stress scenes. CPU only; rendering and presentation require a real GPU.
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {build} from '../web/leviatham/geometry.js';
import {loadDorsal} from '../web/leviatham/wild.js';
import {dorsal} from '../web/leviatham/voxelHull.js';
import {streetMap,streetFrame} from '../web/leviatham/footing.js';
import {meadowView} from '../web/leviatham/streetView.js';
import {harvest} from '../web/leviatham/harvest.js';
import {meadows} from '../web/leviatham/meadow.js';
import {deckSPH} from '../web/leviatham/deckSPH.js';
import {hydraulics} from '../web/leviatham/hydraulics.js';
import {migratingSpine} from '../web/leviatham/motion.js';
import {shot,fly} from '../web/mage/weapons.js';
function report(name,values,extra={}){
 const sorted=values.slice().sort((a,b)=>a-b);
 console.log(JSON.stringify({name,mean:+(values.reduce((a,b)=>a+b,0)/values.length).toFixed(3),
 p95:+sorted[Math.ceil(sorted.length*.95)-1].toFixed(3),max:+sorted.at(-1).toFixed(3),...extra}));
}
function measure(label,fn){const start=performance.now();const result=fn();report(label,[performance.now()-start]);return result}
async function run(){
 const start=performance.now(),source=await loadDorsal(path=>new Response(readFileSync('web/'+path)).body);
 report('read/decode valley',[performance.now()-start]);
 const model=measure('build whale',()=>build(source));
 const streets=measure('collision, terrain and city',()=>streetMap(model));
 const garden=measure('vegetation buffers',()=>meadows(dorsal(model)));
 const deck=measure('SPH chart',()=>deckSPH(model));
 const flow=measure('hydraulics',()=>hydraulics(model,deck)),spine=migratingSpine();
 const frame=1/120,course={x:0,y:1},pose={lon:0,lat:0,z:6800,pitch:.012,speed:22};
 const timings=[];
 for(let i=0;i<20;i++){
   let t=performance.now();garden.update(4256+16*i,886,true);timings.push(performance.now()-t)
 }
 report('terrain boundary rebuild',timings,{instances:garden.layers.reduce((a,p)=>a+p.instances,0)});
 const views=garden.layers.map(meadowView),all=garden.layers.reduce((n,p)=>n+p.instances,0);
 const localX=garden.center[0],localZ=garden.center[1];
 const localY=streets.chart.elevation(localX,localZ);
 const body=spine(0,.012),eye=streetFrame(body,localX,localY+2,localZ-3).pos;
 const selection=[],counts=[];
 for(let i=0;i<240;i++){
   const t=performance.now(),angle=i*.025,c=Math.cos(angle),s=Math.sin(angle);
   const visible=(x,y,z,r)=>{
     const p=streetFrame(body,x,y,z).pos,dx=p[0]-eye[0],dy=p[1]-eye[1],dz=p[2]-eye[2];
     const d=dx*c+dz*s;
     return d+r>0&&Math.abs(-dx*s+dz*c)<d+.01+1.42*r&&Math.abs(dy)<d*.6+1.17*r;
   };
   let n=0;
   for(const view of views){view.update(visible);n+=view.count}
   if(i>0){selection.push(performance.now()-t);counts.push(n)}
 }
 report('meadow rotating frustum CPU',selection,{all,meanSubmitted:Math.round(counts.reduce((a,b)=>a+b,0)/counts.length),maxSubmitted:Math.max(...counts)});
 for(const mode of ['flight','vortex','surge','jet']){
   pose.z=mode==='flight'?6800:1200;
   const time=[],packs=[];
   for(let i=0;i<240;i++){
     const t=performance.now();
     flow.force=mode==='flight'?null:{id:mode,f:1,beam:mode==='jet'?[[[0,0,0],[5000,9000,5000]]]:[],heading:0,z:pose.z,beat:i*frame};
     flow.update(frame,spine(i*frame,.012),pose,[10,3]);
     const s=performance.now();deck.pack(course,flow.parts,flow.remainder);const e=performance.now();
     if(i>=40){time.push(s-t);packs.push(e-s)}
   }
   report(mode+' solver',time,{particles:deck.water.n+deck.free.n,foam:deck.stats.white,attack:flow.parts.length});
   report(mode+' pack',packs);
 }
 const arrows=Array.from({length:18},(_,i)=>shot([i*.1,0,2], [.1,1,.5],1));
 let checks=0;const times=[];
 for(let i=0;i<240;i++){
   const t=performance.now();
   for(const a of arrows)fly(a,frame,[3,1,0],()=>{checks++;return false});
   times.push(performance.now()-t);
 }
 report('18 arrows integrator (collision cost excluded)',times,{checks});
 // Repeated simultaneous volleys include real dorsal plant broadphase,
 // voxel contact/carving and terrain contact. Keep rendering separate.
 const cuts=harvest(streets.chart,garden);
 cuts.update(0,{x:localX,y:localY,z:localZ});
 const volleys=[];let impacts=0,samples=0;
 for(let i=0;i<240;i++){
   if(i%18===0)for(let j=0;j<18;j++)arrows[j]=shot([localX+j*.15,-localZ,localY+1.4],[0,1,-.45],1);
   const t=performance.now();
   for(const a of arrows){
     if(a.stuck)continue;
     const nearby=cuts.candidates(a.p[0],a.p[2],-a.p[1],.22+frame*Math.hypot(...a.v));
     fly(a,frame,[0,0,0],(p,last,v)=>{
       samples++;
       const hit=cuts.strike(nearby,p[0],p[2],-p[1],.057,'arrow',{x:a.p[0],y:a.p[1],z:a.p[2]},v);
       const hitGround=p[2]<=streets.chart.groundAt(p[0],-p[1]).height;
       if(hit&&hit!=='leaf'||hitGround){impacts++;return true}
       return false;
     });
   }
   cuts.update(frame,{x:localX,y:localY,z:localZ});
   volleys.push(performance.now()-t);
 }
 report('18 arrows real dorsal contact and harvest',volleys,{samples,impacts});
}
await run();
