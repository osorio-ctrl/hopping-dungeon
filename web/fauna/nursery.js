import {point,offset} from '../magic/coordinates.js';
import {species,displaySize} from './species.js';
import {seed,clamp} from '../world.js';
const day=86400000;
const range=(a,b)=>Math.hypot(...offset(a,b));
const toward=(a,b)=>{const [x,y]=offset(a,b);return Math.atan2(x,y)};

// Individual potential is independent of plumage and stable on old saves.
export function adultScale(a){
  if(a.adultScale)return a.adultScale;
  let n=17;
  for(const c of String(a.id))n=Math.imul(n^c.charCodeAt(0),16777619);
  return a.adultScale=.88+.24*seed(n,n>>>12,138);
}
export function growth(a,utc){
  const s=species[a.kind],age=Math.max(0,(utc-a.born)/day);
  const days=s.body==='bird'?Math.max(32,s.gestation*3):s.body==='penguin'?150:
    s.small?12:s.body==='fish'?270:s.size>4?1500:s.size<.65?130:635;
  const u=clamp(age/days,0,1);
  const start=s.body==='turtle'?.052:s.body==='bird'?.23:s.body==='penguin'?.16:.33;
  const factor=start+(1-start)*u*(2-u);
  // The emperor chick uses a separate smaller mesh until its first moult.
  return adultScale(a)*factor*(s.chick?species.emperor.size/s.size:1);
}

function nest(a,s,utc,ground){
  const p=a.perched&&a.site?a.site:a;
  const g=ground(p);
  if(!g||g.water||g.lake)return;
  const penguin=s.body==='penguin',radius=clamp(displaySize(s)*.22,.13,.57);
  return {lon:p.lon,lat:p.lat,z:p===a?g.h:p.z,tree:p===a?null:p.id,radius,
    kind:s.id,mother:a.id,father:a.mate,herd:a.herd,laid:utc,due:a.due,
    eggs:penguin?1:s.habit==='duck'?6:s.habit==='hover'?2:2+Math.floor(a.variation*2)};
}

// Keep the clutch in its original cell even when a parent flies out of it.
export function families(records,rows,byId,observer,utc,dt,ground,animal,plants){
  const orders=new Map();
  for(const {a,c,d} of rows){
    const s=species[a.kind];
    if(d>100||a.dead||a.ragdoll||a.nesting||s.chick||!a.due||
       s.body!=='bird'&&s.body!=='penguin')continue;
    const n=nest(a,s,utc,ground);
    if(!n)continue;
    if(!n.tree&&s.body==='bird'&&s.surface===false&&!s.grounded&&plants){
      let nearest=14;
      for(const t of plants(a,14)){
        const b=t.canopy,r=range(a,t);
        if(!b||r>=nearest)continue;
        const h=t.angle||0;
        Object.assign(n,point(t,(b[0]*Math.cos(h)-b[1]*Math.sin(h))*t.height,
          (b[0]*Math.sin(h)+b[1]*Math.cos(h))*t.height));
        n.tree=t.id;n.z=t.z+(b[2]+b[5]*.5)*t.height;nearest=r;
      }
    }
    a.nesting=true;(c.nests??=[]).push(n);
  }
  for(const c of records){
    if(!c.nests?.length)continue;
    for(const n of c.nests){
      const s=species[n.kind],mom=byId.get(n.mother),dad=byId.get(n.father);
      const parents=[mom,dad].filter(p=>p&&!p.dead&&!p.ragdoll);
      const nearby=range(n,observer)<72;
      if(nearby&&n.tree&&plants&&!Array.from(plants(n,9)).some(t=>t.id===n.tree)){
        n.tree=null;n.z=ground(n)?.h??n.z;
      }
      if(n.eggs&&utc>=n.due&&parents.length){
        n.children=[];
        for(let i=0;i<n.eggs&&c.animals.length<145;i++){
          const id=c.key+'#'+c.serial++,r=seed(c.serial,Math.floor(n.due/day),734);
          const q=point(n,(i%2-.5)*n.radius*.91,(Math.floor(i/2)-.5)*n.radius*.58);
          const b=animal(s.id==='emperor'?species['emperor-chick']:s,id,q,n.due,r,i%2,true);
          Object.assign(b,{mother:n.mother,father:n.father,herd:n.herd,entry:mom?.entry,
            z:ground(q)?.h??n.z,alt:0,dry:true,depthReady:true,birthCell:c.key});
          n.children.push(id);c.animals.push(b);byId.set(id,b);
        }
        n.eggs=0;
      }
      const chicks=(n.children||[]).map(id=>byId.get(id)).filter(b=>b&&!b.dead);
      const duration=s.body==='penguin'?100:Math.max(12,s.gestation*1.25);
      if(utc>n.due+day*duration||!parents.length&&nearby||!n.eggs&&!chicks.length&&nearby){
        n.finished=true;
      }
      if(!n.eggs||n.finished){
        if(mom&&mom.nesting){mom.nesting=false;mom.due=0;mom.mate=null;mom.cooldown=utc+duration*day}
      }
      if(n.finished||!nearby||!parents.length)continue;
      const home={lon:n.lon,lat:n.lat,z:n.z+n.radius*.3};
      for(const b of chicks){
        b.nestling=true;b.energy=Math.max(.05,b.energy-dt*.012);
        orders.set(b,{home,chick:true,n});
      }
      // Only hand off incubation after the forager actually reaches the nest.
      const guard=parents.find(p=>p.id===n.guard)??parents[0];
      n.guard=guard.id;
      orders.set(guard,{home,guard:true,n});
      const other=parents.find(p=>p!==guard);
      const courier=other??guard;
      const trip=n.trip=(n.trip||0)+dt;
      const target=s.body==='penguin'?courier.entry:null;
      if(other&&trip<(target?Math.min(120,range(n,target)/.56+7):12)){
        if(target)orders.set(courier,{away:target,n});
        else orders.set(courier,{away:point(n,11,7),n});
      }else if(other){
        orders.set(courier,{home,returning:true,n});
        if(range(courier,n)<n.radius+1.3&&Math.abs(courier.z+courier.alt-home.z)<1.15){
          n.guard=courier.id;n.trip=0;courier.energy=Math.min(1,courier.energy+.18);
          n.feed=2.2;
        }
      }
      if(!other&&trip>10){n.feed=1.8;n.trip=0}
      if(n.feed>0&&chicks.length){
        const child=chicks.reduce((a,b)=>a.energy<b.energy?a:b);
        if(range(guard,child)<n.radius+1.2){
          n.feed-=dt;child.energy=Math.min(1,child.energy+.24*dt);
          guard.energy=Math.max(.1,guard.energy-.035*dt);
          orders.get(guard).feed=child;orders.get(child).feed=guard;
        }
      }
    }
    c.nests=c.nests.filter(n=>!n.finished);
  }
  return orders;
}

