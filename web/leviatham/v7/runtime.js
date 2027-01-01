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
export const boarded=q=>!!q?.placed&&!q.wall&&!q.flank&&!q.escort;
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
 const room=(a,b,h)=>roomAt(net,a-x,z-b,h-origin[1],.46);
 const sample=(a,b,h=y-20)=>{
 const r=room(a,b,h)||room(a,b,-10000);
 return r?{...r,base:r.height+origin[1]-1,height:r.height+origin[1],ceiling:r.ceiling+origin[1],level:net.marine?data.atlas.layers.water:r.pool===undefined?undefined:r.pool+origin[1]}:{height:Infinity}
 };
 const c={at:origin,net,entry:pos(entry||net.cells.values().next().value),mesh:shell(net,terrain),sample,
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
 return {shaft:true,changes:new Map(),landing(end){stop=end?route.axis.at(-1):route.axis[0];return stop},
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
 function project(x,z){
 let best=Infinity,P;
 for(let g of route.segments){
 if(g.type==='ascensor')continue;
 const [a,h,b]=g.a,dx=g.b[0]-a,dz=g.b[2]-b;
 const t=max(0,min(1,((x-a)*dx+(z-b)*dz)/max(.0001,dx*dx+dz*dz)));
 const u=x-a-dx*t,v=z-b-dz*t,d=u*u+v*v;
 if(d<best){best=d;P={d:Math.sqrt(d),z:g.nx*u+g.nz*v,y:h+t*(g.b[1]-h),s:g.s+t*g.l}}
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
 return {project,changes,landing,step(q,dt,input){
 const p=project(q.x,q.z);stream(p.s);
 if(input.strength){
 const g=route.segments.find(t=>p.s<=t.end)||route.segments.at(-1);
 Trial.contact(scene,{x:p.s,z:p.z},phy,input.direction-atan2(g.nz,g.nx));
 }
 phy.step(dt)
 },hit(x,y,z,r){
 const p=project(x,z);stream(p.s);
 const o=scene.blocks.find(o=>!o.dead&&o.role!=='piso'&&y-p.y+r>=o.y&&y-p.y-r<o.y+o.h&&Trial.hit(o,p.s,p.z,r));
 if(!o)return false;
 return o.mobile?phy.push(o,o.x-p.s,o.z-p.z):phy.strike(o,r,p.s,y-p.y,p.z)
 },sample(x,z){
 const p=project(x,z),wet=channel&&abs(channel.z-p.z)<channel.d*.5;
 const y=p.y-(wet?.48:0);
 const clear=!scene||scene.valid(p.s,p.z,.82);
 return {height:p.d<route.w/2-.6&&clear?y:Infinity,base:y-1,ceiling:route.kind==='Puente'?Infinity:y+route.h,level:wet&&p.d<route.w/2?p.y+.08:undefined,edge:true}
 },water(x,z){return this.sample(x,z).level}}
}
export function session(data){
 const loaded=new Map(),history=harvestLog('ore'),caverns=new Map(),lines=new Map();
 let q,state,v,clock=0,gate=null;
 function load(p){
 if(!loaded.has(p.id)){
 const m=building(p),a={p,m,seen:new Set(),tris:triangles(m.footprint)};
 for(let f of m.floors)f.scene=Trial.scene(m,f);
 loaded.set(p.id,a)
 }
 return loaded.get(p.id)
 }
 function updateNear(){
 v.near=[...data.nearby(q.x,q.z,620)].filter(p=>abs(p.floor-q.y)<(data.dorsal?340:155));
 v.links=[...data.links(q.x,q.z,395)].filter(t=>abs(t.y-q.y)<115);
 v.roofs??=new Map();
 
 if(!v.room&&!v.surface)for(let p of v.near)if(abs(p.floor-q.y)<55&&hypot(p.center[0]-q.x,p.center[1]-q.z)<(data.dorsal?120:68))load(p)
 }
 function focus(){
 const key=v.route?.id||v.cave?.net.site.id||v.place;
 data.focus(q.x,q.y,q.z,key,v.surface);
 updateNear()
 }
 function resetUse(){
  for(const {kit} of v.kits||[])kit.releaseGrip();
  v.kits=[];v.actions=[];v.carry=null;
  if(state.body){state.body.houseHand=null;state.body.housePalm=null}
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
 v.room=rec;v.level=level;v.cut=true;
 f.phy??=Trial.physical(f.scene);
 teleport(m.originXYZ[0]+p[0],m.originXYZ[1]+f.base,m.originXYZ[2]+p[1]);return true
 }
 function leave(){
 if(!v.room)return;
 const {m}=v.room,door=m.floors[0].openings.find(t=>t.kind==='entrada');
 v.room=null;v.cut=false;
 if(door){
 let [a,b]=door.axis,[x,z]=door.center;
 for(let k of [1,-1])if(!Trial.inside(x+k*b*2,z-k*a*2,m.footprint)){
 teleport(m.originXYZ[0]+x+k*b*2,m.originXYZ[1],m.originXYZ[2]+z-k*a*2);return}
 }
 teleport(m.originXYZ[0]-2,m.originXYZ[1],m.originXYZ[2])
 }
 function goto(id){
 if(!boarded(q))return;
 v.hold=v.falling=null;v.prev=null;
 if(id==='lomo'||id==='sitio-0'){
 delete q.v7;Object.assign(q,gate);state.body=locomotion();
 if(id==='sitio-0'){
 const [x,y,z]=data.atlas.sites[0].at;
 Object.assign(q,{x,y,z,inside:false,dive:0,lake:undefined,submerged:false})
 }
 return}
 v.room=v.route=v.surface=v.cave=null;v.cut=false;v.place=id;v.level=0;
 const plot=data.plots.find(p=>p.id===id),route=data.routes.find(r=>r.id===id);
 if(plot){let b=load(plot);if(!enter(b))teleport(...b.m.originXYZ)}
 else if(id.startsWith('cocina-')){
  const b=load(data.plots.find(p=>p.id===id.slice(7)));
  if(!enter(b,0,true))teleport(...b.m.originXYZ);
 }
 else if(id.startsWith('org-')){
  const [,j,i]=id.split('-');
  const [x,y,z]=data.atlas.org[j].rooms[i].p;
  teleport(x,y,z)
 }
 else if(route){
 if(!lines.has(id)){const routeMap=Network.generate(route);lines.set(id,[routeMap,routeSurface(routeMap)])}
 [v.route,v.surface]=lines.get(id);
 const r=v.route;v.cut=r.kind!=='Puente';
 teleport(...v.surface.landing(false))
 }else if(id.startsWith('cueva-')){
 const i=+id.slice(6),t=data.city.towns[i],kind=t.environment==='mar'?'marina':i%2?'gruta':'karst';
 let cave=caverns.get(id);
 if(!cave){cave=caveAt(t.ref.p||t.at,id,kind,history,data);caverns.set(id,cave)}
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
 if(!v.cave&&Number.isFinite(ground.height)&&abs(q.y-ground.height)<135){q.y=ground.height;focus()}
 if(ground.level>q.y+chest)q.dive=ground.level-q.y-chest;
 }
 }
 function sample(x,z,y=q.y){
 if(v.route)return v.surface.sample(x,z);
 if(v.room){
 const {m}=v.room,f=m.floors[v.level],a=x-m.originXYZ[0],b=z-m.originXYZ[2];
 if(Trial.inside(a,b,m.footprint)){
 const floor=m.originXYZ[1]+f.base;
 return {height:f.scene.valid(a,b,.96,max(0,y-floor))?floor:Infinity,ceiling:floor+m.clear}
 }
 if(v.level)return {height:Infinity}
 }
 for(let p of v.cave?[]:v.near){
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
 let g=v.surface?.sample(x,z,y)||(data.dorsal?data.chart.groundAt(x,z):data.chart.sample(x,z));
 if(g.level>g.height+chest)g={...g,height:max(g.height,g.level-chest-(q.dive||0)),water:true};
 return g
 }
 function hit(x,y,z,r,probe=false){
 if(v.surface)return !probe&&v.surface.hit(x,y,z,r,clock);
 for(let p of v.near){
 const rec=loaded.get(p.id);if(!rec||rec.fall)continue;
 const m=rec.m,[u,h,w]=m.originXYZ;
 for(let f of m.floors){
 const l=y-h-f.base;
 if(l< -r||l>m.clear+r)continue;
 let b=f.scene.blocks.find(b=>!b.dead&&l+r>b.y&&l-r<b.y+b.h&&Trial.hit(b,x-u,z-w,r));
 if(!b)continue;
 if(probe)return true;
 v.revision++;
 const phy=f.phy??=Trial.physical(f.scene);
 if(b.mobile)phy.push(b,b.x-x+u,b.z-z+w,2);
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
 rec.fall=Trial.collapse(rec.m);rec.fall.remove(0,1e6);
 if(rec===v.room){
 resetUse();v.room=null;v.cut=false;
 state.body.lift+=max(0,q.y-rec.p.floor);state.body.vy=min(0,state.body.vy||0);
 q.y=rec.p.floor;v.falling=rec;v.hold={...state.follow,time:0}
 }
 }
 function interactions(dt){
  v.actions=[];v.carry=null;
  for(const {kit,rec,level} of v.kits||[]){
   if(rec.fall||(v.room?rec!==v.room||level!==v.level:level!=null))continue;
   const m=rec.m,f=m.floors[level??0];
   const p={x:q.x-m.originXYZ[0],z:q.z-m.originXYZ[2],heading:state.bearing??state.heading,body:state.body};
   if(kit.tick(dt,p))kit.redraw=true;
   const r=kit.takeRelease();
   if(r)f.phy?.push(r.b,r.dx,r.dz,r.power);
   if(kit.grip)v.carry={kit,o:kit.grip,p,f};
   for(const o of kit.nearby(p)){
    if(level==null&&(o.type!=='door'||abs(o.y)>1||abs(q.y-rec.p.floor)>3))continue;
    v.actions.push({o,kit,p,f});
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
 function step(dt,input={}){
 interactions(dt);
 input??={};
 if(v.route)v.surface.step(q,dt,input);
 clock+=dt;
 if(!v.room&&!v.surface){
 for(let p of v.near)if(abs(p.floor-q.y)<2&&Trial.inside(q.x,q.z,p.foot)){
 let rec=load(p);if(rec.fall)break;
 v.room=rec;v.cut=true;v.level=0;q.lake=undefined;q.dive=0;q.submerged=false;let f=rec.m.floors[0];f.phy??=Trial.physical(f.scene);break
 }
 }
 if(v.room){
 const m=v.room.m,a=q.x-m.originXYZ[0],b=q.z-m.originXYZ[2];
 if(!Trial.inside(a,b,m.footprint)){resetUse();v.room=null;v.cut=false}
 else if(input.strength)Trial.contact(m.floors[v.level].scene,{x:a,z:b},m.floors[v.level].phy,input.direction)
 }
 for(let rec of loaded.values()){
 if(rec.fall){if(!rec.settled){rec.fall.step(dt);v.revision++;rec.settled=rec.fall.floors.every(f=>f.state==='escombro')}continue}
 for(let f of rec.m.floors)if(f.phy&&(f.phy.moving.length||f.phy.engine.bits.length)){v.revision++;f.phy.step(dt)}
 }
 if(v.hold&&(v.hold.time+=dt)>1.6){v.hold=null;v.falling=null}
 if(!v.room&&!data.dorsal){
 const g=v.surface?.sample(q.x,q.z,q.y)||data.chart.sample(q.x,q.z);
 if(v.cave)v.cut=tight(v.cave.net,g.cell);
 q.lake=g.level;
 if(g.level>g.height+chest){
 let b={swimming:true,speed:state.body.speed,depth:q.dive||0,sink:q.sink||0,holdDepth:true};
 buoyancy(b,Number(!!input.dive)-Number(!!input.rise),g.level-g.height,dt,input.run);q.dive=max(0,b.depth);q.sink=b.sink;
 }else q.dive=0;
 }
 if(!v.prev||hypot(v.prev.x-q.x,v.prev.z-q.z)>8||abs(v.prev.y-q.y)>6){v.prev={x:q.x,y:q.y,z:q.z};focus()}
 v.eye=[-sin(state.heading),cos(state.heading)]
 }
 function start(player,id){
 state=player;q=state.deck;if(!boarded(q))return;
 gate={x:q.x,y:q.y,z:q.z,inside:q.inside,dive:q.dive,lake:q.lake};
 v={revision:0,actions:[],operate(i=0,launch=false){
  if(v.carry)return v.carry.kit.drop(v.carry.p,launch);
  const a=v.actions[i];if(!a)return false;
  if(a.o.type==='slide')a.o.manual=true;
  return a.kit.use(a.o,a.p)
 },get mode(){return this.room?'planta':this.cave?'cueva':this.route?'red':'ciudad'},chart:data.chart,loaded,enter,hit,fall,leave,goto,sample,step,eye:[0,1],
 stationEnd(){if(v.route)teleport(...v.surface.landing(true))},
 station(end){
 if(!v.route)return;
 const stop=end?v.route.ref.to:v.route.ref.from;
 if(stop!=null)goto('EST-'+String(stop+1).padStart(2,'0'));
 else teleport(...v.surface.landing(end));
 }};
 if(data.dorsal){
  v.dorsal=true;v.place='surface';v.level=0;
  v.land=(x,y,z)=>{v.room=v.hold=v.falling=null;v.level=0;v.cut=false;v.prev=null;v.place='surface';teleport(x,y,z)};
  focus();return v
 }
 Object.defineProperty(q,'v7',{value:v,configurable:true});goto(id);if(q.v7)step(0);
 }
 return {start,data,loaded}
}
