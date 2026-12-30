import {runoff} from '../magic/runoff.js';
import {entry} from './basin.js';
import {point,offset} from '../magic/coordinates.js';
import {ignite,burn} from '../magic/combustion.js';

// Runoff, splashes and natural fires have no dependency on casting or runes.
export function weatherParticles(field,fast,lake,solid,storage,random=Math.random){
  const water=runoff(field,solid,lake,storage),particles=[];
  let anchor,fireBudget=0;
  const geo=p=>point(anchor,p.x,p.y);
  const xyz=(q,z)=>{const [x,y]=offset(anchor,q);return {x,y,z}};
  function settle(p){
    if(!p.m3)return;
    const q=geo(p);
    water.deposit(q,p.m3,p.u,p.v,p.frozen);
    field.soak(q,.95,.91);
    p.m3=0;
  }
  function parcel(p,m3,source=true){
    if(source)water.budget.source+=m3;
    particles.push({...p,kind:'drop',age:0,life:p.life??8,m3});
  }
  function spill(a,b,z,m3,u,v,fall){
    if(particles.length>=1550)return false;
    const p=xyz(b,z),[dx,dy]=offset(a,b);
    parcel({...p,u:dx*Math.min(2,Math.abs(u)),v:dy*Math.min(2,Math.abs(v)),w:0,
      r:Math.min(.36,Math.cbrt(m3*.24)),life:2+Math.sqrt(fall)},m3,false);
    return true;
  }
  function splash(q,m3,speed,z){
    const count=Math.min(110,Math.ceil(12*Math.cbrt(m3)*Math.sqrt(speed)));
    if(!count)return;
    const center=xyz(q,z+.14);
    for(let i=0;i<count;i++){
      const a=i*2.4,d=speed*(.22+.42*random());
      parcel({...center,u:Math.sin(a)*d,v:Math.cos(a)*d,w:speed*(.5+.5*random()),
        r:Math.min(.31,Math.cbrt(.24*m3/count))},m3/count,false);
    }
  }
  function displace(q,m3,speed){
    if(!anchor)anchor={lon:q.lon,lat:q.lat};
    if(!(speed>0&&m3>0))return;
    const pond=water.at(q);
    if(pond?.ice>.04)return;
    field.disturb?.(q,m3,0,0,-speed);
    if(pond)water.splash(q,m3,speed,(p,m,v)=>splash(p,m,v,pond.level));
    else if(lake(q.lon,q.lat)||fast(q.lon,q.lat)<=.2){
      const e=entry(m3,speed);water.budget.ocean-=e.volume;
      field.toShore?.(q,-e.volume);
      splash(q,e.volume,e.launch,fast(q.lon,q.lat));
    }
  }
  function tick(dt,focus){
    if(!anchor||Math.hypot(...offset(anchor,focus))>180){
      for(const p of particles)settle(p);
      particles.length=0;anchor={lon:focus.lon,lat:focus.lat};
    }
    water.tick(dt,focus,spill);
    const air=focus.air||{},u=air.u||0,v=air.v||0;
    const t=Math.min(.1,dt);
    if(field.fires.length){
      fireBudget+=t*Math.min(230,field.fires.length*4);
      while(fireBudget>=1){
        fireBudget--;
        const [x,y,k]=field.fires[Math.floor(random()*field.fires.length)];
        const q=point(field.anchor,x,y),z=fast(q.lon,q.lat);
        if(Number.isFinite(z))particles.push(ignite(random,xyz(q,z+.2),.64*k+.22));
      }
    }
    let n=0;
    for(const p of particles){
      p.age+=t;
      const waterDrop=p.kind==='drop';
      if(!waterDrop&&p.age>p.life)continue;
      const drag=1-Math.exp(-t*(waterDrop?.42:3.9));
      p.u+=(u-p.u)*drag;p.v+=(v-p.v)*drag;
      if(waterDrop)p.w-=9.81*t;
      else if(p.kind==='flame')burn(p,t,Math.hypot(u,v),(air.rh??50)/100);
      p.x+=p.u*t;p.y+=p.v*t;p.z+=p.w*t;
      if(waterDrop){
        const q=geo(p);
        if(p.age>=p.life||p.w<=0&&p.z<=Math.max(fast(q.lon,q.lat),water.at(q)?.level??-Infinity)){
          settle(p);continue;
        }
      }
      particles[n++]=p;
    }
    particles.length=n;
  }
  return {tick,water,displace,particles,get anchor(){return anchor}};
}
