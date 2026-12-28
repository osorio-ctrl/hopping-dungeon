import {ballRelease,ballDuration} from './book.js';
import {offset,point} from './field.js';
import {clamp} from '../world.js';
import {liquid,airVolume} from './flow.js';
import {ignite,burn} from './combustion.js';

const {sin,cos,sqrt,hypot,PI}=Math,tau=PI*2;
const ease=x=>x*x*(3-2*x);
const mix=(a,b,t)=>a+(b-a)*t;
const land=(q,z,lake,field)=>z>.2&&!lake(q.lon,q.lat)&&(field.cell(q).wet??0)<.65;

// Search radially, starting by the staff, rather than pulling liquid through
// a distant shoreline. Ice is not a source of free water.
export function waterSource(q,dir,floor,lake,field){
  for(const r of [0,1.6,3.5,6,9,13]){
    for(let i=0;i<(r?12:1);i++){
      const a=dir+tau*i/12,p=point(q,r*sin(a),r*cos(a));
      const h=floor(p.lon,p.lat);
      if(Number.isFinite(h)&&!land(p,h,lake,field)&&!(field.cell(p).heat<-.1))return {...p,h};
    }
  }
}

// Transient particles share one world-space volume. Coordinates are metres
// relative to its geographic anchor, with absolute elevation in metres.
export function elements(field,floor,fast,lake,random=Math.random){
  let volume=airVolume(),frame=0;
  let anchor,particles=[],sources=[],age=0,residue=0,fireBudget=0;
  const geo=p=>point(anchor,p.x,p.y);
  const xyz=(q,h)=>{const [x,y]=offset(anchor,q);return {x,y,z:h}};
  const rand=()=>random()*2-1;
  const terrain=new Map();
  function bed(p){
    const x=Math.round(p.x*2),y=Math.round(p.y*2),key=x*16384+y;
    if(!terrain.has(key)){
      const q=point(anchor,x*.5,y*.5);
      terrain.set(key,fast(q.lon,q.lat));
    }
    return terrain.get(key);
  }
  function clear(){
    volume=airVolume();frame=0;particles=[];sources=[];terrain.clear();anchor=null;field.flying.length=0;residue=fireBudget=0;
  }
  function spray(c,kind,n,speed,r){
    for(let i=0;i<n;i++){
      const a=random()*tau,d=sqrt(random())*speed;
      particles.push({kind,x:c.x+rand()*.27,y:c.y+rand()*.27,z:c.z+random()*.39,
        u:cos(a)*d,v:sin(a)*d,w:(.12+random())*speed,r:r*(.3+.85*random()),
        age:0,life:.58+random()*1.13});
    }
  }
  function begin(e,focus){
    if(!anchor)anchor={lon:focus.lon,lat:focus.lat};
    const op=e.spell.op,s=sin(e.dir),c=cos(e.dir);
    const home=floor(focus.lon,focus.lat);
    if(!Number.isFinite(home))return false;
    const root=xyz(focus,home),scale=.66+e.level*.19;
    const core={x:root.x+s*1.25+c*1.39,y:root.y+c*1.25-s*1.39,z:home+3.38};
    const target=xyz(e.target,floor(e.target.lon,e.target.lat));
    if(!Number.isFinite(target.z))return false;
    const radius=scale*(op==='rock'?1.03:op==='wind'?1.21:.88);
    const release=ballRelease(op);
    const b=e.ball={op,root,core,target,x:core.x,y:core.y,z:core.z,radius,r:.06,scale,
      u:0,v:0,w:0,age:0,release,dir:e.dir,liquid:[],emitted:0};
    e.release=release;e.duration=ballDuration(op);e.hit=Infinity;e.channel=false;
    if(op==='rock'){
      const q=point(focus,2.65*s+1.5*c,2.65*c-1.5*s);
      const h=floor(q.lon,q.lat);
      if(!Number.isFinite(h)||h<.2||lake(q.lon,q.lat))return false;
      b.rock={mesh:Math.floor(random()*10),angle:random()*tau,radius};
      b.mine=xyz(q,h);field.quarry(q,b.rock);
      spray(b.mine,'dust',95,3,.46);spray(b.mine,'chip',32,4,.1);
    }
    if(op==='water'){
      const q=waterSource(focus,e.dir,(x,y)=>fast(x,y)??floor(x,y),lake,field);
      b.source=q?'surface':'air';
      if(!q)b.radius*=.72+.45*clamp((focus.air?.rh??50)/100,0,1);
      for(let i=0;i<96;i++){
        const a=i*2.39996,d=q?random()*.6:1.7+random()*2.1;
        const start=q?xyz(q,q.h+.1):core;
        const drop={kind:'drop',x:start.x+cos(a)*d,y:start.y+sin(a)*d,z:start.z+(q?random()*.4:rand()*2.1),
          u:0,v:0,w:0,r:.105+random()*.09,age:0,life:8,owner:b,delay:random()*.47};
        b.liquid.push(drop);particles.push(drop);
      }
    }
    if(op==='fire')spray(core,'spark',14,1.9,.06);
    return true;
  }
  function pulse(p,r,spin,jet,blast,life){
    sources.push({x:p.x,y:p.y,z:p.z,ax:0,ay:0,az:1,r,spin,jet,pulse:blast,life,age:0});
    if(sources.length>32)sources.shift();
  }
  function discharge(b){
    // Solve the ballistic launch velocity, then integrate with drag, gravity
    // and external flow. Collisions, not the aim point, determine the hit.
    const dx=b.target.x-b.x,dy=b.target.y-b.y;
    const t=clamp(hypot(dx,dy)/(b.rock?14:18),.65,3.4);
    b.g=b.rock?14:9.81;
    b.u=dx/t;b.v=dy/t;b.w=(b.target.z+b.radius*.58-b.z)/t+b.g*t*.5;
    b.launched=true;
  }
  function impactBall(e,b,impact){
    e.target=geo(b);e.hit=e.age;e.struck=true;
    const q=e.target,h=floor(q.lon,q.lat);
    const wet=lake(q.lon,q.lat)||h<=.2;
    if(wet)e.splash=clamp(.4+Math.abs(b.w)*b.scale*.07,.4,1.45);
    const p={x:b.x,y:b.y,z:(Number.isFinite(h)?h:b.z)+.15};
    if(b.rock){
      if(!wet)field.settle(q,{...b.rock,angle:b.rock.angle+b.age*3});
      spray(p,wet?'drop':'dust',145,6*b.scale,.51);
      if(!wet)spray(p,'chip',67,7,.16);
      pulse(p,3,0,1,7,.55);
    }else if(b.op==='fire'){
      spray(p,wet?'steam':'spark',145,8*b.scale,wet?.54:.085);
      if(!wet)for(let i=0;i<135;i++){
        const f=ignite(random,p,1.42*b.scale);
        f.u*=4;f.v*=4;f.w*=4;particles.push(f);
      }
      pulse(p,2.9,1,5,6,.71);
    }else if(b.op==='water'){
      for(const d of b.liquid){
        const a=random()*tau,k=random()*6+1;
        d.owner=null;d.u=k*cos(a)+b.u*.13;d.v=k*sin(a)+b.v*.13;
        d.w=2+random()*6;d.age=0;d.life=1.75;
      }
      spray(p,'drop',82,6*b.scale,.09);
      pulse(p,2.6,0,.5,4,.48);
    }else{
      pulse(p,3*b.scale,14,7,14,2.5);
      spray(p,'wind',210,5,.08);spray(p,wet?'drop':'dust',110,4,.27);
    }
    impact(e);
  }
  function ballStep(e,dt,air,impact){
    const b=e.ball,op=b.op;
    b.age+=dt;
    const k=Math.min(1,b.age/b.release);
    if(!b.launched){
      const q=ease(k);
      b.r=b.radius*(op==='fire'?.08+.92*ease(clamp((k-.28)*3.3,0,1)):op==='rock'?1:q);
      if(b.rock){
        b.x=mix(b.mine.x,b.core.x,q);b.y=mix(b.mine.y,b.core.y,q);
        b.z=mix(b.mine.z-.51*b.radius,b.core.z,q);
      }
      if(op==='fire'&&k>.31&&!b.flash){
        b.flash=true;spray(b,'spark',85,5,.054);pulse(b,1,0,1,4,.21);
      }
      if(k===1)discharge(b);
    }else{
      const [u,v,w]=volume.sample(b.x,b.y,b.z,air,sources);
      const drag=b.rock?.013:op==='wind'?.19:.09;
      b.u+=(u-b.u)*dt*drag;b.v+=(v-b.v)*dt*drag;b.w+=((w-b.w)*drag-b.g)*dt;
      b.x+=b.u*dt;b.y+=b.v*dt;b.z+=b.w*dt;

      const q=geo(b),z=floor(q.lon,q.lat);
      if(Number.isFinite(z)&&b.z-b.radius*.7<=z){
        impactBall(e,b,impact);return;
      }
      if(b.age>b.release+5){
        e.hit=e.age;e.struck=true;
        for(const drop of b.liquid)drop.owner=null;
        return;
      }
    }
    if(op==='fire'){
      b.emitted+=dt*(b.flash?315:27);
      while(b.emitted>=1){
        b.emitted--;
        const p=ignite(random,b,b.r);
        p.u+=b.u*.22;p.v+=b.v*.22;p.w+=b.w*.22;
        particles.push(p);
      }
    }
    if(op==='water'){
      liquid(b.liquid,b.radius*.63,dt);
      if(b.launched&&random()<.79)spray(b,'drop',1,1.2,.09);
    }
    if(op==='wind'){
      const s=sin(b.dir),c=cos(b.dir);
      sources.push({x:b.x,y:b.y,z:b.z,r:b.r+.12,ax:s,ay:c,az:0,
        spin:18,jet:b.launched?10:0,pulse:-2.1,transient:true});
      for(let i=0;i<6;i++){
        const a=random()*tau,d=(.58+random()*.59)*b.r;
        particles.push({kind:'wind',x:b.x+c*cos(a)*d,y:b.y-s*cos(a)*d,z:b.z+sin(a)*d,
          u:b.u,v:b.v,w:b.w,age:0,life:.45+random()*.44,r:.036+random()*.05});
      }
    }
  }
  function stepParticle(p,t,air){
    p.age+=t;
    if(p.age>=p.life)return false;
    const [x,y,z]=volume.sample(p.x,p.y,p.z,air,sources);
    const kind=p.kind,b=p.owner;
    const gaseous=['wind','flame','steam','smoke','dust'].includes(kind);
    const drag=kind==='wind'?19:gaseous?3.9:kind==='spark'?1.45:.42;
    const a=1-Math.exp(-t*drag);
    if(kind==='flame')burn(p,t,hypot(x,y),clamp((air?.rh??50)/100,0,1));
    if(kind==='wind'){
      p.path??=[];p.path.unshift([p.x,p.y,p.z]);if(p.path.length>6)p.path.pop();
    }
    p.u+=(x-p.u)*a;p.v+=(y-p.v)*a;p.w+=(z-p.w)*a;
    if(b&&b.age<p.delay)return true;
    if(b){
      // Magnetic confinement only until collision. In flight gravity
      // acts equally on the liquid and its centre of mass.
      const k=b.launched?12:7+6*Math.min(1,b.age);
      p.u+=t*(k*k*(b.x-p.x)+1.5*k*(b.u-p.u));
      p.v+=t*(k*k*(b.y-p.y)+1.5*k*(b.v-p.v));
      p.w+=t*(k*k*(b.z-p.z)+1.5*k*(b.w-p.w)-(b.g||0));
    }else if(!gaseous)p.w-=9.81*t;
    else if(kind==='smoke'||kind==='steam')p.w+=4*t;
    p.x+=p.u*t;p.y+=p.v*t;p.z+=p.w*t;
    if(!b&&kind!=='flame'&&kind!=='smoke'&&kind!=='steam'){
      const h=bed(p);
      if(p.z<h){
        if(kind==='drop'||kind==='chip'){
          if(p.bounced)return false;
          p.bounced=true;p.w=Math.abs(p.w)*.29;p.u*=.54;p.v*=.54;
        }
        p.z=h+.03;
      }
    }
    return true;
  }
  function tick(dt,focus,casts,impact){
    if(!anchor)anchor={lat:focus.lat,lon:focus.lon};
    if(hypot(...offset(anchor,focus))>250&&!casts.some(e=>e.ball&&!e.struck)){
      clear();anchor={lat:focus.lat,lon:focus.lon};
    }
    field.flying.length=0;
    if(!particles.length&&!field.fires.length&&!sources.length&&!casts.some(e=>e.ball&&!e.struck)){
      if(frame){frame=0;volume=airVolume()}
      return;
    }
    terrain.clear();
    residue+=dt;
    const t=1/60;
    while(residue>=t){
      residue-=t;age+=t;
      sources=sources.filter(s=>!s.transient&&(s.age+=t)<s.life);
      for(const s of sources){
        s.spin*=Math.exp(-t/s.life);s.jet*=Math.exp(-2*t/s.life);
        s.pulse*=Math.exp(-6*t/s.life);s.r+=t*.68;
        if(s.spin>7&&s.age<s.life*.8){
          spray(s,'wind',3,Math.max(2,s.r),.071);
          if(random()<.45)spray(s,'dust',1,3,.28);
        }
      }
      for(const e of casts)if(e.ball&&!e.struck)ballStep(e,t,focus.air,impact);
      if((frame++%3)===0){
        const center=casts.findLast(e=>e.ball&&!e.struck)?.ball||sources.at(-1)||particles[0];
        if(center)volume.update(3*t,center,focus.air,sources,particles);
      }
      if(field.fires.length){
        fireBudget+=Math.min(field.fires.length*10,410)*t;
        while(fireBudget>=1){
          fireBudget--;
          const [x,y,k]=field.fires[Math.floor(random()*field.fires.length)];
          const f=xyz(point(field.anchor,x,y),0);f.z=bed(f);
          if(!Number.isFinite(f.z))continue;
          const p=ignite(random,f,.64*k+.22);p.heat*=.45+.55*k;
          particles.push(p);
        }
      }
      particles=particles.filter(p=>stepParticle(p,t,focus.air));
      if(particles.length>2100)particles.splice(0,particles.length-2100);
    }
    for(const e of casts){
      const b=e.ball;
      if(b?.rock&&!e.struck)field.flying.push({...geo(b),h:b.z,rock:{...b.rock,angle:b.rock.angle+b.age*3}});
    }
  }
  function wind(q,op,dir,level){
    const h=fast(q.lon,q.lat)??floor(q.lon,q.lat);
    if(!anchor||!Number.isFinite(h))return;
    const p=xyz(q,h+.38);
    if(op==='vortex'||op==='gale'){
      pulse(p,1.7+level*.57,13+level*2,9,-4,4);
      spray(p,'wind',265,5,.075);spray(p,'dust',100,3,.37);
    }else if(op==='clap'||op==='blast')pulse(p,4,0,1,14,.81);
    else{
      pulse(p,2.1,0,11,0,1.2);
      Object.assign(sources.at(-1),{ax:sin(dir),ay:cos(dir),az:.09});
      spray(p,'wind',68,2,.08);
    }
  }
  return {begin,tick,clear,wind,get anchor(){return anchor},get particles(){return particles},
    get sources(){return sources},get age(){return age}};
}
