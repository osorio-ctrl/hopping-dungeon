import {threaten} from './attacks.js';
import {damage,contact,bodyFrame,worldCell} from '../combat/injury.js';
import {delta,shift,die} from './ecology.js';
import {species,worldScale} from './species.js';
import {clamp} from '../world.js';

const radius=s=>clamp(s.size*worldScale*.24,.035,3.5);
export const resistance=s=>clamp(7+Math.sqrt(s.size)*5.2,6,25);
export const opacity=a=>a.dead?clamp(1-((a.corpseAge||0)-7)/13,0,1):1;
const airAt=(field,a)=>field.affect({u:0,v:0,w:0,temp:15,rh:60,pressure:1000,cloud:0,turb:0},a.lon,a.lat);

// Linear impulse in local east/north/up, plus angular momentum transferred
// to the articulated skeleton. Repeated gusts cannot reset the recovery clock.
export function strike(a,u,v,w,power,utc,hit){
  const s=species[a.kind];
  if(a.dead&&opacity(a)===0)return false;
  if(!a.dead){
    if(power>0){
      if(s.body!=='fungus')a.retaliate=5;
      if(!hit){
        const f=bodyFrame(a),q=worldCell(f,f.grid.heart);
        const k=s.size/Math.max(.001,Math.hypot(u,v,w));
        hit=contact(a,{...shift(q,-k*u,-k*v),z:q.z-k*w});
      }
      if(damage(a,hit,power,[u,v,w]))die(a,utc);
    }
    if(s.body==='fungus')return true;
    if(!a.towed&&power<1&&!a.dead&&!a.ragdoll&&Math.hypot(u,v,w)<resistance(s)){
      a.panic=1.8;a.escape=Math.atan2(u,v);
      // Light impacts displace a live animal while its gait keeps running.
      const f=1/(1+.35*s.size),p=a.shove??={x:0,y:0,z:0};
      p.x=clamp(p.x+u*f,-12,12);p.y=clamp(p.y+v*f,-12,12);p.z=clamp(p.z+w*f,-8,8);
      if(s.body==='bird'&&!s.grounded){a.perched=false;a.site=null;a.restTime=0}
      return false;
    }
  }
  delete a.shove;
  const b=a.ragdoll??={u:0,v:0,w:0,height:Math.max(0,a.alt??0),roll:0,spin:0,
    side:a.variation<.5?-1:1,rest:0,blend:1};
  const k=1/(1+.25*s.size);
  b.u=clamp(b.u+u*k,-28,28);b.v=clamp(b.v+v*k,-28,28);
  b.w=clamp(b.w+w*k,-15,13);
  const lateral=u*Math.cos(a.heading)-v*Math.sin(a.heading);
  b.side=Math.sign(lateral)||b.side;
  b.spin=clamp(b.spin+lateral*.34+b.side*1.9,-10,10);
  b.rest=0;b.blend=1;
  a.speed=0;a.action=a.dead?'restos':'derribado';
  return true;
}

// Called during projectile substeps, before checking terrain. Projection
// onto the swept segment prevents fast stones from skipping a small target.
export function hitAnimal(actors,q,b,dt,utc,ground){
  let first,hit,earliest=2;
  const path=[b.u*dt,b.v*dt,b.w*dt];
  for(const a of actors){
    const s=species[a.kind];
    if(a.dead||a.den?.covered||s.body==='fungus'||delta(q,a).d>s.size*worldScale*1.3+b.radius+Math.hypot(...path))continue;
    const g=ground(a);
    if(!Number.isFinite(g?.h))continue;
    a.z=g.h;
    const h=contact(a,{...q,z:b.z},b.radius,path);
    if(h&&h.time<earliest){earliest=h.time;first=a;hit=h}
  }
  if(!first)return false;
  const rock=!!b.rock,fire=b.op==='fire',wind=b.op==='wind';
  if(fire)first.burning=1.35;
  if(b.op==='water')first.burning=0;
  const force=rock?1.5:wind?1.42:fire?.42:.72;
  strike(first,b.u*force,b.v*force,Math.max(2,Math.abs(b.w)*.34)+(rock||wind?7:0),
    fire?.56:rock?clamp(Math.hypot(b.u,b.v,b.w)*.036,.24,1):.12,utc,hit);
  return true;
}

