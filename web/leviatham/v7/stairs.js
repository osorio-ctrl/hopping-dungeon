// The V7 generator already reserves one vertical core in the entrance hall.
// Fit a continuous helical flight there without changing the plot or frontage.
const {sin,cos,PI,hypot,min,max,abs}=Math;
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
  let a=0,best=-1,r=2.18;
  for(const w of s.solids){
   if(w.stored||w.y>m.clear-.4)continue;
   const u=x-w.x,v=z-w.z;
   r=min(r,hypot(max(0,abs(u*w.c+v*w.s)-w.w/2),max(0,abs(v*w.c-u*w.s)-w.d/2))-.05);
  }
  for(let j=0;j<24;j++){
   const t=j*PI/12;
   let score=0;
   for(let d=.6;d<4.2;d+=.35){
    if(!s.valid(x+d*cos(t),z+d*sin(t),.97))break;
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
