import {bodyFrame,damage,worldCell} from '../combat/injury.js';
import {point} from '../magic/coordinates.js';
const shells=new WeakMap();
// A support point per section and side. Never probe the hollow centre,
// decorative water, or a cell that has already been sheared off.
function supports(grid){
 if(shells.has(grid))return shells.get(grid);
 const groups=new Map();
 for(const c of grid.cells.values()){
   const k=Math.floor((c.x-grid.origin[0])/(grid.step*(grid.width>32?9:4)))*3+
      (Math.abs(c.y)<grid.step*3?0:c.y<0?1:2);
   if(!groups.has(k))groups.set(k,[]);
   groups.get(k).push(c);
 }
 const rows=[...groups.values()].map(row=>row.sort((a,b)=>a.z-b.z));
 shells.set(grid,rows);
 return rows;
}
export function rockResponse(speed,step,overlap){
 const energy=Math.min(1.65,Math.abs(speed)/Math.max(1,step*6));
 const size=step*Math.min(6,.85+3.3*energy);
 const blocked=overlap>size*.6;
 return {size,blocked,power:.06+.14*energy,brake:blocked?.73:.31};
}
export function collideHull(actor,p,env,dt,ram=false,preview=false){
 const frame=bodyFrame(actor);
 if(!frame||actor.dead||!env?.field?.earth||dt<=0)return;
 if(!ram){
   actor.probeIn=(actor.probeIn||0)-dt;
   if(actor.probeIn>0)return;
   actor.probeIn=.12;
 }
 const {grid,scale}=frame,step=grid.step*scale;
 let contact,overlap=0;
 for(const row of supports(grid)){
   const cell=row.find(c=>!actor.wound?.holes.has(c.id));
   if(!cell)continue;
   const q=worldCell(frame,cell);
   if(q.z>9200)continue;
   const bed=env.surface(q);
   if(bed.wet&&(!ram||!(bed.depth>0)))continue;
   const z=bed.wet?bed.z-bed.depth:bed.z;
   const depth=z-q.z+step*.5;
   if(depth>overlap){overlap=depth;contact={q,cell,z,wet:bed.wet}}
 }
 if(!contact)return;
 const {q,cell,z}=contact;
 if(preview||contact.wet)return {q:{...q,z},wet:contact.wet,glance:true};
 const response=rockResponse(Math.hypot(p.speed,p.vertical||0),step,overlap);
 const {size,power,blocked}=response;
 const side=s=>{
   const h=p.heading+s*.85;
   const b=env.surface(point(q,Math.sin(h)*size*2,Math.cos(h)*size*2));
   return b.wet?0:b.z;
 };
 const turn=blocked?(side(1)<side(-1)?1:-1):0;
 env.field.earth.crush(q,z,size);
 if(env.strike)env.strike(actor,power,{cell,frame});
 else damage(actor,{cell,frame},power,[0,0,Math.min(40,step)]);
 const fatal=actor.wound?.heart===false;
 actor.probeIn=.42;
 return {...response,turn,fatal,overlap,q,z};
}
// Steering is fed through the same helm history that flexes the spine.
export function deflect(arena,p,impact){
 const run=arena.run??={at:{lon:p.lon,lat:p.lat,z:p.z},heading:p.heading,pitch:p.pitch};
 run.aligned=false;run.elapsed=0;
 const prior=run.impact;
 // Keep one escape side while the rest of the body crosses the ridge.
 if(impact.blocked&&!run.escape)run.escape={side:impact.turn,yaw:0};
 if(run.escape)run.escape.hold=4;
 run.impact={turn:run.escape?.side||impact.turn,brake:Math.max(prior?.brake||0,impact.brake),
   left:impact.blocked?1.65:Math.max(prior?.left||0,.6)};
}
