// The V7 generator already reserves one vertical core in the entrance hall.
// Fit a continuous helical flight there without changing the plot or frontage.
import {Trial} from './sim.js';
const {sin,cos,PI,hypot,min,max,abs}=Math;
function gap(b,x,z){
 const u=x-b.x,v=z-b.z;
 return hypot(max(0,abs(u*b.c+v*b.s)-b.w/2),max(0,abs(v*b.c-u*b.s)-b.d/2));
}
const fixture=b=>!b.parent&&!b.stored&&b.h>.14&&b.name!=='Ascensor';
export function acrossLanding(core,b){
 if(gap(b,core.x,core.z)<core.r+.06)return true;
 for(const p of core.ports){
  const a=Math.atan2(p.z-core.z,p.x-core.x);
  for(let d=core.r*.55;d<=core.r+1.6;d+=.3)
   if(gap(b,core.x+d*cos(a),core.z+d*sin(a))<.99)return true;
 }
 return false;
}
// Move an entire display, including stock, without changing the original
// asset coordinates used to match individual voxel ranges on reload.
function clearLanding(f){
 const core=f.stair,s=f.scene;
 const roots=s.things.filter(fixture);
 const fixed=new Set();
 function move(b,repack){
  const neighbours=roots.filter(o=>o!==b&&o.y+o.h>b.y&&o.y<b.y+b.h);
  const overlaps=(x,z,o)=>abs(x-o.x)<(b.w+o.w)/2+.06&&abs(z-o.z)<(b.d+o.d)/2+.06;
  const room=f.rooms.find(r=>r.id===b.room);
  if(!room)return false;
  const oldX=b.x,oldZ=b.z;
  const fits=(x,z,anyRoom=false,swap=false)=>{
   if(!Trial.inside(x,z,anyRoom?s.m.footprint:room.polygon)||acrossLanding(core,{...b,x,z}))return false;
   if(!swap&&neighbours.some(o=>overlaps(x,z,o)))return false;
   for(const w of s.solids){
    if(!w.isWall&&!w.leaf)continue;
    const dx=x-w.x,dz=z-w.z,c=abs(w.c),t=abs(w.s),pad=w.leaf?1:.04;
    if(abs(dx)>=(w.w*c+w.d*t+b.w)*.5+pad||abs(dz)>=(w.w*t+w.d*c+b.d)*.5+pad)continue;
    if(abs(dx*w.c+dz*w.s)<(w.w+b.w*c+b.d*t)*.5+pad&&abs(dz*w.c-dx*w.s)<(w.d+b.w*t+b.d*c)*.5+pad)return false;
   }
   return s.valid(x,z,.02);
  };
  let target;
  for(let d=.32;d<max(room.w,room.d)&&!target;d+=.32)for(let j=0;j<32;j++){
   const x=oldX+d*cos(j*PI/16),z=oldZ+d*sin(j*PI/16);
   if(fits(x,z)){target={x,z};break}
  }
  // A compact hall may have no spare alcove. Try the closest free
  // footprint elsewhere on this floor, never in a doorway.
  if(!target){
   let best=Infinity;
   for(let x=b.w/2;x<s.m.length;x+=.32)for(let z=(b.d-s.m.depth)/2;z<s.m.depth/2;z+=.32){
    const d=(x-oldX)**2+(z-oldZ)**2;
    if(d<best&&fits(x,z,true)){best=d;target={x,z}}
   }
  }
  if(!target&&repack){
   // In very small rooms a chair or side table may occupy the only
   // alternative. Reserve the new footprint before moving that neighbour.
   search:for(let x=b.w/2;x<s.m.length;x+=.32)for(let z=(b.d-s.m.depth)/2;z<s.m.depth/2;z+=.32){
    if(!fits(x,z,true,true))continue;
    const conflicts=neighbours.filter(o=>overlaps(x,z,o));
    if(conflicts.length>3||conflicts.some(o=>fixed.has(o)||o.w*o.d>b.w*b.d*.8))continue;
    b.x=x;b.z=z;
    const ok=conflicts.every(o=>move(o,false));
    b.x=oldX;b.z=oldZ;
    if(ok){target={x,z};break search}
   }
  }
  if(!target)return false;
  const to=f.rooms.find(r=>Trial.inside(target.x,target.z,r.polygon));
  const shift=o=>{
   if(to)o.room=to.id;
   o.x+=target.x-oldX;o.z+=target.z-oldZ;
   for(const c of s.things)if(c.parent===o.id)shift(c);
  };
  shift(b);fixed.add(b);return true;
 }
 for(const b of roots)if(acrossLanding(core,b))move(b,true);
}
export function fitStairs(m){
 if(m.floors.length<2)return;
 const floors=m.floors;
 const shafts=floors.map(f=>f.scene.things.find(b=>b.name==='Ascensor'));
 if(shafts.some(b=>!b))return;
 const {x,z}=shafts[0];
 // Align the landings towards the clearest approach on each floor.
 for(const [k,f] of floors.entries()){
  const s=f.scene,b=shafts[k];
  b.stored=true;
  if(s.solids.includes(b))s.solids.splice(s.solids.indexOf(b),1);
  const nearby=s.things.filter(o=>fixture(o)&&gap(o,x,z)<5.6);
  let a=0,best=-1,r=2.18;
  for(const w of s.solids){
   if(w.walkThrough||w.stored||w.y>m.clear-.4)continue;
   const u=x-w.x,v=z-w.z;
   r=min(r,hypot(max(0,abs(u*w.c+v*w.s)-w.w/2),max(0,abs(v*w.c-u*w.s)-w.d/2))-.05);
  }
  for(const o of nearby)r=min(r,max(1.26,gap(o,x,z)-.08));
  for(let j=0;j<48;j++){
   const t=j*PI/24;
   let score=0;
   for(let d=.6;d<4.2;d+=.35){
    if(!s.valid(x+d*cos(t),z+d*sin(t),.97))break;
    const offset=k&&k+1<floors.length?.52:0;
    if(nearby.some(o=>min(gap(o,x+d*cos(t+offset),z+d*sin(t+offset)),gap(o,x+d*cos(t-offset),z+d*sin(t-offset)))<1))break;
    score+=1;
    if(s.valid(x+d*cos(t),z+d*sin(t),1.3))score+=.3;
   }
   if(score>best){best=score;a=t}
  }
  f.stair={x,z,a,r:max(1.05,r),ports:[]};
 }
 const r=min(...floors.map(f=>f.stair.r));
 for(const [k,f] of floors.entries()){
  const core=f.stair;
  core.r=r;
  for(const dir of [1,-1]){
   if(!floors[k+dir])continue;
   const theta=core.a+dir*(k&&k+1<floors.length ? .52 : 0);
   const point={x:x+r*.75*cos(theta),z:z+r*.75*sin(theta),dir,k};
   if(floors.some(g=>!g.scene.valid(point.x,point.z,.96))){
    point.x=x+(r-.99)*cos(theta);point.z=z+(r-.99)*sin(theta);
   }
   core.ports.push(point);
  }
  // The smallest floor constrains the common shaft. Re-evaluate both
  // exits against that final radius, including the actual display sizes.
  const near=f.scene.things.filter(b=>fixture(b)&&gap(b,x,z)<r+2.7);
  const score=ports=>near.reduce((n,b)=>n+Number(acrossLanding({x,z,r,ports},b)),0);
  let count=score(core.ports);
  for(let j=0;count&&j<48;j++){
   const a=j*PI/24;
   const ports=core.ports.map(p=>{
    const t=a+(core.ports.length===2?p.dir*.52:0);
    return {...p,x:x+r*.75*cos(t),z:z+r*.75*sin(t)};
   });
   if(ports.some(p=>floors.some(g=>!g.scene.valid(p.x,p.z,.97))))continue;
   if(!f.scene.valid(x+(r+.55)*cos(a),z+(r+.55)*sin(a),.97))continue;
   const n=score(ports);
   if(n<count){count=n;core.a=a;core.ports=ports}
  }
  if(count)clearLanding(f);
 }
 for(let i=0;i<floors.length-1;i++){
  const a=floors[i],b=floors[i+1],start=a.stair.ports.find(p=>p.dir===1),end=b.stair.ports.find(p=>p.dir===-1);
  const alpha=Math.atan2(start.z-z,start.x-x),beta=Math.atan2(end.z-z,end.x-x);
  let turn=beta-alpha;
  while(turn<PI*1.3)turn+=2*PI;
  if(turn>PI*2.3)turn-=PI*4;
  const n=max(18,Math.ceil(m.pitch/.3)),path=[],steps=[];
  for(let j=0;j<=n;j++){
   const t=j/n,h=a.base+t*m.pitch,angle=alpha+turn*t;
   const radius=j===0?hypot(start.x-x,start.z-z):j===n?hypot(end.x-x,end.z-z):min(r*.65,r-.99);
   path.push([x+cos(angle)*radius,h,z+sin(angle)*radius]);
   steps.push({angle,h,w:r*.94,d:r*abs(turn)/n*1.07});
  }
  start.path=path;end.path=path.slice().reverse();
  a.stair.up=b.stair.down=steps;
 }
}
export function reachable(f,p,x,z,range=4.8){
 const d=hypot(p.x-x,p.z-z);
 if(d>range)return false;
 for(let j=1,n=Math.ceil(d/.28);j<=n;j++){
  if(!f.scene.valid(x+(p.x-x)*j/n,z+(p.z-z)*j/n,.94))return false;
 }
 return true;
}
export function drawStairs(m,k,box){
 const f=m.floors[k],core=f.stair;
 if(!core)return;
 const [u,y,v]=m.originXYZ,x=core.x+u,z=core.z+v,r=core.r;
 for(const flight of [core.down,core.up]){
  if(!flight)continue;
  box(x,y+flight[0].h,z,.21,m.pitch+.85,.21,0x533532);
  flight.forEach(({angle:a,h,w,d},i)=>{
   const block=(radius,dy,width,height,depth,color)=>box(x+radius*cos(a),y+h+dy,z+radius*sin(a),width,height,depth,color,a);
   block(.51*r,-.17,w,.18,d,i%2?0x985838:0xac6a40);
   block(.51*r,.01,w,.04,d,0xd69c5e);
   if(i<2||i>flight.length-3)return;
   if(i%2===0)block(.96*r,0,.075,1.14,.075,0x56372e);
   block(.96*r,1.08,.11,.14,d,0xca8e45);
  });
 }
}
