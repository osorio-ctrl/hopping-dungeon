import {delta,shift,die} from './ecology.js';
import {species,worldScale} from './species.js';
import {clamp} from '../world.js';
import {shove} from '../rocks/dynamics.js';

const radius=s=>clamp(s.size*worldScale*.24,.035,3.5);
export const resistance=s=>clamp((s.air?5.2:7)+Math.sqrt(s.size)*5.2,6,25);
export const opacity=a=>a.dead?clamp(1-((a.corpseAge||0)-7)/13,0,1):1;
const airAt=(field,a)=>field.affect({u:0,v:0,w:0,temp:15,rh:60,pressure:1000,cloud:0,turb:0},a.lon,a.lat);

// Linear impulse in local east/north/up, plus angular momentum transferred
// to the articulated skeleton. Repeated gusts cannot reset the recovery clock.
export function strike(a,u,v,w,damage,utc){
  const s=species[a.kind];
  if(s.body==='fungus'||a.dead&&opacity(a)===0)return false;
  if(!a.dead){
    a.hp=Math.max(0,a.hp-damage);
    if(!a.hp)die(a,utc);
    else if(!a.ragdoll&&Math.hypot(u,v,w)<resistance(s)){
      a.panic=1.8;a.escape=Math.atan2(u,v);return false;
    }
  }
  const b=a.ragdoll??={u:0,v:0,w:0,height:Math.max(0,a.alt),roll:0,spin:0,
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
  let first,earliest=2;
  const u=b.u*dt,v=b.v*dt,w=b.w*dt;
  for(const a of actors){
    if(a.dead)continue;
    const s=species[a.kind];
    if(s.small)continue;
    const {dx,dy,d}=delta(q,a),r=radius(s)+b.radius;
    if(d>r+Math.hypot(u,v))continue;
    const z=ground(a)?.h;
    if(!Number.isFinite(z))continue;
    const dz=z+a.alt+(s.air||s.water?0:radius(s))-b.z;
    const t=clamp(1+(dx*u+dy*v+dz*w)/Math.max(.0001,u*u+v*v+w*w),0,1);
    if(t<earliest&&Math.hypot(dx+(1-t)*u,dy+(1-t)*v,dz+(1-t)*w)<r){
      earliest=t;first=a;
    }
  }
  if(!first)return false;
  const rock=!!b.rock,fire=b.op==='fire',wind=b.op==='wind';
  if(fire)first.burning=1.35;
  if(b.op==='water')first.burning=0;
  const force=rock?1.5:wind?1.42:fire?.42:.72;
  strike(first,b.u*force,b.v*force,Math.max(2,Math.abs(b.w)*.34)+(rock||wind?7:0),
    fire?.56:rock?clamp(Math.hypot(b.u,b.v,b.w)*.036,.24,1):.06,utc);
  return true;
}

function tumble(a,s,dt,ground,wind){
  const b=a.ragdoll;
  const bed=g=>s.water&&g.water?g.h-(g.depth||0):g.h;
  const count=Math.ceil(dt*90);
  for(let i=0;i<count;i++){
    const t=dt/count;
    const here=ground(a);
    if(!here)break;
    const airborne=b.height>.02||b.w>.2;
    if(airborne){
      b.u+=(wind.u-b.u)*t*.49;b.v+=(wind.v-b.v)*t*.49;
    }
    const p=shift(a,b.u*t,b.v*t),next=ground(p);
    if(!next)break;
    const rise=bed(next)-bed(here);
    if(rise>b.height+.45){
      b.u*=-.24;b.v*=-.24;b.spin*=-.42;
    }else{
      Object.assign(a,p);b.height-=rise;a.z=next.h;
    }
    b.w-=(s.water&&next.water?3:15)*t;b.height+=b.w*t;b.roll+=b.spin*t;
    if(s.water&&next.water&&b.height>next.depth){b.height=next.depth;b.w=Math.min(0,b.w);}
    if(b.height<=0){
      b.height=0;
      if(b.w< -10&&!a.dead)a.hp=Math.max(0,a.hp-(-b.w-10)*.024);
      b.w=b.w< -2?-b.w*.21:0;
      const damping=Math.exp(-t*(next.water?6.8:4.4));
      b.u*=damping;b.v*=damping;
      const target=b.side*1.48;
      const diff=Math.atan2(Math.sin(target-b.roll),Math.cos(target-b.roll));
      b.spin+=(diff*58-b.spin*12)*t;
      if(Math.abs(b.w)+Math.hypot(b.u,b.v)<.6)b.rest+=t;
    }else b.rest=0;
  }
  if(!a.dead&&b.rest>1.15){
    a.action='recuperándose';
    b.blend=clamp(1-(b.rest-1.15)/.83,0,1);
    if(!b.blend){
      delete a.ragdoll;a.steady=1.25;a.action='reposo';a.wait=0;a.block=0;
    }
  }
  const floor=s.water?ground(a):null;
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
  const near=[],bins=new Map();
  const key=(x,y)=>Math.floor(x/8)+Math.floor(y/8)*65536;
  function obstacle(o,rock){
    const {dx,dy,d}=delta(observer,o);
    if(d>88)return;
    const id=key(dx,dy);
    if(!bins.has(id))bins.set(id,[]);
    bins.get(id).push({o,rock});
  }
  for(const o of stones)obstacle(o,true);
  for(const o of trunks)obstacle(o,false);
  for(const a of actors){
    const s=species[a.kind],{dx,dy,d}=delta(observer,a);
    if(d>78&&!a.ragdoll&&!a.dead)continue;
    if(a.dead){
      a.corpseAge=(a.corpseAge||0)+dt;
      if(!opacity(a)){delete a.ragdoll;continue;}
    }
    if(d>155||s.body==='fungus')continue;
    const g=ground(a);
    if(!g)continue;
    const r=radius(s);
    const breeze=observer.windAt?.(dx,dy)??observer.air??{};
    const spell=field.sources.length?airAt(field,a):{u:0,v:0,w:0};
    const wind=Math.hypot(breeze.u||0,breeze.v||0)>Math.hypot(spell.u,spell.v)?
      {u:breeze.u||0,v:breeze.v||0,w:breeze.w||0}:spell;
    const force=Math.hypot(wind.u,wind.v);
    a.steady=Math.max(0,(a.steady||0)-dt);
    if(!a.dead){
      const cell=field.cell(a);
      let heat=a.alt<2.4?Math.max(0,cell.heat||0):0;
      for(const e of field.walls)if(e.burn&&Math.hypot(delta(e,a).d,e.z-g.h-a.alt-r)<e.r+r)heat=Math.max(heat,e.burn);
      if(heat>.07&&!s.water){
        a.burning=Math.max(a.burning||0,heat*2.6);
        a.panic=2;a.escape=a.heading;
      }
      if(a.burning>0){
        a.burning=cell.wet>.32||g.water?0:Math.max(0,a.burning-dt);
        a.hp=Math.max(0,a.hp-dt*Math.min(.41,a.burning*.24));
      }
      if(!a.hp)die(a,utc);
    }
    if(a.dead&&!a.ragdoll)strike(a,0,0,0,0,utc);
    if(!a.ragdoll&&!a.steady&&!s.water&&force>resistance(s)){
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
      if(a.ragdoll.rest<2.2||!a.dead)tumble(a,s,dt,ground,wind);
      if(!a.hp&&!a.dead)die(a,utc);
    }else if(!s.water&&(s.air||force>5)){
      const drift=s.air?.29:.065;
      const p=shift(a,wind.u*dt*drift,wind.v*dt*drift);
      const next=ground(p);
      if(s.air||next&&!next.water&&Math.abs(next.h-g.h)<.4)Object.assign(a,p);
    }
    if(s.small||a.dead&&a.ragdoll?.rest>2.2)continue;
    const z=g.h+a.alt+(s.air||s.water?0:r);
    if(Math.abs(z-(player.walkZ+(player.body?.lift||0)+1.25))<1.27+r)
      separate(a,player,r+.48,1);
    const bucket=key(dx,dy);
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const rows=bins.get(bucket+i+j*65536);
      if(!rows)continue;
      for(const {o,rock} of rows){
        const size=rock?o.r:o.radius;
        if(z+r<o.z-size||z-r>o.z+(rock?size:o.height))continue;
        const n=separate(a,o,r+size,1);
        if(!n||!rock)continue;
        const speed=Math.hypot(o.u,o.v,o.w);
        if(speed>2&&!a.ragdoll)strike(a,o.u*2,o.v*2,speed*.8,speed*o.r*.09,utc);
        if(o.r<.59&&a.speed>.1)shove(o,-n.nx*a.speed,-n.ny*a.speed,.4);
      }
    }
    for(const prev of near){
      if(Math.abs(prev.z-z)>prev.r+r||Math.abs(prev.dx-dx)>prev.r+r||Math.abs(prev.dy-dy)>prev.r+r)continue;
      separate(a,prev.a,r+prev.r,prev.r/(r+prev.r));
    }
    near.push({a,r,z,dx,dy});
  }
}