export function nurse(a,s,order,g,dt){
  const {home,chick,feed,n}=order;
  const r=range(a,home);
  if(!chick&&(r>n.radius+.37||Math.abs(g.h+a.alt-home.z)>.43))return false;
  // Once the eggs open, make room in the nest for the young.
  if(!chick){
    const edge=n.eggs?0:n.radius*.94;
    const [x,y]=offset(a,home),k=1-Math.exp(-dt*3);
    Object.assign(a,point(a,x*k,(y+edge)*k));
  }
  const facing=feed?toward(a,feed):toward(a,home);
  if(feed||!chick&&(r>.1||!n.eggs))a.heading+=Math.atan2(Math.sin(facing-a.heading),Math.cos(facing-a.heading))*(1-Math.exp(-dt*5));
  a.site=null;a.turn=0;a.speed=a.airspeed=0;a.dry=true;a.afloat=false;a.perched=!!n.tree;a.tending=true;
  a.flight='folded';a.pitch=0;a.z=g.h;a.alt=Math.max(0,home.z-g.h);
  a.biting=!!feed;
  a.action=feed?(chick?'recibir alimento':'alimentar pico a pico'):chick?'polluelo':n.eggs?'incubar':'cuidar el nido';
  return true;
}

// A rookery stores the remaining eggs as counts. Only the current wave
// needs individual skeletons, collision bodies and predator targets.
export function beach(c,land,sea,ground,utc,count=16){
  if(c.rookery||Math.abs(land.lat)>28)return;
  let a=land,b=sea;
  for(let i=0;i<8;i++){
    const [x,y]=offset(a,b),p=point(a,x*.5,y*.5),g=ground(p);
    if(!g||g.lake)return;
    if(g.water)b=p;else a=p;
  }
  const h=toward(a,b),x=Math.sin(h),y=Math.cos(h),nests=[];
  for(let j=0;j<count;j++){
    const along=(j-(count-1)*.5)*1.37,r=3+j%4;
    const p=point(a,y*along-x*r,-x*along-y*r),g=ground(p);
    const entry=point(b,y*along+x*3,-x*along+y*3);
    if(!g||g.water||g.h>8||!ground(entry)?.water)continue;
    nests.push({...p,z:g.h,entry,eggs:92+j%15,kind:'green-turtle',radius:.27});
  }
  if(nests.length)c.rookery={nests,h,due:utc,wait:4,hatched:0};
}

export function wave(c,observer,utc,dt,animal,capacity){
  const beach=c.rookery;
  if(!beach||beach.due>utc||!beach.nests.length||range(beach.nests[0],observer)>72)return 0;
  beach.wait-=dt;
  if(beach.wait>0||capacity<1)return 0;
  beach.wait=.58;
  let count=0;
  for(let i=0;i<Math.min(7,capacity)&&c.animals.length<145&&beach.nests.length;i++){
    const n=beach.nests[beach.hatched%beach.nests.length];
    const id=c.key+'#'+c.serial++,r=seed(c.serial,78,241);
    const q=point(n,(r-.5)*.6,(seed(c.serial,0,11)-.5)*.5);
    const a=animal(species['green-turtle'],id,q,utc,r,i%2,true);
    Object.assign(a,{alt:0,z:n.z,dry:true,depthReady:true,heading:beach.h,
      hatch:{entry:n.entry,heading:beach.h,time:0},birthCell:c.key,action:'hacia el mar'});
    c.animals.push(a);count++;beach.hatched++;
    if(--n.eggs===0)beach.nests.splice(beach.nests.indexOf(n),1);
  }
  return count;
}
