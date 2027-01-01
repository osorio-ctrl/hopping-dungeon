import {beltIcon} from '../../mage/toolbelt.js';
import {freeArms} from './runtime.js';
import {reachable} from './stairs.js';
import {trade} from '../../items/world.js';
const paths={
 item:'M9 16V8a2 2 0 0 1 4 0v6V5a2 2 0 0 1 4 0v9-7a2 2 0 0 1 4 0v8-5a2 2 0 0 1 4 0v10l-4 8H12L4 17q0-4 5-1Z',
 door:'M5 28V5h19v23M5 5l13 4v20L5 26m10-9v2',
 close:'M6 28V5h20v23ZM20 16v2',
 sale:'M28 16a12 12 0 1 1-24 0 12 12 0 1 1 24 0ZM11 20l-1-8 4 3 2-5 2 5 4-3-1 8Z',
 switch:'M16 3v12m-6-8a11 11 0 1 0 12 0',
 window:'M5 5h22v22H5zM16 5v22M5 16h22',
 cloth:'M3 5h26M6 6v21h6l-3-8 5-13M26 6v21h-6l3-8-5-13',
 tap:'M5 11h13q8 0 8 7h-6q0-2-3-2H5M9 5h8m-4 0v6m10 10q-6 8 0 8t0-8',
 cook:'M5 12h22l-2 14H7ZM3 12h26M10 8l1-4m5 4 1-4m5 4 1-4',
 drop:'M16 4v17m-7-7 7 7 7-7M5 24v4h22v-4',
 throw:'M4 25Q9 5 27 9M20 3l7 6-7 6M9 23a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 eat:'M6 4v9q4 5 8 0V4M10 4v24M23 28V4q-6 3-5 13h5',
 bag:'M6 11h20l1 16H5ZM11 11q0-12 10 0',
 up:'M4 26h8v-7h8v-7h8M6 14l9-9m-8 0h8v8',
 down:'M4 26h8v-7h8v-7h8M15 5l-9 9m8 0H6V6'
};
// Intersect the same oriented boxes used for moving leaves and furniture.
// Work in the passenger's frame so aiming stays stable while the whale turns.
export function intersect(p,d,b){
 const c=Math.cos(b.a||0),s=Math.sin(b.a||0);
 const turn=(x,z)=>[x*c+z*s,z*c-x*s];
 const a=[...turn(p.x-b.x,p.z-b.z),p.y-b.y-b.h/2],v=[...turn(d.x,d.z),d.y];
 let lo=0,hi=Infinity;
 for(const [i,w] of [b.w,b.d,b.h].entries()){
  const r=Math.max(.08,w/2);
  if(Math.abs(v[i])<1e-8){if(Math.abs(a[i])>r)return Infinity;continue}
  const t=(-r-a[i])/v[i],u=(r-a[i])/v[i];
  lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
  if(lo>hi)return Infinity;
 }
 return lo;
}
export function objectActions(C,scene,state,kitchen){
 const V=C.Cartesian3,M=C.Matrix4,canvas=scene.canvas;
 const layer=document.createElement('div'),pool=[];
 layer.className='hd-icons v7-actions';
 layer.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:12;overflow:hidden';
 document.body.append(layer);
 const hint=document.createElement('span');
 hint.style.cssText='position:absolute;left:50%;top:26%;transform:translateX(-50%);font:var(--belt-type);color:var(--belt-gold);filter:var(--belt-shadow);white-space:nowrap';
 hint.setAttribute('role','status');layer.append(hint);
 let until=0;
 function notify(text){hint.textContent=text;until=performance.now()+1450}
 let targets=[],heldMenu,enabled=false,nearKitchen=false,host,offset;
 function marker(b,kind,title,run,distance,offsetX=0,pick=true){
  const q=state.deck;
  const world=M.multiplyByPoint(q.frame,new V(b.x-q.x,q.z-b.z,b.y+b.h-q.y-offset),new V());
  const pt=C.SceneTransforms.worldToWindowCoordinates(scene,world);
  if(!pt||pt.x<0||pt.x>canvas.clientWidth||pt.y<0||pt.y>canvas.clientHeight)return;
  const rect=canvas.getBoundingClientRect();
  let x=pt.x+rect.left+offsetX,y=pt.y+rect.top-12;
  for(let i=0;targets.some(t=>Math.hypot(t.x-x,t.y-y)<27)&&i<8;i++)y-=27;
  const n=targets.length;
  if(!pool[n]){
   const btn=document.createElement('button');btn.type='button';
   btn.style.cssText='position:absolute;top:0;left:0;width:36px;height:36px;pointer-events:none';
   btn.onclick=()=>targets[n]?.run();layer.append(btn);pool.push(btn);
  }
  const btn=pool[n];
  if(btn.dataset.symbol!==kind){
   btn.dataset.symbol=kind;
   btn.innerHTML=beltIcon('<path d="'+paths[kind]+'"/>');
   btn.firstChild.style.cssText='width:21px;height:21px';
  }
  const gold=['sale','up','down','eat'].includes(kind);
  btn.setAttribute('aria-label',title);btn.title=title;
  btn.style.display='grid';btn.style.color=gold?'var(--belt-gold)':'white';
  btn.style.opacity=Math.min(1,Math.max(.45,1.2-distance*.115));
  btn.style.transform='translate('+(x-18)+'px,'+(y-18)+'px)';
  targets.push({x,y,b:pick?b:null,run,title});
 }
 function update(v,allowed,cook){
  host=v;enabled=allowed;nearKitchen=cook;
 }
 function paint(){
  targets=[];
  if(hint.textContent&&performance.now()>until)hint.textContent='';
  for(const btn of pool)btn.style.display='none';
  const q=state.deck,v=host;
  if(!enabled||!v||v.ride||!q?.frame||v!==(q.v7||q.crown)||!kitchen.panel.hidden||state.map||state.free||state.dead)return;
  offset=state.body.lift+.025;
  const rec=v.room,f=rec?.m.floors[v.level];
  const global=(o,m=rec.m,base=f.base)=>({...o,x:o.x+m.originXYZ[0],y:(o.y||0)+m.originXYZ[1]+base,z:o.z+m.originXYZ[2]});
  for(const a of v.actions){
   const {o,kit,p}=a;
   if(o.body?.held||o.body?.dead||o.state.consumed)continue;
   const m=a.rec.m;
   const b=global(o.bar&&!o.bar.retracted?o.bar:o.body||o,m,a.f.base);
   const toggle=['switch','tap','stove','oven','fan'].includes(o.type);
   const open=o.type==='cloth'?!o.state.on:o.state.on;
   const kind=o.type==='sale'?'sale':o.type==='item'?'item':toggle?o.type==='tap'?'tap':'switch':open?'close':paths[o.type]?o.type:'door';
   const name=o.type==='sale'?'Comprar '+o.name+' · 1 corona':o.type==='item'?'Tomar '+o.name:
     (toggle?o.state.on?'Apagar ':'Encender ':open?'Cerrar ':'Abrir ')+o.name;
   marker(b,kind,name,()=>{
    if(!v.actions.some(t=>t.o===o))return false;
    if(o.type==='slide')o.manual=true;
    const player={...p,available:freeArms(state)};
    if((o.type==='item'||o.type==='sale')&&!kit.freeHand(player)){
     notify('Manos ocupadas');return false;
    }
    const purchase=o.type==='sale',ok=kit.use(o,player);
    if(purchase)notify(ok?o.name+' · −1 corona':'Se necesita 1 corona');
    return ok;
   },o.distance);
  }
  if(!f)return;
  const kit=v.kits?.find(t=>t.rec===rec&&t.level===v.level)?.kit;
  const x=q.x-rec.m.originXYZ[0],z=q.z-rec.m.originXYZ[2];
  for(const port of f.stair?.ports||[]){
   if(!reachable(f,port,x,z))continue;
   const up=port.dir>0;
   marker(global({...port,y:0,h:up?.78:.18,w:1.5,d:1.5}),up?'up':'down',up?'Subir':'Bajar',()=>v.climb(port),Math.hypot(x-port.x,z-port.z));
  }
  if(!kit)return;
  const close=o=>!o.dead&&Math.hypot(x-o.x,z-o.z)<5.5&&
    !f.scene.solids.some(b=>(b.isWall||b.leaf)&&!b.dead&&b.y<2.6&&b.y+b.h>1.4&&[.2,.4,.6,.8].some(t=>V7Kit.touches(b,x+(o.x-x)*t,z+(o.z-z)*t,.25)));
  for(const b of f.scene.things)if(b.name==='Ascensor de huéspedes'&&close(b)){
   for(const step of [-1,1])if(rec.m.floors[v.level+step])
    marker(global({...b,h:3}),step>0?'up':'down','Ascensor · planta '+(v.level+step+1),()=>v.lift(v.level+step),Math.hypot(x-b.x,z-b.z),step*24);
  }
  for(const b of f.scene.things)if(['Terminal de cobro','Caja registradora'].includes(b.name)&&close(b))
   marker(global(b),'sale','Comprar ingredientes · 1 corona',()=>notify(trade()?'Ingredientes · −1 corona':'Se necesita 1 corona'),Math.hypot(x-b.x,z-b.z));
  if(nearKitchen){
   const b=kit.kitchen.board;
   if(close(b.body||b))marker(global(b),'cook','Cocinar',()=>kitchen.show(),Math.hypot(x-b.x,z-b.z));
  }
  if(kitchen.bag.length)marker({x:q.x,z:q.z,y:q.y,h:3.9},'bag','Alforja',()=>kitchen.show(),0,0,false);
  const p={x,z,body:state.body,heading:state.bearing??state.heading};
  if(!Object.values(kit.hands).includes(heldMenu))heldMenu=null;
  for(const o of Object.values(kit.hands)){
   if(!o?.state.pos)continue;
   const [u,h,w]=o.state.pos,b=global({x:u,y:h,z:w,w:o.w,d:o.d,h:o.h});
   if(o!==heldMenu){
    marker(b,'item',o.name,()=>{heldMenu=o;kit.selectHeld(o)},0);continue;
   }
   const act=fn=>()=>{heldMenu=null;if(kit.selectHeld(o))fn()};
   marker(b,'drop','Soltar '+o.name,act(()=>kit.drop(p)),0);
   marker(b,'throw','Lanzar '+o.name,act(()=>kit.drop(p,true)),0,37,false);
   if(kit.snack())marker(b,'eat',kit.snack()[0]+' '+o.name,act(()=>kit.consume(state)),0,-37,false);
  }
 }
 scene.postRender.addEventListener(paint);
 function pick(e){
  if(!targets.length||e.button!==0||!state.deck?.frame)return;
  let best=e.pointerType==='touch'?18:13,hit;
  for(const t of targets){
   const d=Math.hypot(t.x-e.clientX,t.y-e.clientY);
   if(d<best){best=d;hit=t}
  }
  if(hit)return hit;
  const rect=canvas.getBoundingClientRect(),q=state.deck;
  const ray=scene.camera.getPickRay(new C.Cartesian2(e.clientX-rect.left,e.clientY-rect.top));
  if(!ray)return;
  const inv=M.inverseTransformation(q.frame,new M());
  const a=M.multiplyByPoint(inv,ray.origin,new V()),b=M.multiplyByPointAsVector(inv,ray.direction,new V());
  const p={x:a.x+q.x,z:q.z-a.y,y:q.y+offset+a.z},d={x:b.x,z:-b.y,y:b.z};
  best=Infinity;
  for(const t of targets)if(t.b){
   const dist=intersect(p,d,t.b);
   if(dist<best){best=dist;hit=t}
  }
  return hit;
 }
 return {pick,update};
}