function tumble(a,s,dt,ground,wind,utc,here){
  const b=a.ragdoll;
  const bed=g=>s.water&&g.water?g.h-(g.depth||0):g.h;
  const count=Math.ceil(dt*90);
  for(let i=0;i<count;i++){
    const t=dt/count;
    const airborne=b.height>.02||b.w>.2;
    if(airborne){
      b.u+=(wind.u-b.u)*t*.49;b.v+=(wind.v-b.v)*t*.49;
    }
    const p=shift(a,b.u*t,b.v*t),next=ground(p);
    if(!next)break;
    const rise=bed(next)-bed(here);
    if(!a.towed&&rise>b.height+.45){
      b.u*=-.24;b.v*=-.24;b.spin*=-.42;
    }else{
      Object.assign(a,p);b.height-=rise;a.z=next.h;here=next;
    }
    b.w-=(s.water&&next.water?3:15)*t;b.height+=b.w*t;b.roll+=b.spin*t;
    if(!a.towed&&s.water&&next.water&&b.height>next.depth){b.height=next.depth;b.w=Math.min(0,b.w);}
    if(b.height<=0){
      b.height=0;
      if(b.w< -10&&!a.dead&&damage(a,contact(a,{...a,z:bed(next)-.3}),(-b.w-10)*.04,[0,0,3]))die(a,utc);
      b.w=b.w< -2?-b.w*.21:0;
      const damping=Math.exp(-t*(next.water?6.8:4.4));
      b.u*=damping;b.v*=damping;
      const target=b.side*1.48;
      const diff=Math.atan2(Math.sin(target-b.roll),Math.cos(target-b.roll));
      b.spin+=(diff*58-b.spin*12)*t;
      if(Math.abs(b.w)+Math.hypot(b.u,b.v)<.6)b.rest+=t;
    }else b.rest=0;
  }
  if(!a.dead&&!a.towed&&b.rest>1.15&&(!b.beached||here.water)){
    a.action='recuperándose';
    b.blend=clamp(1-(b.rest-1.15)/.83,0,1);
    if(!b.blend){
      delete a.ragdoll;a.steady=1.25;a.action='reposo';a.wait=0;a.block=0;
    }
  }
  const floor=s.water?here:null;
  a.alt=b.height-(floor?.depth||0);
}

function separate(body,other,r,share){
  const {dx,dy,d}=delta(other,body);
  if(d>=r)return;
  const gap=r-d,nx=d?dx/d:1,ny=d?dy/d:0;
  Object.assign(body,shift(body,gap*nx*share,gap*ny*share));
  if(share<1)Object.assign(other,shift(other,-gap*nx*(1-share),-gap*ny*(1-share)));
  const b=body.ragdoll;
  if(b){
    const into=Math.min(0,nx*b.u+ny*b.v);
    b.u-=1.32*into*nx;b.v-=1.32*into*ny;
  }else if(gap>.015&&!body.block){
    body.detour=Math.atan2(nx,ny)+(body.variation>.5?.83:-.83);
    body.block=.52;body.wait=0;
  }
  return {nx,ny};
}

