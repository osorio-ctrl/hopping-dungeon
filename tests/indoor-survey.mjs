// Full V7 traversal, including the surface registry. Run with node tests/indoor-survey.mjs --models.
import {readFileSync} from 'node:fs';
import {survey,building} from '../web/leviatham/v7/survey.js';
import {crownPlan} from '../web/leviatham/v7/crownPlan.js';
import {Trial} from '../web/leviatham/v7/sim.js';
import {fitStairs,acrossLanding} from '../web/leviatham/v7/stairs.js';
import {cabinet,voxelRuns,compatible} from '../web/leviatham/v7/gabinete.js';
import '../web/leviatham/v7/gabinete/interaction.js';
import '../web/leviatham/v7/gabinete/native.js';
const read=n=>readFileSync('web/leviatham/v7/gabinete/'+n,'utf8');
const source=cabinet(async n=>read('datos/'+n)),surface=cabinet(async n=>read('crown/'+n),source);
const data=await survey(readFileSync('web/leviatham/v7/atlas.html','utf8'),false);
const plots=[...data.plots,...crownPlan().plots];
const stats={buildings:0,floors:0,rooms:0,corners:0,blockedCorners:0,free:0,reached:0,disconnected:0,missingRooms:0,doors:0,blockedDoors:0,landings:0,blockedLandings:0,flightClips:0,obstructions:0,missingPanels:0,extraPanels:0};
const examples={};
function fail(key,id){stats[key]++;const list=examples[key]??=[];if(list.length<8)list.push(id)}
const step=Number(process.env.STEP||.4);
function walk(m,f){
 const id=m.plotId+'-'+f.k,s=f.scene,c=f.stair;
 for(const o of s.doors)o.bar.retracted=true;
 const nx=Math.ceil(m.length/step)+2,nz=Math.ceil(m.depth/step)+2;
 const z0=-m.depth*.5;
 const grid=new Uint8Array(nx*nz),queue=new Int32Array(nx*nz);
 let first=-1,free=0,best=Infinity;
 const entry=s.doors.find(d=>d.kind==='entrada')?.center||[c?.x??0,c?.z??0];
 for(const b of s.solids){
  if(b.dead||b.held||b.stored||b.y+b.h<=.1||b.y>=3.461||b.walkThrough)continue;
  const dx=(Math.abs(b.c)*b.w+Math.abs(b.s)*b.d)/2+1,dz=(Math.abs(b.s)*b.w+Math.abs(b.c)*b.d)/2+1;
  for(let j=Math.max(1,Math.floor((b.z-dz-z0)/step));j<Math.min(nz-1,(b.z+dz-z0)/step+1);j++)
   for(let i=Math.max(1,Math.floor((b.x-dx)/step));i<Math.min(nx-1,(b.x+dx)/step+1);i++)
    if(Trial.hit(b,(i-.5)*step,(j-.5)*step+z0,.96))grid[i+nx*j]=3;
 }
 for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){
  const x=(i-.5)*step,z=(j-.5)*step+z0;
  if(grid[i+nx*j]||!Trial.inside(x,z,m.footprint))continue;
  const n=i+nx*j;grid[n]=1;free++;
  const d=(x-entry[0])**2+(z-entry[1])**2;
  if(d<best){best=d;first=n}
 }
 stats.free+=free;
 let head=0,end=0;
 if(first>=0){grid[first]=2;queue[end++]=first}
 const dirs=[-1,1,nx,-nx],diagonals=[nx+1,nx-1,-nx+1,-nx-1];
 while(head<end){
  const p=queue[head++];
  for(const delta of diagonals)if(grid[p+delta]===1&&grid[p+Math.sign(delta)*nx]===3&&grid[p+delta-Math.sign(delta)*nx]===3){
   const i=p+delta,x=(p%nx+i%nx-1)*step/2,z=(Math.floor(p/nx)+Math.floor(i/nx)-1)*step/2+z0;
   if(s.valid(x,z,.96)){grid[i]=2;queue[end++]=i}
  }
  for(const delta of dirs)if(grid[p+delta]===1){
   grid[p+delta]=2;queue[end++]=p+delta;
  }
 }
 stats.reached+=end;
 if(end!==free&&process.argv.includes('--plan')){
  // Find the shortest cut from an isolated pocket to the main network.
  const point=i=>[(i%nx-.5)*step,(Math.floor(i/nx)-.5)*step+z0];
  const border=queue.subarray(0,end).filter(i=>dirs.some(d=>grid[i+d]!==2));
  let cost=Infinity,cut;
  for(let i=0;i<grid.length;i++)if(grid[i]===1){
   const [a,b]=point(i);
   for(const j of border){
    const [x,z]=point(j),d=(x-a)**2+(z-b)**2;
    if(d>=cost)continue;
    const u=(x+a)/2,v=(z+b)/2;
    if(!Trial.inside(u,v,m.footprint))continue;
    if(!s.solids.some(w=>w.isWall&&!w.skin&&w.y===0&&Trial.hit(w,u,v,1.32)))continue;
    cost=d;cut=[+u.toFixed(2),+v.toFixed(2)];
   }
  }
  console.log('pass',JSON.stringify([m.plotId,cut,free-end,Math.sqrt(cost)]));
 }
 if(end!==free)fail('disconnected',[id,free-end,free]);
 function near(x,z,dist){
  const u=Math.round(x/step+.5),v=Math.round((z-z0)/step+.5),r=Math.ceil(dist/step);
  for(let i=Math.max(1,u-r);i<=Math.min(nx-2,u+r);i++)for(let j=Math.max(1,v-r);j<=Math.min(nz-2,v+r);j++)
   if(grid[i+nx*j]===2&&Math.hypot((i-.5)*step-x,(j-.5)*step+z0-z)<dist)return true;
  return false;
 }
 for(const room of f.rooms){
  stats.rooms++;
  if(!near(room.x,room.z,1.6))fail('missingRooms',[id,room.kind,room.x,room.z]);
  for(const [x,z] of room.polygon){
   stats.corners++;
   // Closest walkable sample inside this room, including acute corners.
   let nearest=Infinity,status=0;
   for(let radius=2;radius<2*Math.max(m.length,m.depth);radius*=2){
    const u=Math.round(x/step+.5),v=Math.round((z-z0)/step+.5),r=Math.ceil(radius/step);
    for(let i=Math.max(1,u-r);i<=Math.min(nx-2,u+r);i++)for(let j=Math.max(1,v-r);j<=Math.min(nz-2,v+r);j++){
     const mark=grid[i+nx*j];if(mark!==1&&mark!==2)continue;
     const a=(i-.5)*step,b=(j-.5)*step+z0,d=(a-x)**2+(b-z)**2;
     if(d<nearest&&Trial.inside(a,b,room.polygon)){nearest=d;status=mark}
    }
    if(nearest<=radius*radius)break;
   }
   if(status!==2)fail('blockedCorners',[id,x,z]);
  }
 }
 for(const d of s.doors){
  stats.doors++;
  // The front threshold is on the polygon boundary. Probe on its indoor side.
  const [x,z]=d.center,[u,v]=d.axis;
  const legal=d.kind==='entrada'?[-.12,.12].some(t=>s.valid(x-v*t,z+u*t,.96)):s.valid(x,z,.96);
  if(!legal||!near(x,z,.69))fail('blockedDoors',[id,d.id,d.width]);
 }
 if(c)for(const b of s.things)if(!b.parent&&!b.stored&&b.h>.14&&acrossLanding(c,b))fail("obstructions",[id,b.name]);
 for(const port of c?.ports||[]){
  stats.landings++;
  if(!s.valid(port.x,port.z,.96)||!near(port.x,port.z,.55))fail('blockedLandings',id);
  if(!port.path.every(([x,y,z])=>s.valid(x,z,.96)))fail('flightClips',id);
 }
 stats.floors++;
}
for(const [idx,p] of plots.entries()){
 if(idx%Number(process.env.SHARDS||1)!==Number(process.env.PART||0))continue;
 const m=building(p);
 for(const f of m.floors)f.scene=Trial.scene(m,f);
 fitStairs(m);
 const model=process.argv.includes('--models')?await (p.id.startsWith('S')?surface:source).model(p.id):null;
 if(process.argv.includes('--models')&&(!model||!compatible(m,model)))throw Error(p.id);
 for(const f of m.floors){
  if(model){
   const pins=[],raw=voxelRuns(model,{level:f.k,interior:true,contents:true,pins,stair:f.stair});
   const kit=V7Kit.create(raw,pins,{},f.scene);
   const leaves=kit.parts.filter(o=>o.type==='door'||o.type==='slide');
   for(const d of f.scene.doors)if(!leaves.some(o=>o.bar===d.bar))fail('missingPanels',[p.id,d.id]);
   for(const o of leaves)if(!f.scene.doors.some(d=>o.bar===d.bar))fail('extraPanels',[p.id,o.x,o.z]);
  }
  walk(m,f);
 }
 stats.buildings++;
 if(stats.buildings%150===0)console.log(JSON.stringify(stats))
}
console.log(JSON.stringify(stats),JSON.stringify(examples))

if(['blockedCorners','disconnected','missingRooms','blockedDoors','blockedLandings','flightClips',
    'obstructions','missingPanels','extraPanels'].some(k=>stats[k]))process.exitCode=1;
