import {offset,point} from '../magic/coordinates.js';
import {species,displaySize} from './species.js';

// Four strata of 25 blocks each. Keep the loose soil on the rim until the
// animal fits inside, then slide it across the opening, outside in.
export const denLimit=3;
const rim=[],roof=[];
for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
  const ring=Math.max(Math.abs(x),Math.abs(y));
  const column={x,y,ring,i:40+x+9*y};
  if(ring>2)rim.push(column);
  else roof.push(column);
}
rim.sort((a,b)=>a.ring-b.ring||a.i*37%83-b.i*37%83);
roof.sort((a,b)=>b.ring-a.ring||a.i*37%83-b.i*37%83);
const cap=[...roof,...roof.filter(p=>p.ring<=1),roof.at(-1)];
const near=(p,q,r)=>Math.abs(q.lat-p.lat)*111195<r&&Math.hypot(...offset(p,q))<r;
function shape(d,layers,fill){
  if(d.layers===layers&&d.fill===fill)return;
  d.layers=layers;d.fill=fill;d.covered=fill>=25;
  d.heights.fill(0);
  for(let i=0;i<layers*25-fill;i++)d.heights[rim[i%rim.length].i]++;
  for(let i=0;i<fill;i++)d.heights[cap[i].i]++;
  for(const c of roof)if(!d.heights[c.i])d.heights[c.i]=-layers;
  d.version++;
}
function support(g){return g.water?g.h-g.depth:g.h}
function begin(a,g,size,ground){
  const cell=size*.23,unit=size*.115,base=support(g),wet=!!g.water;
  if(!Number.isFinite(base)||g.lake||(wet?g.depth<unit*3+.12:base<unit*4+.25))return;
  // Avoid opening the side of an escarpment or straddling different media.
  for(const [x,y] of [[-1,-1],[-1,1],[1,-1],[1,1]]){
    const p=ground(point(a,x*cell*2.5,y*cell*2.5));
    if(!p||!!p.water!==wet||Math.abs(support(p)-base)>Math.max(.29,.7*cell))return;
  }
  const d={lon:a.lon,lat:a.lat,base,wet,cell,unit,time:0,version:0,
    heights:new Int8Array(81),hide:5+6*a.variation};
  // Transient geometry must never enter the wildlife IndexedDB archive.
  Object.defineProperty(a,'den',{value:d,configurable:true});
  a.turn=a.speed=0;a.biting=false;a.action='excavando';
  shape(d,0,0);
  return d;
}
function advance(a,d,dt){
  const t=d.time+=dt,exit=t-4-d.hide;
  if(exit>=3)return false;
  a.action=exit>=0?'saliendo de la madriguera':t>=4?'oculto bajo tierra':t>=2.4?'cubriéndose':'excavando';
  const layers=Math.min(4,Math.floor(t/.54),Math.ceil((3-exit)/.45));
  const cover=Math.max(0,Math.min(1,(t-2.4)/1.6,1-exit/1.2));
  shape(d,layers,Math.floor(cover*cap.length));
  return true;
}
export function burrows(){
  const active=new Map(),wait=new WeakMap();
  function release(a){
    active.delete(a);delete a.den;
    if(!a.dead)a.action='reposo';
    wait.set(a,22+28*a.variation);
  }
  function tick(actors,observer,depth,dt,ground){
    for(const [a,d] of active){
      if(a.dead||a.ragdoll||a.attack||!actors.includes(a)||!near(observer,d,42)||
         !near(a,d,.1)||!advance(a,d,dt))release(a);
    }
    if(active.size>=denLimit)return;
    for(const a of actors){
      const s=species[a.kind];
      if(s.body!=='crab'||a.den||a.dead||a.ragdoll||a.attack||a.panic>0||a.retaliate>0||
         !near(observer,a,31)||Math.abs((a.alt||0)+depth)>30)continue;
      const left=(wait.get(a)??(4+8*a.variation))-dt;
      wait.set(a,left);
      if(left>0||a.action==='caza'||a.action==='cortejo'||a.action==='alimentación'||a.action==='carroñeo')continue;
      wait.set(a,2);
      const size=displaySize(s)*(a.bodyScale??1);
      if([...active.values()].some(d=>near(d,a,1.5*(size+d.cell/.23))))continue;
      const g=ground(a),d=g&&begin(a,g,size,ground);
      if(d)active.set(a,d);
      if(active.size>=denLimit)break;
    }
  }
  function delta(p,wet=false){
    for(const d of active.values()){
      if(d.wet!==wet||Math.abs(p.lat-d.lat)*111195>4.5*d.cell)continue;
      const [dx,dy]=offset(d,p),x=Math.round(dx/d.cell),y=Math.round(dy/d.cell);
      if(Math.abs(x)<=4&&Math.abs(y)<=4)return d.unit*d.heights[40+x+9*y];
    }
    return 0;
  }
  return {active,tick,delta,clear(){for(const a of active.keys())release(a)},
    disturb(q,r){for(const [a,d] of active)if(near(q,d,r+d.cell*3))release(a)}};
}