// Broad phase only for nearby creatures. Biology continues on its own clock.
export function contacts(actors,observer,player,dt,utc,ground,field,stones=[],trunks=[]){
  const near=[];
  let bins;
  const key=(x,y)=>Math.floor(x/8)+Math.floor(y/8)*65536;
  function obstacle(o,rock){
    const {dx,dy,d}=delta(observer,o);
    if(d>88)return;
    const id=key(dx,dy);
    if(!bins.has(id))bins.set(id,[]);
    bins.get(id).push({o,rock});
  }
  for(const a of actors){
    const s=species[a.kind],{dx,dy,d}=delta(observer,a);
    if(a.den||a.stiffUntil>performance.now()||a.mealStatus?.id===12)continue;
    if(d>78&&!a.ragdoll&&!a.dead)continue;
    if(a.dead){
      a.corpseAge=(a.corpseAge||0)+dt;
      if(!opacity(a)){delete a.ragdoll;continue;}
    }
    if(d>155||s.body==='fungus')continue;
    let g=ground(a);
    if(!g)continue;
    if(a.shove&&!a.dead&&!a.ragdoll){
      const p=a.shove,k=g.water?6:4,decay=Math.exp(-dt*k),t=(1-decay)/k;
      const q=shift(a,p.x*t,p.y*t),there=ground(q);
      const flight=s.body==='bird'&&!s.grounded;
      if(there&&(flight||there.water===g.water&&Math.abs(there.h-g.h)<.5)){
        Object.assign(a,q);
        if(flight)a.alt=Math.max(.08,a.alt+g.h-there.h+p.z*t);
        else if(s.water&&there.water)a.alt=clamp(a.alt+p.z*t,-there.depth,0);
        g=there;a.z=g.h;
      }
      p.x*=decay;p.y*=decay;p.z*=decay;
      if(Math.hypot(p.x,p.y,p.z)<.08)delete a.shove;
    }
    if(a.dead&&a.ragdoll?.rest>2.2&&a.z<=g.h+.09)continue;
    const r=radius(s)*(a.bodyScale??1);
    const breeze=observer.windAt?.(dx,dy)??observer.air??{};
    const spell=field.sources.length||field.squall?.strength?airAt(field,a):{u:0,v:0,w:0};
    const wind=Math.hypot(breeze.u||0,breeze.v||0)>Math.hypot(spell.u,spell.v)?
      {u:breeze.u||0,v:breeze.v||0,w:breeze.w||0}:spell;
    const force=Math.hypot(wind.u,wind.v);
    a.steady=Math.max(0,(a.steady||0)-dt);
    if(!a.dead){
      const cell=field.cell(a);
      let heat=a.alt<2.4?Math.max(0,cell.heat||0):0;
      if(heat>.07&&!g.water){
        a.burning=Math.max(a.burning||0,heat*2.6);
        a.panic=2;a.escape=a.heading;
      }
      if(a.burning>0){
        a.burning=cell.wet>.32||g.water?0:Math.max(0,a.burning-dt);
        a.scorch=(a.scorch||0)+dt*a.burning;
        if(a.scorch>=.48){
          a.scorch=0;
          const f=bodyFrame(a),q=worldCell(f,f.grid.heart);
          if(damage(a,contact(a,{...q,z:g.h-.2}),.48,[0,0,2]))die(a,utc);
        }
      }
    }
    if(a.dead&&!a.ragdoll)strike(a,0,0,0,0,utc);
    if(!a.ragdoll&&!a.steady&&!g.water&&!(s.body==='bird'&&(!a.dry||a.perched))&&force>resistance(s)){
      strike(a,wind.u,wind.v,Math.min(12,3.4+force*.21+wind.w),0,utc);
    }
    if(a.ragdoll){
      // Wake settled remains when the material under them is excavated.
      if(s.water&&!a.ragdoll.submerged){
        a.ragdoll.height=Math.max(0,(g.depth||0)+a.alt);
        a.ragdoll.submerged=true;
      }
      if(a.dead&&a.z>g.h+.09){
        a.ragdoll.height+=a.z-g.h;a.ragdoll.rest=0;a.z=g.h;
      }
      if(a.ragdoll.rest<2.2||!a.dead)tumble(a,s,dt,ground,wind,utc,g);
    }else if(!g.water&&force>5&&s.body!=='crab'&&s.body!=='bird'){
      const drift=.065;
      const p=shift(a,wind.u*dt*drift,wind.v*dt*drift);
      const next=ground(p);
      if(next&&!next.water&&Math.abs(next.h-g.h)<.4)Object.assign(a,p);
    }
    const z=g.h+a.alt+(s.water?0:r);
    if(a.retaliate>0)a.retaliate=Math.max(0,a.retaliate-dt);
    if(!a.dead&&!a.ragdoll&&player.body&&!player.deck&&Number.isFinite(player.walkZ)){
      const q=delta(player,a),bearing=Math.atan2(q.dx,q.dy);
      const floor=player.walkZ+(player.body.lift||0);
      const level=clamp(z,floor+.18,floor+2.9);
      const span=Math.hypot(q.d,level-z),reach=.85+s.size*worldScale*(s.body==='bird'?.34:.56);
      if([13,14].includes(a.mealStatus?.id))continue;
      const annoyed=a.huntPlayer||a.retaliate>0||(q.d<r+.64&&!s.chick&&a.action!=='dormir');
      threaten(a,s,player,dt,annoyed,span,reach,bearing,(index,at)=>{
        const n=Math.sin(bearing),c=Math.cos(bearing);
        const hit=contact(player,at,.72);
        if(hit)field.hurtPlayer?.(hit,clamp(.095+s.size*(index?.072:.085),.1,.6),[-n*4,-c*4,index?1.5:.65]);
      },true);
      if(a.attack?.hostile){
        a.attack.target.z=level;
        const tail=a.attack.index&&['whale','fish','snake','angler'].includes(s.body)&&s.id!=='walrus';
        const facing=bearing+(tail?0:Math.PI);
        if(s.body!=='crab'&&s.body!=='bird'){
          const delta=facing-a.heading;
          a.heading+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*6));
        }
      }
    }else if(a.attack?.hostile)a.attack=null;
    if((a.perched||a.tending||a.nestling)&&!a.ragdoll)continue;
    if(a.dead&&a.ragdoll?.rest>2.2)continue;
    if(!player.deck&&Math.abs(z-(player.walkZ+(player.body?.lift||0)+1.25))<1.27+r){
      const n=separate(a,player,r+.48,1),b=player.body;
      if(n&&b?.speed>.2&&!a.ragdoll&&!a.dead){
        const speed=b.speed*(n.nx*Math.sin(b.direction)+n.ny*Math.cos(b.direction));
        if(speed>.12){
          const kick=Math.min(speed,resistance(s)*.7);
          strike(a,n.nx*kick,n.ny*kick,.2*kick,0,utc);
        }
      }
    }
    if(s.small)continue;
    if(!bins){
      bins=new Map();
      for(const o of stones)obstacle(o,true);
      for(const o of trunks)obstacle(o,false);
    }
    const bucket=key(dx,dy);
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const rows=bins.get(bucket+i+j*65536);
      if(!rows)continue;
      for(const {o,rock} of rows){
        const size=rock?o.r:o.radius;
        if(z+r<o.z-size||z-r>o.z+(rock?size:o.height))continue;
        // Movable pebbles receive their impulse from the swept render body.
        // Do not push the animal away before the two can actually touch.
        if(rock&&d<42&&size<Math.min(1.35,r*1.6)&&Math.hypot(o.u,o.v,o.w)<2)continue;
        const n=separate(a,o,r+size,1);
        if(!n||!rock)continue;
        const speed=Math.hypot(o.u,o.v,o.w);
        if(speed>2&&!a.ragdoll)strike(a,o.u*2,o.v*2,speed*.8,speed*o.r*.09,utc,contact(a,o));
      }
    }
    for(const prev of near){
      if(Math.abs(prev.z-z)>prev.r+r||Math.abs(prev.dx-dx)>prev.r+r||Math.abs(prev.dy-dy)>prev.r+r)continue;
      separate(a,prev.a,r+prev.r,prev.r/(r+prev.r));
    }
    near.push({a,r,z,dx,dy});
  }
}
