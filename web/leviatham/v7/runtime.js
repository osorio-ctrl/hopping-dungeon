import {square,atSquare,isRail} from './rail.js';
import {railExit,vehicleRide,platformFloor} from './metro.js';
import {fitStairs,reachable} from './stairs.js';
import {hasArm} from '../../combat/injury.js';
export function freeArms(state){
 const t=state.tool;
 if(state.body?.ragdoll||state.body?.ledge||state.body?.linePose||t?.id==='bow'||t?.id==='flute')return [];
 const arms=[];
 if(hasArm(state,'R')&&t?.id!=='sword')arms.push('R');
 if(hasArm(state,'L')&&!t?.shield&&!t?.block)arms.push('L');
 return arms;
}
import {drop} from '../../items/yields.js';
import {rideAlong} from './connections.js';
import {building} from './survey.js';
import {Trial} from './sim.js';
import {Network} from './net.js';
import {triangles} from './tri.js';
import {network,fracture} from '../../caves/network.js';
import {shell} from '../../caves/mesh.js';
import {roomAt} from '../../caves/world.js';
import {mineralize,extract} from '../../items/mines.js';
import {harvestLog} from '../../combat/harvest.js';
import {locomotion} from '../../mage/motion.js';
import {chest} from '../../mage/wading.js';
import {buoyancy} from '../../anywater/depth.js';
const {abs,sin,cos,max,min,hypot,atan2}=Math;
export const boarded=q=>!!q?.placed&&(!q.wall||q.wall.deck===true)&&!q.flank&&!q.escort;
export function tight(net,cell){
 if(!cell||cell.open||net.kind==='barranco'||net.kind==='gigante')return false;
 function span(d){let n=1;for(let side of [-1,1])for(let k=1;k<=10;k++){
 const x=net.sample(cell.x+(d?k*side*net.step:0),cell.y+(d?0:k*side*net.step));
 if(!x)break;n++}return n*net.step}
 return min(span(0),span(1))<9||cell.ceiling-cell.floor<6.8
}
export function lens(view,state,dt,section){
 if(!section)return view;
 const u=1-Math.exp(-dt*8),rig=state.sectionRig??={angle:view.pitch,len:view.range};
 rig.angle+=(max(.68,min(1.29,state.tilt*Math.PI/180+.33))-rig.angle)*u;
 rig.len+=(min(54,max(7,state.range*1.29))-rig.len)*u;
 return {...view,range:rig.len,pitch:rig.angle,lookPitch:rig.angle,heading:state.heading,offset:0}
}
function caveAt(anchor,id,kind,history,data){
 const [x,y,z]=anchor;
 const site={lon:x/1000,lat:z/1000,kind,id:'lev7-'+id,featured:true};
 data.focus(x,y,z,id);
 const local=kind==='marina'?-20:100;
 const ref=data.chart.sample(x,z).height;
 const terrain=(u,v)=>{
 const h=data.chart.sample(x+u,z-v).height;
 return Number.isFinite(h-ref)?local+h-ref:local
 };
 const net=network(site,terrain);
 if(!net)throw Error('Cueva sin superficie');
 mineralize(net,history);
 const origin=[x,y-net.datum,z];
 // A centreline cell can still be next to the lip of the shaft. Prefer
 // the first point with headroom and walkable space around the avatar.
 let entry,score=-Infinity;
 for(const c of net.cells.values()){
 if(c.open||!c.core||c.ceiling-c.floor<5||c.radius||c.shelf)continue;
 let clear=0;
 for(const [i,j] of [[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
 for(let k=1;k<=7;k++){
 const cell=net.sample(c.x+i*k*net.step,c.y+j*k*net.step);
 if(!cell||cell.radius||cell.shelf||cell.floor>c.floor+k||cell.ceiling<c.floor+4+k*.55)break;
 clear++;
 }}
 const value=clear+min(14,c.ceiling-c.floor);
 if(value>score){entry=c;score=value}
 if(score>=70)break
 }
 const pos=c=>[x+c.x,origin[1]+c.floor,z-c.y];
 // Follow cells of this very cave instead of drawing a line through its rock.
 const mouth=net.sample(0,0),parent=new Map(),queue=[];
 if(mouth){
  queue.push(mouth);parent.set(mouth,null);
  for(let i=0;i<queue.length&&!parent.has(entry);i++){
   const cell=queue[i];
   for(const [u,v] of [[1,0],[0,1],[-1,0],[0,-1]]){
    const n=net.sample(cell.x+u*net.step,cell.y+v*net.step);
    if(!n||n.radius||n.shelf||n.ceiling-n.floor<3.6||parent.has(n))continue;
    parent.set(n,cell);queue.push(n)
   }
  }
  if(!parent.has(entry))entry=queue.filter(c=>c.core&&!c.open).at(-1)||mouth;
 }
 const path=[];
 for(let c=entry;c;c=parent.get(c))path.unshift(pos(c));
 const room=(a,b,h)=>roomAt(net,a-x,z-b,h-origin[1],.46);
 const sample=(a,b,h=y-20)=>{
 const r=room(a,b,h)||room(a,b,-10000);
 return r?{...r,base:r.height+origin[1]-1,height:r.height+origin[1],ceiling:r.ceiling+origin[1],level:net.marine?data.atlas.layers.water:r.pool===undefined?undefined:r.pool+origin[1]}:{height:Infinity}
 };
 const c={at:origin,net,path,entry:pos(entry||net.cells.values().next().value),mesh:shell(net,terrain),sample,contains:(a,b)=>!!net.sample(a-x,z-b),
 water:(a,b)=>sample(a,b).level,
 hit(a,h,b,r,clock){
 let u=a-x,v=z-b,w=h-origin[1],node=extract(net,u,v,w,r,history),cell=net.sample(u,v);
 if(!node&&cell&&!cell.broken&&((cell.radius&&!cell.pier&&(w-r<=cell.floor+cell.spire||w+r>=cell.ceiling-cell.pendant))||fracture(cell,r*15)))cell.broken=max(.001,clock);
 if(node||cell?.broken){c.mesh=shell(net,terrain);return true}
 }};
 return c
}
function routeSurface(route){
 if(route.segments.every(g=>g.type==='ascensor')){
 let stop=route.axis[0];
 return {shaft:true,contains:(x,z)=>hypot(x-stop[0],z-stop[2])<route.w*.4,changes:new Map(),landing(end){stop=end?route.axis.at(-1):route.axis[0];return stop},
 sample(x,z){return {height:hypot(x-stop[0],z-stop[2])<route.w*.4?stop[1]:Infinity,ceiling:Infinity}},
 step(){},hit(){return false}}
 }
 const channel=route.parts.find(p=>p.role==='canal');
 const changes=new Map();
 let scene,phy,station;
 function stream(s){
 if(scene&&abs(s-station)<52)return;
 station=s;scene=Trial.scene(route,null,s);
 for(const o of scene.blocks){
 const old=changes.get(o.id);
 if(old)Object.assign(o,old);
 changes.set(o.id,o)
 }
 phy=Trial.physical(scene)
 }
 function project(x,z,alt){
 let best=Infinity,P;
 for(let g of route.segments){
 if(g.type==='ascensor')continue;
 const [a,h,b]=g.a,dx=g.b[0]-a,dz=g.b[2]-b;
 const t=max(0,min(1,((x-a)*dx+(z-b)*dz)/max(.0001,dx*dx+dz*dz)));
 const u=x-a-dx*t,v=z-b-dz*t,d=u*u+v*v;
 const y=h+t*(g.b[1]-h),score=d+(alt==null?0:(alt-y)**2);
 if(score<best){best=score;P={d:Math.sqrt(d),z:g.nx*u+g.nz*v,y,s:g.s+t*g.l}}
 }
 return P||{d:Infinity,z:0,s:0,y:route.axis[0][1]}
 }
 function landing(reverse){
 const spans=route.segments.filter(t=>t.type!=='ascensor');
 if(reverse)spans.reverse();
 for(const g of spans){
 const s=reverse?g.end-min(5,g.l*.5):g.s+min(5,g.l*.5);
 stream(s);
 for(const z of [route.walkway,0,-route.walkway,2,-2]){
 const point=route.at(s,z),p=project(point[0],point[2]);
 if(scene.valid(p.s,p.z,.85)&&p.d<route.w/2-.6)return point
 }
 }
 return route.at(route.L*.5,0)
 }
 return {project,changes,landing,contains:(x,z)=>project(x,z).d<route.w*.5,
 get physics(){return phy},step(q,dt,input){
 const p=project(q.x,q.z,q.y);stream(p.s);
 if(input.strength){
 const g=route.segments.find(t=>p.s<=t.end)||route.segments.at(-1);
 Trial.contact(scene,{x:p.s,z:p.z},phy,input.direction-atan2(g.nz,g.nx));
 }
 phy.step(dt)
 },hit(x,y,z,r,clock,probe=false){
 const p=project(x,z,y);if(p.d>route.w*.5+r)return false;stream(p.s);
 const o=scene.blocks.find(o=>!o.dead&&o.role!=='piso'&&y-p.y+r>=o.y&&y-p.y-r<o.y+o.h&&Trial.hit(o,p.s,p.z,r));
 if(!o)return false;
 if(probe)return true;
 scene.onBreak=()=>drop({x,y:-z,z:y},'coin',1);
 return phy.strike(o,r,p.s,y-p.y,p.z)
 },sample(x,z,alt){
 const p=project(x,z,alt),wet=channel&&abs(channel.z-p.z)<channel.d*.5;
 const y=p.y-(wet?.48:0);
 const clear=!scene||scene.valid(max(.85,min(route.L-.85,p.s)),p.z,.82);
 return {height:p.d<route.w/2-.6&&clear?y:Infinity,base:y-1,ceiling:route.kind==='Puente'?Infinity:y+route.h,level:wet&&p.d<route.w/2?p.y+.08:undefined,edge:true}
 },water(x,z){return this.sample(x,z).level}}
}
export function session(data){
 const loaded=new Map(),history=harvestLog('ore'),caverns=new Map(),lines=new Map();
 let q,state,v,clock=0,gate=null;
 const byId=new Map(data.routes?.map(r=>[r.id,r]));
 function line(id){
  if(!lines.has(id)){
   const m=Network.generate(byId.get(id));lines.set(id,[m,routeSurface(m)]);
   // Keep the source placement and index its complete parts only on demand.
   m.chunks=new Map();
   for(const part of m.parts){
    const k=Math.floor(part.s/64);
    if(!m.chunks.has(k))m.chunks.set(k,[]);
    m.chunks.get(k).push(part)
   }
  }
  return lines.get(id)
 }
 function nearbyLines(){
  if(!data.transit||v.room||v.cave)return [];
  const ids=new Set();
  if(v.route)ids.add(v.route.id);
  for(const t of v.links){
   if(!byId.has(t.id)||ids.has(t.id)||isRail(byId.get(t.id)))continue;
   const d=t.vertical?0:min(1,max(0,((q.x-t.x)*t.dx+(q.z-t.z)*t.dz)/t.len**2));
   if(abs(q.y-t.y-d*t.dy)<(t.kind==='Puente'?70:14)&&hypot(q.x-t.x-d*t.dx,q.z-t.z-d*t.dz)<116)ids.add(t.id);
  }
  return [...ids].map(line)
 }
 // Prepare in distance order, one outstanding plan. Never overwrite an
 // already interactive house with a stale result from an earlier visit.
 let worker,busy=false,pending=[];
 function streamPlans(){
   if(!worker||busy)return;
   while(pending.length){
     const p=pending.shift();
     if(loaded.has(p.id))continue;
     try{worker.postMessage(p);busy=true;break}
     catch{worker.terminate();worker=null;break}
   }
 }
 if(typeof Worker!=='undefined'){
   try{
     worker=new Worker(new URL('./building-worker.js',import.meta.url),{type:'module'});
     worker.onmessage=({data:result})=>{
       busy=false;
       const p=v?.near.find(t=>t.id===result.id);
       if(p&&!loaded.has(p.id)){
         load(p,result.model);
         v.revision++;
       }
       streamPlans();
     };
     worker.onerror=()=>{worker?.terminate();worker=null;busy=false;pending=[]};
   }catch{worker=null}
 }
 function load(p,plan){
 if(!loaded.has(p.id)){
 const m=plan||building(p),a={p,m,seen:new Set(),tris:triangles(m.footprint)};
 for(let f of m.floors)f.scene=Trial.scene(m,f);
 fitStairs(m);
 loaded.set(p.id,a)
 }
 return loaded.get(p.id)
 }
 function updateNear(){
 const level=v.column?v.datum:!data.dorsal&&data.chart.outdoor&&!v.room&&!v.route?data.chart.layer:q.y;
 if(v.ride?.vehicle&&v.between){
   // Between strata keep the real neighbourhoods and rail bed. A full
   // horizontal survey at the carriage altitude would bury the track.
   v.near=[...data.nearby(q.x,q.z,630)].filter(p=>abs(p.floor-q.y)<190);
   v.roofs??=new Map();v.lines=[];v.links=[];v.nodes=[];v.plazas=[];pending=[];return;
 }
 v.near=[...data.nearby(q.x,q.z,data.dorsal?620:1120)].filter(p=>v.column?p.floor<=q.y+55&&p.floor>=level-230:abs(p.floor-level)<(data.dorsal?(q.mount?.riding?760:340):data.chart.outdoor?7:58));
 v.plazas=data.plazas?[...data.plazas(q.x,q.z,320)].filter(p=>abs(p.floor-level)<70):[];
 v.links=[...data.links(q.x,q.z,395)].filter(t=>{
  const d=t.vertical?0:min(1,max(0,((q.x-t.x)*t.dx+(q.z-t.z)*t.dz)/(t.len*t.len)));
  return (abs(t.y-level+d*t.dy)<(t.guide?38:115)||t.vertical&&(q.y-t.y)*(q.y-t.y-t.dy)<=0)
     &&(!(t.walk||t.guide)||hypot(t.x-q.x+d*t.dx,t.z-q.z+d*t.dz)<112);
 });
 v.lines=nearbyLines();
 v.nodes=data.transit?.near(q.x,q.y,q.z,95)||[];
 v.roofs??=new Map();
 
 if(!v.room&&(!v.ride||!v.cut)){
   const reach=data.dorsal?120:68;
   const distance=p=>hypot(p.center[0]-q.x,p.center[1]-q.z);
   pending=[];
   for(const p of v.near){
     if(loaded.has(p.id)||abs(p.floor-q.y)>=55)continue;
     const d=distance(p);
     if(d<(worker?Math.max(23,hypot(p.w||0,p.d||0)*.5+10):reach))load(p);
     else if(worker&&d<reach+85)pending.push(p);
   }
   pending.sort((a,b)=>distance(a)-distance(b));streamPlans();
 }
 }
 function focus(walking=false){
 // Foot height follows the relief. Only a level transition selects a new
 // survey stratum, never refreshes of the neighbourhood during a fall.
 if(walking&&!data.dorsal&&!v.room&&!v.route&&!v.cave&&!v.ride&&data.chart.outdoor){
   updateNear();return;
 }
 const key=v.route?.id||v.cave?.net.site.id||v.place;
 data.focus(q.x,q.y,q.z,key,v.route?.kind==='Puente'?null:v.surface);
 updateNear()
 }
 function resetUse(){
  for(const {kit} of v.kits||[])kit.clearHands();
  v.kits=[];v.actions=[];v.carry=null;
  if(state.body){state.body.houseHand=state.body.houseLeft=null;state.body.housePalm=state.body.houseLeftPalm=null}
 }
 function teleport(x,y,z){
 resetUse();
 v.revision++;
 Object.assign(q,{x,y,z,inside:false,placed:true,flank:0,wall:null,dive:0,lake:undefined,sink:0,submerged:false,onTown:false});
 state.body=locomotion();focus();
 }
 function enter(rec,level=0,nearBoard=false){
 if(rec?.fall)return false;
 const m=rec.m,f=m.floors[level];if(!f)return false;
 let p;
 if(nearBoard){
  const b=f.scene.things.find(o=>!o.dead&&/Encimera|Mesa de amasado/.test(o.name));
  if(b)for(let i=0;i<48&&!p;i++){
   const a=i*Math.PI/24;
   for(let j=1.8;j<5.7;j+=.32){
    const x=b.x+j*sin(a),z=b.z+j*cos(a);
    if(f.scene.valid(x,z,1.06)&&Trial.inside(x,z,f.rooms.find(r=>r.id===b.room).polygon)){
     p=[x,z];state.heading=state.bearing=atan2(b.x-x,z-b.z);state.tilt=44;state.range=9;break
    }
   }
  }
 }
 p??=f.scene.spawn(f.rooms[0]);if(!p)return false;
 v.ride=null;v.room=rec;v.level=level;v.cut=true;
 f.phy??=Trial.physical(f.scene);
 teleport(m.originXYZ[0]+p[0],m.originXYZ[1]+f.base,m.originXYZ[2]+p[1]);return true
 }
 function leave(){
 if(!v.room)return;
 v.ride=null;
 const {m}=v.room,door=m.floors[0].openings.find(t=>t.kind==='entrada');
 v.room=null;v.cut=false;
 if(door){
 let [a,b]=door.axis,[x,z]=door.center;
 for(let k of [1,-1])if(!Trial.inside(x+k*b*2,z-k*a*2,m.footprint)){
 teleport(m.originXYZ[0]+x+k*b*2,m.originXYZ[1],m.originXYZ[2]+z-k*a*2);return}
 }
 teleport(m.originXYZ[0]-2,m.originXYZ[1],m.originXYZ[2])
 }
 function cavern(i){
  const id='cueva-'+i,t=data.city.towns[i],kind=t.environment==='mar'?'marina':i%2?'gruta':'karst';
  if(!caverns.has(id))caverns.set(id,caveAt(t.ref.p||t.at,id,kind,history,data));
  return caverns.get(id)
 }
 function goto(id){
 if(!boarded(q))return;
 v.between=false;v.hold=v.falling=v.ride=v.arrival=null;v.terrainReady=false;v.prev=null;delete q.vehicle;
 if(id==='lomo'||id==='sitio-0'){
 delete q.v7;Object.assign(q,gate);if(v.natural)q.reentry=true;state.body=locomotion();
 if(id==='sitio-0'){
 const [x,y,z]=data.atlas.sites[0].at;
 Object.assign(q,{x,y,z,inside:false,dive:0,lake:undefined,submerged:false})
 }
 return}
 v.room=v.route=v.surface=v.cave=null;v.cut=false;v.place=id;v.level=0;
 if(id==='plaza'||id==='acceso-42'){
   teleport(square.x,square.y,square.z+square.lift-7);
   state.travel=q.travel=state.heading=0;state.tilt=20;state.range=17;
   return;
 }
 const plot=data.plots.find(p=>p.id===id),route=data.routes.find(r=>r.id===id);
 if(plot){let b=load(plot);if(!enter(b))teleport(...b.m.originXYZ)}
 else if(id.startsWith('cocina-')){
  const b=load(data.plots.find(p=>p.id===id.slice(7)));
  if(!enter(b,0,true))teleport(...b.m.originXYZ);
 }
 else if(id.startsWith('acceso-')){
   const stop=data.rail.stops.get(Number(id.slice(7)));
   if(!stop)return goto('plaza');
   const [x,y,z]=stop.p,[dx,dz]=stop.axis;
   teleport(x-dz*5,y,z+dx*5);
 }
 else if(id.startsWith('org-')){
  const [,j,i]=id.split('-');
  const [x,y,z]=data.atlas.org[j].rooms[i].p;
  teleport(x,y,z)
 }
 else if(route?.kind==='Metro'){
   const e=data.rail.edges.find(e=>e.id===id);
   if(!e)return goto('plaza');
   goto(e.a.id);return board(e.a.exits.find(t=>t.edge===e));
 }
 else if(route?.kind==='Estación')return goto('acceso-'+(Number(id.slice(4))-1));
 else if(route){
 [v.route,v.surface]=line(id);
 const r=v.route;v.cut=r.kind!=='Puente';
 teleport(...(r.kind==='Estación'?r.ref.platform:v.surface.landing(false)))
 }else if(id.startsWith('cueva-')){
 const cave=cavern(+id.slice(6));
 v.cave=v.surface=cave;teleport(...cave.entry)
 }else if(id==='corazon')teleport(...data.extra.arena.at);
 else if(id.startsWith('sitio-'))teleport(...data.atlas.sites[+id.slice(6)].at);
 else{
 const d=+id.slice(7),town=data.extra.towns[d-data.city.districts.length];
 const p=town?.plots[0]||data.plots.find(p=>p.district===d)||data.plots[0];
 const b=load(p);v.room=b;leave()
 }
 focus()
 if(!v.room&&!v.route&&!data.dorsal){
 const ground=data.chart.sample(q.x,q.z);
 if(!v.cave&&Number.isFinite(ground.height)&&abs(q.y-ground.height)<135){q.y=ground.height;focus(true)}
 if(ground.level>q.y+chest)q.dive=ground.level-q.y-chest;
 }
 }
 function sample(x,z,y=q.y){
 if(v.ride)return {height:q.y,ceiling:Infinity};
 const pad=!v.room&&!v.route&&!v.cave&&data.rail?.nearby(x,y,z);
 if(pad)return platformFloor(pad);
 if(!v.room&&!v.route&&atSquare(x,q.y,z)&&v.obstacle?.(x-square.x,z-square.z,y-q.y))return {height:Infinity};
 if(v.route&&v.surface.contains(x,z)){
  const g=v.surface.sample(x,z,y);
  if(v.route.kind!=='Puente'||Number.isFinite(g.height)&&abs(g.height-y)<5)return g
 }
 if(v.room){
 const {m}=v.room,f=m.floors[v.level],a=x-m.originXYZ[0],b=z-m.originXYZ[2];
 if(Trial.inside(a,b,m.footprint)){
 const floor=m.originXYZ[1]+f.base;
 return {height:f.scene.valid(a,b,.96,max(0,y-floor))?floor:Infinity,ceiling:floor+m.clear}
 }
 if(v.level)return {height:Infinity}
 }
 for(let p of v.cave&&v.surface.contains(x,z)?[]:v.near){
 const rec=loaded.get(p.id);
 if(!rec||rec.fall||abs(y-p.floor)>8)continue;
 if(!Trial.inside(x-rec.m.originXYZ[0],z-rec.m.originXYZ[2],rec.m.footprint)){
  const f=rec.m.floors[0],a=x-rec.m.originXYZ[0],b=z-rec.m.originXYZ[2];
  for(const d of f.scene.doors)if(d.kind==='entrada'&&!d.bar.dead&&Trial.hit(d.bar,a,b,.96))return {height:Infinity};
  continue;
 }
 const m=rec.m,f=m.floors[0];
 return {height:f.scene.valid(x-m.originXYZ[0],z-m.originXYZ[2])?p.floor:Infinity,ceiling:p.floor+m.clear}
 }
 for(const [r,s] of v.lines||[])if(r.kind==='Puente'&&s.contains(x,z)){
  const g=s.sample(x,z,y);
  if(Number.isFinite(g.height)&&abs(g.height-y)<2.4)return g
 }
 if(!data.dorsal&&data.chart.land&&!data.chart.land(x,z))return {height:Infinity,ceiling:Infinity};
 let g=data.dorsal?data.chart.groundAt(x,z):data.chart.sample(x,z);
 if(g.level>g.height+chest)g={...g,height:max(g.height,g.level-chest-(q.dive||0)),water:true};
 return g
 }
 function hit(x,y,z,r,probe=false){
 if(v.cave&&v.surface.contains(x,z))return !probe&&v.surface.hit(x,y,z,r,clock);
 if(!v.room)for(const [route,s] of v.lines||[]){
  if(!s.project||!s.contains(x,z))continue;
  const p=s.project(x,z,y);
  if(abs(p.y-y)>r+route.h)continue;
  if(s.hit(x,y,z,r,clock,probe)){if(!probe)v.revision++;return true}
 }
 for(let p of v.near){
 const rec=loaded.get(p.id)||(!probe&&abs(p.floor-y)<55&&hypot(x-p.center[0],z-p.center[1])<r+max(15,p.w||0,p.d||0)?load(p):null);
 if(!rec||rec.fall)continue;
 const m=rec.m,[u,h,w]=m.originXYZ;
 for(let f of m.floors){
 const l=y-h-f.base;
 if(l< -r||l>m.clear+r)continue;
 const localX=x-u,localZ=z-w;
 let b,closest=Infinity;
 for(const o of f.scene.blocks){
   if(o.dead||o.stored||o.held||o.retracted||l+r<=o.y||l-r>=o.y+o.h||!Trial.hit(o,localX,localZ,r))continue;
   if(probe)return true;
   const d=hypot(localX-o.x,localZ-o.z,l-o.y-o.h/2);
   if(d<closest){closest=d;b=o}
 }
 if(!b)continue;
 if(probe)return true;
 v.revision++;
 const phy=f.phy??=Trial.physical(f.scene);
 f.scene.onBreak=o=>{
   // Wall subdivisions share one reward, never farm fragments of a cut.
   const id=o.isWall?String(o.id).split('-')[0]:o;
   const paid=f.scene.paid??=new Set();
   if(paid.has(id))return;
   paid.add(id);drop({x,y:-z,z:y},'coin',1);
 };
 if(phy.strike(b,max(.62,r),x-u,l,z-w)){
 rec.changed=true;rec.damage=(rec.damage||0)+1;
 if(phy.collapse&&f.k===0)fall(rec)
 }
 return true
 }}
 return false
 }
 function fall(rec=v.room){
 v.revision++;
 if(!rec||rec.fall)return;
 // The debug action breaks the actual load-bearing objects as well.
 const ground=rec.m.floors[0],phy=ground.phy??=Trial.physical(ground.scene);
 if(!phy.collapse)for(const b of ground.scene.supports){
  if(!b.dead)phy.strike(b,min(8,b.w*.5+1),b.x,1.6,b.z);
  if(phy.collapse)break
 }
 rec.fall=Trial.collapse(rec.m);rec.fall.remove(0,1e6);
 if(rec===v.room){
 v.ride=null;resetUse();v.room=null;v.cut=false;
 state.body.lift+=max(0,q.y-rec.p.floor);state.body.vy=min(0,state.body.vy||0);
 q.y=rec.p.floor;v.falling=rec;v.hold={...state.follow,time:0}
 }
 }
 function interactions(dt){
  v.actions=[];v.carry=null;
  for(const {kit,rec,level} of v.kits||[]){
   if(rec.fall||(v.room?rec!==v.room||level!==v.level:level!=null))continue;
   const m=rec.m,f=m.floors[level??0];
   const p={x:q.x-m.originXYZ[0],z:q.z-m.originXYZ[2],heading:state.bearing??state.heading,body:state.body,available:freeArms(state)};
   if(kit.tick(dt,p))kit.redraw=true;
   for(let r;r=kit.takeRelease();)f.phy?.push(r.b,r.dx,r.dz,r.power);
   if(kit.grip)v.carry={kit,o:kit.grip,p,f};
   for(const o of kit.nearby(p)){
    if(level==null&&(o.type!=='door'||abs(o.y)>1||abs(q.y-rec.p.floor)>3))continue;
    v.actions.push({o,kit,p,f,rec});
    if(o.type==='slide'&&!o.state.on&&!o.manual&&o.distance<3.2&&v.input?.strength){
     const a=v.input.direction;
     if((o.x-p.x)*sin(a)-(o.z-p.z)*cos(a)>o.distance*.64)kit.use(o,p);
    }
   }
   for(const o of kit.choices)if(o.manual&&hypot(o.x-p.x,o.z-p.z)>4)o.manual=false;
  }
  const score=o=>o.distance-(o.bar?.leaf&&o.distance<3.9?5:0);
  v.actions.sort((a,b)=>score(a.o)-score(b.o));
 }
 function setRoute(id){
  v.cave=null;
  [v.route,v.surface]=id?(byId.get(id)?.kind==='Estación'?[byId.get(id),null]:line(id)):[null,null];
  v.cut=!!v.route&&!isRail(v.route)&&v.route.kind!=='Puente';
 }
 function options(){
  if(v.ride||v.room||v.cave||!data.transit)return [];
  const result=[],outbound=[];
 const pad=!v.route&&data.rail.nearby(q.x,q.y,q.z);
 if(pad&&abs(pad.u)<=19&&abs(pad.w)<=10&&abs(q.y-pad.h)<1.5)return pad.n.exits;
  const nodes=data.transit.near(q.x,q.y,q.z,14);
  // Room anchors in the atlas are often in the middle of the air column.
  // Board at the floor of that same vault, never from a stacked neighbour.
  if(v.place.startsWith('org-')){
   const n=data.transit.rooms.get(v.place);
   if(n&&!nodes.includes(n)&&hypot(n.p[0]-q.x,n.p[2]-q.z)<12){
    const vault=data.chart.vault.at(n.p[0],n.p[2],n.p[1]);
    if(vault&&abs(vault.height-q.y)<4)nodes.unshift(n)
   }
  }
  for(const n of nodes){
   for(const e of n.exits){
    if(e.edge.type==='Metro'||e.edge.id.startsWith('A-')||e.to.station!=null)continue;
    if(e.edge.type==='Andador'&&e.reverse){if(hypot(q.x-n.p[0],q.z-n.p[2])<=4)outbound.push(e);continue}
    if(['Calle','Andador','Enlace peatonal'].includes(e.edge.type)&&hypot(q.x-n.p[0],q.z-n.p[2])>3)continue;
    result.push(e)
   }
  }
  return result.concat(outbound)
 }
 function suggest(yaw=q.travel){
   const choices=options();
   if(choices[0]?.edge.type==='Metro')return railExit(data.rail.nearby(q.x,q.y,q.z).n,yaw);
   let best=Infinity,choice;
   for(const e of choices){
   const path=e.edge.path,i=e.reverse?path.length-1:0;
   const a=path[i],b=path[i+(e.reverse?-1:1)];
   if(!b)continue;
   const dx=b[0]-a[0],dz=b[2]-a[2];
   const dot=(dx*Math.sin(yaw||0)-dz*Math.cos(yaw||0))/max(.01,hypot(dx,dz));
   const cost=hypot(a[0]-q.x,a[1]-q.y,a[2]-q.z)+4*(1-dot);
   if(cost<best){best=cost;choice=e}
  }
  return choice;
 }
 function cancelTravel(){
   const t=v.ride;
   if(!t||t.level!=null||t.vehicle)return false;
   v.ride=null;v.input=null;v.prev=null;
   // Keep the tunnel/bridge underfoot. A manual stop is not arrival.
   if(!v.route&&!v.cave){v.place='calle';v.cut=false}
   v.revision++;focus();
   const g=sample(q.x,q.z,q.y);
   if(Number.isFinite(g.height)&&g.height<=q.y+.5){
    state.body.lift=max(0,q.y-g.height);q.y=g.height;
   }
   Object.assign(state.body,{speed:0,phase:null,rate:1,action:'Idle'});
   return true;
 }
 function depart(exit){
  if(!exit||!options().includes(exit))return false;
  return board(exit)
 }
 function board(exit){
  if(v.ride||v.room)return false;
  resetUse();
  if(exit.to.id?.startsWith('org-')){
   const [x,y,z]=exit.to.p,span=data.chart.vault.at(x,z,y);
   if(span&&y-span.height>3){
    const p=[x,span.height,z],path=exit.reverse?[p,...exit.edge.path]:[...exit.edge.path,p];
    exit={...exit,edge:{...exit.edge,path}}
   }
  }
  if(exit.edge.type==='Metro'){
    if(q.mount?.riding)q.mount.riding=false;
    v.ride=vehicleRide(q,exit);
    v.between=false;v.prev=null;
    state.heading=q.travel+.66;state.tilt=20;
 }else v.ride=rideAlong(q,exit);
  v.place=exit.edge.id;
  if(v.ride.vehicle){
    v.cave=v.surface=v.route=null;v.cut=false;
 }else setRoute(exit.edge.route?.id);
  if(!v.route&&!v.ride.vehicle)v.cut=!['Calle','Andador','Enlace peatonal','A pie','Paseo costal','Plaza','Acceso','Barrio'].includes(exit.edge.type);
  state.body.lift=state.body.vy=state.body.speed=0;state.body.ledge=null;
  q.lake=undefined;q.submerged=false;q.dive=0;v.revision++;focus();return true
 }
 function passage(i,reverse=false){
  const t=data.city.towns[i],c=cavern(i);
  const path=[t.at,t.ref.p||t.at,...c.path];
  const ok=board({edge:{type:'Bóveda',id:'cueva-'+i,path},reverse,
   to:reverse?{name:t.name,id:'barrio-'+t.district,p:t.at}:{name:'Cueva · '+t.name,id:'cueva-'+i,cavern:c,p:c.entry}});
  if(ok){v.ride.cavern=c;v.ride.anchor=t.ref.p||t.at}
  return ok
 }
 function approach(i){
  const stop=data.transit.stops[i],{s,top}=stop;
  let path=[s.entry],best=hypot(q.x-s.entry[0],q.y-s.entry[1],q.z-s.entry[2]);
  for(const walk of s.walks||[])for(let k=0;k<walk.length;k++){
   const [x,y,z]=walk[k],d=hypot(x-q.x,y-q.y,z-q.z);
   if(d<best){best=d;path=walk.slice(k)}
  }
  return board({edge:{id:top.id,type:'Acceso',path},to:top})
 }
 function alight(){
   const t=v.ride,n=t?.vehicle&&t.platform();
   if(!t?.vehicle)return false;
   if(abs(t.velocity)>.02){t.braking=true;return false}
   if(!n)return false;
   const [dx,dz]=n.axis;
   const u=(q.x-n.p[0])*dx+(q.z-n.p[2])*dz;
   n.offset=u;
   q.x=n.p[0]+u*dx-5*dz;q.z=n.p[2]+u*dz+5*dx;q.y=n.p[1];
   v.place=n.station===square.station?'plaza':n.id;
   v.ride=null;v.between=false;v.prev=null;v.revision++;
   state.body.speed=state.body.vy=state.body.lift=0;
   focus();return true;
 }
 function arrive(t){
  const n=t.to;
  v.ride=null;v.place=n.id||t.edge.id;
  setRoute(null);
  if(n.cavern)v.surface=v.cave=n.cavern;
  if(n.id==='sitio-0'){goto('sitio-0');return}
  if(t.edge.type==='Cloaca'&&t.edge.route.ref.mode!=='acceso')setRoute(t.edge.id);
  v.revision++;v.prev=null;focus();
  if(!v.route&&!v.cave){
   const g=data.chart.sample(q.x,q.z);
   if(Number.isFinite(g.height)&&abs(g.height-q.y)<3)q.y=g.height;
   if(g.level>q.y+chest)q.dive=g.level-q.y-chest;
  }
 }
 function climb(port){
  const m=v.room?.m,f=m?.floors[v.level];
  if(!f?.stair?.ports.includes(port)||v.ride||state.body.ragdoll||state.body.lift>.48)return false;
  const [x,y,z]=m.originXYZ;
  if(!reachable(f,port,q.x-x,q.z-z))return false;
  const path=port.path.map(([a,h,b])=>[x+a,y+h,z+b]);
  const level=v.level+port.dir;
  resetUse();
  const edge={id:'stairs',type:'Escalera',path};
  v.ride=rideAlong(q,{edge,to:{p:path.at(-1),name:m.floors[level].name}});
  Object.assign(v.ride,{level,speed:.4,stairs:true});
  state.body.lift=state.body.vy=0;
  return true;
 }
 function lift(k){
  const rec=v.room,f=rec?.m.floors[k];
  if(!f||rec.fall||v.ride||k===v.level)return false;
  const [x,y,z]=rec.m.originXYZ;
  const shaft=f.scene.things.find(b=>b.name==='Ascensor de huéspedes'&&!b.dead)||f.scene.things.find(b=>b.name==='Ascensor'&&!b.dead);
  let pos;
  if(shaft){
   for(let radius=2.3;radius<8&&!pos;radius+=.4)
   for(let a=0;a<6.28;a+=Math.PI/12){
    const X=shaft.x+radius*cos(a),Z=shaft.z+radius*sin(a);
    if(f.scene.valid(X,Z,1.03)){pos=[X,Z];break}
   }
  }
  if(!pos)return enter(rec,k);
  resetUse();
  const end=[x+pos[0],y+f.base,z+pos[1]];
  v.ride=rideAlong(q,{edge:{id:'lift',type:'Ascensor',path:[[end[0],q.y,end[2]],end]},to:{p:end,name:f.name}});
  v.ride.level=k;v.ride.speed=.55;
  state.body.lift=state.body.vy=state.body.speed=0;
  return true
 }
 function step(dt,input={}){
 if(v.ride&&input?.strength>.08)cancelTravel();
 if(v.ride){
  const t=v.ride,oldX=q.x,oldZ=q.z,complete=t.step(dt,input);
  if(t.vehicle){
    const n=t.position< t.length*.5?t.edge.a:t.edge.b;
    const along=min(t.position,t.length-t.position);
    v.place=t.edge.id;
    const sea=data.chart.islands?.sea;
    const submerged=q.y<sea&&data.wet.has(Math.floor(q.x/16)*4096+Math.floor(q.z/16));
    q.lake=submerged?sea:undefined;
    q.dive=submerged?max(0,sea-q.y-chest):0;
    q.submerged=q.dive>0;
    const same=Math.round(t.edge.a.p[1]/8)===Math.round(t.edge.b.p[1]/8);
    const between=!same&&(along>135||abs(q.y-n.p[1])>3.5);
    if(between!==v.between||!v.prev||hypot(q.x-v.prev.x,q.z-v.prev.z)>38||abs(q.y-v.prev.y)>15){
      v.prev={x:q.x,y:q.y,z:q.z};v.between=between;
      if(!between)data.focus(...n.p,n.id);
      updateNear();v.revision++;
    }
  }
  if(t.edge.type==='Calle'||t.edge.type==='A pie'||t.edge.type==='Enlace peatonal'){
    data.focus(q.x,q.y,q.z,v.place);
    const g=data.chart.sample(q.x,q.z);
    if(Number.isFinite(g.height)&&abs(g.height-q.y)<22)q.y=g.height;
  }
  const speed=hypot(q.x-oldX,q.z-oldZ)/max(.001,dt);
  const moving=!complete&&speed>.05&&!['Ascensor','Metro'].includes(t.edge.type);
  const swim=t.edge.type==='Buceo'||state.body.swimming;
  const run=speed>5;
  state.travel=state.steering=q.travel;
  Object.assign(state.body,{speed:moving?speed:0,phase:null,rate:moving?min(2,max(.3,speed/(run?5:3.4))):1,
    action:swim?'Swim':moving?run?'Run':'Walk':'Idle'});
  if(t.stairs){
   state.body.speed=complete?0:3.6;
   state.body.action=complete?'Idle':'Walk';
   if(complete)v.onLanding=true;
  }
  if(t.cavern){
   const [x,y,z]=t.anchor;
   const on=t.cavern.contains(q.x,q.z)&&hypot(x-q.x,z-q.z)>1.1;
   v.cave=on?t.cavern:null;
  }
  if(t.level!=null){
   const m=v.room.m;
   if(complete||abs(q.y-m.originXYZ[1]-m.floors[t.level].base)<m.pitch*.5){
    v.level=t.level;const f=m.floors[t.level];f.phy??=Trial.physical(f.scene)
   }
   if(complete){v.ride=null;focus()}
  }else if(complete){arrive(t);if(!q.v7&&!data.dorsal)return}
  if(!t.vehicle)v.revision++;
  input={};v.input=null
 }
 if(!v.ride)interactions(dt);
 input??={};
 if(!v.ride&&v.route&&!isRail(v.route))v.surface.step(q,dt,input);
 if(!v.room&&!v.ride)for(const [r,s] of v.lines||[])if(r!==v.route&&s.project&&(s.physics||r.kind==='Puente'&&s.contains(q.x,q.z))){
  if(s.physics?.moving.length||s.physics?.engine.bits.length)v.revision++;
  if(s.contains(q.x,q.z))s.step(q,dt,input);else s.physics?.step(dt)
 }
 clock+=dt;
 if(!v.ride&&v.route&&v.route.kind==='Puente'&&!v.surface.contains(q.x,q.z)){
  setRoute(null);v.place='calle';focus()
 }
 if(!data.dorsal&&!v.ride&&!v.room&&!v.route){
  if(v.cave){
   const i=Number(v.place.slice(6)),t=data.city.towns[i],c=v.cave;
   if(!c.contains(q.x,q.z)){
    v.surface=v.cave=null;v.place='barrio-'+t.district;v.cut=false;focus()
   }
  }else{
   // Crossing the exposed lip on foot keeps the same player and level.
   for(const [i,t] of data.city.towns.entries()){
    const [x,y,z]=t.ref.p||t.at;
    if(abs(y-q.y)>13||hypot(q.x-x,q.z-z)>6||t.environment==='mar')continue;
    const c=cavern(i),r=c.sample(q.x,q.z,q.y);
    if(r.cell?.open&&abs(q.y-r.height)<3){
     v.cave=v.surface=c;v.place='cueva-'+i;focus();break
    }
    focus(true);break
   }
  }
 }
 if(!v.room&&!v.ride&&!v.surface&&!v.route){
 for(let p of v.near)if(abs(p.floor-q.y)<2&&!data.rail?.nearby(q.x,q.y,q.z)&&Trial.inside(q.x,q.z,p.foot)){
 let rec=load(p);if(rec.fall)break;
 v.room=rec;v.cut=true;v.level=0;q.lake=undefined;q.dive=0;q.submerged=false;let f=rec.m.floors[0];f.phy??=Trial.physical(f.scene);break
 }
 }
 if(v.room&&!v.ride){
 const m=v.room.m,a=q.x-m.originXYZ[0],b=q.z-m.originXYZ[2];
 if(!Trial.inside(a,b,m.footprint)){resetUse();v.room=null;v.cut=false}
 else{
  const f=m.floors[v.level],core=f.stair;
  if(!core||hypot(a-core.x,b-core.z)>core.r+.5)v.onLanding=false;
  if(input.strength){
   const port=!v.onLanding&&core?.ports.find(t=>hypot(a-t.x,b-t.z)<.59);
   if(!port||!climb(port))Trial.contact(f.scene,{x:a,z:b},f.phy,input.direction);
  }
 }
 }
 for(let rec of loaded.values()){
 if(rec.fall)for(const f of rec.m.floors)if(f.phy?.engine.bits.length){f.phy.step(dt);v.revision++}
 if(rec.fall){if(!rec.settled){rec.fall.step(dt);v.revision++;rec.settled=rec.fall.floors.every(f=>f.state==='escombro')}continue}
 for(let f of rec.m.floors)if(f.phy&&(f.phy.moving.length||f.phy.engine.bits.length)){v.revision++;f.phy.step(dt)}
 }
 if(v.hold&&(v.hold.time+=dt)>1.6){v.hold=null;v.falling=null}
 if(!v.room&&!data.dorsal&&!v.ride){
 const g=data.chart.sample(q.x,q.z);
 if(v.cave)v.cut=tight(v.cave.net,g.cell);
 q.lake=g.level;
 if(g.level>g.height+chest){
 let b={swimming:true,speed:state.body.speed,depth:q.dive||0,sink:q.sink||0,holdDepth:true};
 buoyancy(b,Number(!!input.dive)-Number(!!input.rise),g.level-g.height,dt,input.run);q.dive=max(0,b.depth);q.sink=b.sink;
 }else q.dive=0;
 }
 if(!v.ride?.vehicle&&(!v.prev||hypot(v.prev.x-q.x,v.prev.z-q.z)>12||abs(v.prev.y-q.y)>6)){v.prev={x:q.x,y:q.y,z:q.z};focus(true)}
 v.eye=[-sin(state.heading),cos(state.heading)]
 }
 function start(player,id){
 state=player;q=state.deck;if(!boarded(q))return;
 gate={x:q.x,y:q.y,z:q.z,inside:q.inside,dive:q.dive,lake:q.lake};
 v={atlas:data,alight,revision:0,options,suggest,cancelTravel,depart,lift,climb,passage,approach,actions:[],operate(i=0,launch=false){
  if(v.carry)return v.carry.kit.drop(v.carry.p,launch);
  const a=v.actions[i];if(!a)return false;
  if(a.o.type==='slide')a.o.manual=true;
  return a.kit.use(a.o,a.p)
 },get mode(){return this.room?'planta':this.cave?'cueva':this.route?'red':'ciudad'},chart:data.chart,loaded,enter,hit,fall,leave,goto,sample,step,eye:[0,1],
 stationEnd(){if(v.route&&v.surface)teleport(...v.surface.landing(true))},
 station(end){
 if(!v.route||v.ride||isRail(v.route))return;
 const e=data.transit.edges.find(t=>t.id===v.route.id);
 if(!e)return;
 const reverse=!end,path=reverse?[...e.path].reverse():e.path;
 let i=0,best=Infinity;
 for(let j=0;j<path.length-1;j++){
  const a=path[j],b=path[j+1],x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
  const t=max(0,min(1,((q.x-a[0])*x+(q.y-a[1])*y+(q.z-a[2])*z)/(x*x+y*y+z*z||1)));
  const d=hypot(q.x-a[0]-t*x,q.y-a[1]-t*y,q.z-a[2]-t*z);
  if(d<best){i=j;best=d}
 }
 return board({edge:{...e,path:path.slice(i+1)},to:reverse?e.a:e.b})
 }};
 if(data.dorsal){
  v.dorsal=true;v.place='surface';v.level=0;
  v.land=(x,y,z)=>{v.room=v.hold=v.falling=null;v.level=0;v.cut=false;v.prev=null;v.place='surface';teleport(x,y,z)};
  focus();return v
 }
 // A natural descent has no destination id. A dry gallery receives
 // the remaining vertical momentum through the normal gravity solver.
 if(id==='column'||id==='dive'){
   v.place='calle';
   // Keep the original swimmer and moving hull until reaching a real
   // V7 surface. Draw the atlas at its own altitude during the descent.
   v.column=true;
   v.descend=allow=>{
    if(allow&&land())return true;
    const last=v.prev;
    if(!last||hypot(last.x-q.x,last.z-q.z)>16||abs(last.y-q.y)>25){
     const lots=data.nearby(q.x,q.z,620);
     let score=Infinity,level=q.y;
     for(const p of lots){
      const dy=q.y-p.floor;
      if(dy< -48)continue;
      const d=hypot(p.center[0]-q.x,p.center[1]-q.z,dy);
      if(d<score){score=d;level=p.floor}
     }
     v.datum=level;v.prev={x:q.x,y:q.y,z:q.z};
     updateNear();
    }
    data.focus(q.x,v.datum,q.z,'column-'+Math.round(v.datum/32));
    return false;
   };
   if(id==='column'){v.descend(false);return v}
   return land();
 }
 function land(){
   data.focus(q.x,q.y,q.z,v.place);
   const g=data.chart.sample(q.x,q.z),gap=q.y-g.height;
   if(!Number.isFinite(gap)||gap<0||gap>36&&!(g.level>=q.y)||g.ceiling<q.y+2.35)return false;
   const water=Math.max(g.height,(g.level??-Infinity)-chest);
   state.body.lift=max(0,q.y-water);
   state.body.vy=-min(6,max(0,q.sink||0));
   q.y-=state.body.lift;
   q.lake=g.level;q.dive=max(0,water-q.y);q.inside=false;q.sink=0;
   q.submerged=state.body.swimming=q.dive>0;
   v.natural=true;v.column=false;v.prev=null;delete q.subcity;
   Object.defineProperty(q,'v7',{value:v,configurable:true});focus();return true;
 }
 Object.defineProperty(q,'v7',{value:v,configurable:true});goto(id);if(q.v7)step(0);
 }
 return {start,data,loaded}
}
