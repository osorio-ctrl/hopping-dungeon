import {runoff} from '../../../web/magic/runoff.js';
import {project} from '../../../web/water/density.js';
import {entry} from '../../../web/water/basin.js';
import {passage} from './walls.js';
import {wizardVolume} from '../../../web/magic/wizard/volume.js';
import {ballRelease,ballDuration} from './book.js';
import {offset,point} from '../../../web/magic/field.js';
import {clamp} from '../../../web/world.js';
import {traits} from '../../../web/magic/materials.js';
import {liquid,airVolume,sweep} from '../../../web/magic/flow.js';
import {ignite,burn} from '../../../web/magic/combustion.js';

const {sin,cos,sqrt,hypot,PI}=Math,tau=PI*2;
const ease=x=>x*x*(3-2*x);
const mix=(a,b,t)=>a+(b-a)*t;
const land=(q,z,lake,field)=>z>.2&&!lake(q.lon,q.lat)&&(field.cell(q).wet??0)<.65;

// Invert the same 60 Hz drag and gravity steps used in flight. Wind and
// collisions can still change where the projectile actually comes down.
function launchVelocity(dx,dy,dz,duration,drag,gravity){
  const n=Math.round(duration*60),a=1-drag/60;
  const travel=a*(1-a**n)/drag;
  return [dx/travel,dy/travel,(dz+gravity*(n/60-travel)/drag)/travel];
}
const jetDrag=.065;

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
export function elements(field,floor,fast,lake,random=Math.random,solid=fast,storage){
  const water=runoff(field,solid,lake,storage);
  // Draw from nearby standing water before condensing additional liquid.
  function supply(q,m3){
    const collected=water.withdraw(q,m3);
    const sea=collected<m3&&!(field.cell(q).heat<-.1)&&(lake(q.lon,q.lat)||fast(q.lon,q.lat)<=.2);
    const ocean=sea?m3-collected:0;
    if(ocean){water.budget.ocean-=ocean;field.toShore?.(q,-ocean)}
    water.budget.source+=m3-collected-ocean;
    return {collected,ocean};
  }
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
  function precipitation(e,t){
    e.rainFlux=(e.rainFlux||0)+t*48*e.power;
    while(e.rainFlux>=1){
      e.rainFlux--;
      const q=point(e,rand()*10*(e.area||1),rand()*10*(e.area||1)),z=fast(q.lon,q.lat);
      if(Number.isFinite(z))parcel({...xyz(q,z+10+random()*2),u:0,v:0,w:-5,r:.083,frozen:e.op==='snow'},.009*e.power);
    }
  }
  const wizard=wizardVolume();
  let volume=airVolume(),frame=0;
  let anchor,particles=[],sources=[],age=0,residue=0,fireBudget=0;
  const geo=p=>point(anchor,p.x,p.y);
  const xyz=(q,h)=>{const [x,y]=offset(anchor,q);return {x,y,z:h}};
  const rand=()=>random()*2-1;
  const tunnelFloor=(q,h,z)=>passage(field.cuts||[],q,h,z)?.height??h;
  const terrain=new Map();
  function bed(p){
    const x=Math.round(p.x*2),y=Math.round(p.y*2),key=x*16384+y;
    if(!terrain.has(key)){
      const q=point(anchor,x*.5,y*.5);
      terrain.set(key,fast(q.lon,q.lat));
    }
    return field.cuts?.length?tunnelFloor(geo(p),terrain.get(key),p.z):terrain.get(key);
  }
  const solids=new Map();
  function surface(x,y,z){
    const i=Math.round(x*6),j=Math.round(y*6),key=i*65536+j;
    if(!solids.has(key)){
      const q=point(anchor,i/6,j/6);
      solids.set(key,Math.max(solid(q.lon,q.lat),water.at(q)?.level??-Infinity));
    }
    const height=solids.get(key);
    if(field.cuts?.length)return tunnelFloor(point(anchor,x,y),height,z);
    if(field.waveHeight){
      const q=point(anchor,x,y);
      if(height<.2||lake(q.lon,q.lat))return height+field.waveHeight(q);
    }
    return height;
  }
  function trail(e,p){
    const material=traits(e.spell);
    if(e.submerged&&material.water)return;
    const a=e.lastPoint||p,d=hypot(p.x-a.x,p.y-a.y,p.z-a.z);
    if(e.lastPoint&&d<.23)return;
    const steps=Math.min(128,Math.max(1,Math.ceil(d/.38)));
    for(let i=1;i<=steps;i++){
      const b={x:mix(a.x,p.x,i/steps),y:mix(a.y,p.y,i/steps),z:mix(a.z,p.z,i/steps)};
      if(!e.ball)wizard.emit(b,e.spell,e.dir,false,.52,e.area);
      if(material.water){
        const q=geo(b),top=fast(q.lon,q.lat);
        if(top<=b.z+.15&&(!(e.pitch>0||e.target?.air)||b.z-top<3.5)&&!passage(field.cuts||[],q,top,b.z))
          field.soak(q,(1.35+.26*e.level)*(e.area??1),.94);
      }
      if(material.earth)spray(b,'dust',2+e.level,1.1,(.29+.06*e.level)*(e.area??1));
      if(material.fire&&!e.ball)particles.push(ignite(random,b,.43));
    }
    if(material.wind){
      e.startWind??=geo(a);
      e.wake=field.wake(e.startWind,geo(p),e.spell,e.dir,e.level,e.wake,e.area);
    }
    e.lastPoint={x:p.x,y:p.y,z:p.z};
  }
  function flight(e,focus){
    if(e.age<e.release||e.finishedTrail||e.ball||e.jet)return;
    const p=e.spell,op=p.op;
    if(traits(p).water&&focus.body?.swimming&&focus.body.depth>1.15){
      e.submerged=true;
      const k=clamp((e.age-e.release)/Math.max(.01,e.hit-e.release),0,1);
      const [x,y]=offset(focus,e.target);
      field.disturb?.(point(focus,x*k,y*k),Math.max(0,k-(e.submergedProgress||0))*.4*e.level,
        6*sin(e.dir),6*cos(e.dir),0,focus.body.depth-1);
      e.submergedProgress=k;
      return;
    }
    const target=xyz(e.target,e.target.h??fast(e.target.lon,e.target.lat)+.36);
    if(!Number.isFinite(target.z))return;
    const meteor=!e.target.air&&!e.wall&&['meteor','star','asteroid','doom','comet','shower','thunder'].includes(op);
    const from=e.origin||e.orb||focus;
    const start=e.departure??=meteor?
      {x:target.x-sin(e.dir)*3,y:target.y-cos(e.dir)*3,z:target.z+13}:
      xyz(from,from.h??fast(from.lon,from.lat)+2.5);
    if(!Number.isFinite(start.z)){delete e.departure;return}
    const u=clamp((e.age-e.release)/(e.hit-e.release),0,1);
    const arc=e.target.air||meteor||p.family==='storm'||p.family==='light'||op==='healray'?0:['void','lava','stone'].includes(p.family)?3.2:1.3;
    if(!e.lastPoint)trail(e,start);
    trail(e,{x:mix(start.x,target.x,u),y:mix(start.y,target.y,u),
      z:mix(start.z,target.z,u)+sin(PI*u)*arc});
    e.finishedTrail=u>=1;
  }
  function branches(e){
    if(!e.shots?.length||e.age-e.hit>1.45)return;
    const start=xyz(e.target,fast(e.target.lon,e.target.lat)+.36);
    if(!Number.isFinite(start.z))return;
    const u=clamp((e.age-e.hit)*1.2,0,1);
    for(const shot of e.shots){
      if(shot.done||shot.q===e.target)continue;
      const dest=xyz(shot.q,fast(shot.q.lon,shot.q.lat)+.42);
      if(!Number.isFinite(dest.z)||hypot(dest.x-start.x,dest.y-start.y)<.2)continue;
      shot.dir=e.dir;
      shot.lastPoint??=start;
      trail(shot,{x:mix(start.x,dest.x,u),y:mix(start.y,dest.y,u),z:mix(start.z,dest.z,u)+sin(u*PI)*2});
      shot.done=u===1;
    }
  }
  function fountain(e,t){
    const c=xyz(e,(water.at(e)?.level??fast(e.lon,e.lat))+.35);
    if(!Number.isFinite(c.z))return;
    e.flux=(e.flux||0)+t*85*e.power;
    while(e.flux>=1){
      e.flux--;
      const a=random()*tau,r=e.swirl?1.3:.12;
      parcel({x:c.x+r*cos(a),y:c.y+r*sin(a),z:c.z,
        u:rand()*1.6-(e.swirl?sin(a)*4:0),v:rand()*1.6+(e.swirl?cos(a)*4:0),
        w:(10+5*random())*e.power,r:.09+random()*.1,life:8},.029*e.power);
    }
  }
  function nozzle(e,focus,t,impact){
    const from=e.origin||e.orb||focus,aim=e.aim;
    const p=xyz(from,from.h??fast(from.lon,from.lat)+2.5);
    const target=xyz(aim,aim.h??fast(aim.lon,aim.lat));
    if(!Number.isFinite(p.z+target.z))return;
    const depth=focus.body?.swimming?focus.body.depth||0:0;
    if(depth>1.15){
      const rate=3.2*e.level*(e.area??1),start=point(focus,sin(e.dir)*.8,cos(e.dir)*.8);
      field.disturb?.(start,rate*t,9*sin(e.dir),9*cos(e.dir),.3,depth-1);
      e.submerged=true;
      if(!e.struck){
        e.struck=true;e.hit=e.age;
        e.target=point(focus,3*sin(e.dir),3*cos(e.dir));impact(e);
      }
      return;
    }
    e.submerged=false;
    const dx=target.x-p.x,dy=target.y-p.y;

    const flight=clamp(hypot(dx,dy)/(16+3*e.level),.25,3.25);
    const [u,v,w]=Number.isFinite(e.pitch)?velocity(e.dir,e.pitch,18+3*e.level):
      launchVelocity(dx,dy,target.z-p.z,flight,60*(1-Math.exp(-jetDrag/60)),9.81);
    // Keep the volumetric rate independent of the number of parcels.
    const rate=90+15*e.level;
    const amount=.024*e.level*(e.area??1)**2*(130+55*e.level)/rate;
    e.flux=(e.flux||0)+rate*t;
    if(e.flux>=1)supply(focus,Math.floor(e.flux)*amount);
    while(e.flux>=1){
      e.flux--;
      const d=(.055+.024*e.level)*(e.area??1);
      parcel({...p,jet:e,x:p.x+rand()*d,y:p.y+rand()*d,
        u:u+rand()*.48,v:v+rand()*.48,
        w:w+rand()*.38,
        life:flight+6,r:(.115+.022*e.level+random()*.038)*(e.area??1)},amount,false);
    }
  }
  function jetHit(p,impact){
    const e=p.jet,q=geo(p);
    if(!e.wall)field.soak(q,1.55*(e.area??1),.94);
    if(!e.struck){
      if(wizard.active)wizard.emit(p,e.spell,e.dir,true,1,e.area);
      e.target=e.wall||q;e.struck=true;e.hit=e.age;
      if(lake(q.lon,q.lat)||bed(p)<=.2)e.splash=.68+.22*e.level;
      impact(e);
    }
    if(!e.nextWave||age>e.nextWave){
      if(lake(q.lon,q.lat)||bed(p)<=.2)e.wave={target:q,age:0,hit:0,splash:.68+.22*e.level};
      e.nextWave=age+.48;
    }

  }
  function clear(restore=true){
    if(restore)water.clear();else for(const p of particles)settle(p);
    wizard.clear();volume=airVolume();frame=0;particles=[];sources=[];terrain.clear();anchor=null;field.flying.length=0;residue=fireBudget=0;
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
    const root=xyz(focus,home),scale=(.66+e.level*.19)*(e.area??1);
    const start=e.orb&&xyz(e.orb,e.orb.h);
    const core=e.launchPoint?xyz(e.launchPoint,e.launchPoint.h):start||{x:root.x+s*1.25+c*1.39,y:root.y+c*1.25-s*1.39,z:home+3.38};
    const target=xyz(e.target,e.target.h??floor(e.target.lon,e.target.lat));
    if(!Number.isFinite(target.z))return false;
    const radius=scale*(op==='rock'?1.03:op==='wind'?1.21:.88);
    const release=ballRelease(op);
    const initial=start||core;
    const b=e.ball={pitch:e.pitch,speed:22+e.level*3,op,root,core,initial,target,x:initial.x,y:initial.y,z:initial.z,radius,r:.06,scale,
      u:0,v:0,w:0,age:0,release,dir:e.dir,liquid:[],emitted:0};
    e.release=release;e.duration=ballDuration(op);e.hit=Infinity;e.channel=false;
    if(op==='rock'){
      if(e.wall){
        b.rock={mesh:Math.floor(random()*10),angle:random()*tau,radius};
        b.mine={...root,z:home+.4};
        return true;
      }
      const q=point(focus,2.65*s+1.5*c,2.65*c-1.5*s);
      const h=floor(q.lon,q.lat);
      if(!Number.isFinite(h)||h<.2||lake(q.lon,q.lat))return false;
      b.rock={mesh:Math.floor(random()*10),angle:random()*tau,radius};
      b.mine=xyz(q,h);b.undo=field.quarry(q,b.rock);
      spray(b.mine,'dust',95,3,.46);spray(b.mine,'chip',32,4,.1);
    }
    if(op==='water'&&focus.body?.swimming&&focus.body.depth>1.15){
      b.depth=focus.body.depth-1;e.submerged=true;
      b.x=root.x;b.y=root.y;b.z=home-b.depth;
      b.source='immersed';
      return true;
    }
    if(op==='water'){
      const q=water.nearest(focus,13)??waterSource(focus,e.dir,(x,y)=>fast(x,y)??floor(x,y),lake,field);
      b.source=q?'surface':'air';
      if(!q)b.radius*=.72+.45*clamp((focus.air?.rh??50)/100,0,1);
      b.m3=4*PI/3*b.radius**3;
      b.drawPoint=q;
      if(q){
        const s=supply(q,b.m3);b.drawn=s.collected;b.ocean=s.ocean;
      }else{b.drawn=b.ocean=0;water.budget.source+=b.m3}
      for(let i=0;i<96;i++){
        const a=i*2.39996,d=q?random()*.6:1.7+random()*2.1;
        const start=q?xyz(q,q.h+.1):core;
        const drop={kind:'drop',x:start.x+cos(a)*d,y:start.y+sin(a)*d,z:start.z+(q?random()*.4:rand()*2.1),
          u:0,v:0,w:0,r:.105+random()*.09,age:0,life:8,m3:b.m3/96,owner:b,delay:random()*.47};
        b.liquid.push(drop);particles.push(drop);
      }
    }
    if(op==='fire')spray(initial,'spark',14,1.9,.06);
    return true;
  }
  function pulse(p,r,spin,jet,blast,life){
    sources.push({x:p.x,y:p.y,z:p.z,ax:0,ay:0,az:1,r,spin,jet,pulse:blast,life,age:0});
    if(sources.length>32)sources.shift();
  }
  function cancel(e){
    const b=e.ball;
    if(!b||b.launched)return;
    b.undo?.();
    if(b.drawn)water.deposit(b.drawPoint,b.drawn);
    if(b.ocean){water.budget.ocean+=b.ocean;field.toShore?.(b.drawPoint,b.ocean)}
    if(b.m3)water.budget.source-=b.m3-b.drawn-b.ocean;
    particles=particles.filter(p=>p.owner!==b);
    if(b.rock)field.flying.length=0;
  }
  function velocity(dir,pitch,speed){
    const flat=cos(pitch)*speed;
    return [sin(dir)*flat,cos(dir)*flat,sin(pitch)*speed];
  }
  function discharge(b){
    // Solve the ballistic launch velocity, then integrate with drag, gravity
    // and external flow. Collisions, not the aim point, determine the hit.
    const dx=b.target.x-b.x,dy=b.target.y-b.y;
    const t=clamp(hypot(dx,dy)/(b.rock?14:18),.65,3.4);
    b.g=b.rock?14:9.81;
    b.drag=b.rock?.013:b.op==='wind'?.19:.09;
    [b.u,b.v,b.w]=Number.isFinite(b.pitch)?velocity(b.dir,b.pitch,b.speed):launchVelocity(dx,dy,b.target.z+b.radius*.7-b.z,t,b.drag,b.g);
    b.launched=true;b.undo=null;
  }
  function impactBall(e,b,impact){
    if(b.op!=='water'||wizard.active)wizard.emit(b,e.spell,e.dir,true,1,e.area);
    e.target=e.wall||b.airHit||geo(b);e.hit=e.age;e.struck=true;
    const q=e.target,h=q.h??floor(q.lon,q.lat);
    const wet=!q.air&&(lake(q.lon,q.lat)||h<=.2||!!water.at(q));
    if(wet)displace(q,4*PI/3*b.radius**3,Math.max(0,-b.w));
    if(wet)e.splash=clamp(.4+Math.abs(b.w)*b.scale*.07,.4,1.45);
    const p={x:b.x,y:b.y,z:(Number.isFinite(h)?h:b.z)+.15};
    if(b.rock||b.op==='wind')field.hitStones?.(q,b);
    if(b.rock){
      const angle=b.rock.angle+b.age*3;
      if(!wet&&!e.wall&&!q.air)field.settle(q,{...b.rock,angle,motion:{
        lon:q.lon,lat:q.lat,z:b.z,u:b.u*.22,v:b.v*.22,w:Math.max(0,-b.w*.2),
        r:b.rock.radius,angle,sleep:0,moved:true}});
      if(!wet)spray(p,'dust',145,6*b.scale,.51);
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
        // Confinement ends here. Preserve the incident momentum and
        // let each particle resolve the actual terrain normal in sweep().
        d.owner=null;d.wall=!!e.wall;d.age=0;d.life=6;
      }

      pulse(p,2.6,0,.5,4,.48);
    }else{
      pulse(p,3*b.scale,14,7,14,2.5);
      spray(p,'wind',210,5,.08);if(!wet)spray(p,'dust',110,4,.27);
    }
    impact(e);
  }
  function ballStep(e,dt,air,impact){
    const b=e.ball,op=b.op;
    b.age+=dt;
    if(b.source==='immersed'){
      if(b.age<b.release)return;
      b.launched=true;
      const u=sin(e.dir),v=cos(e.dir),speed=16*Math.exp(-1.9*(b.age-b.release));
      b.x+=u*dt*speed;b.y+=v*dt*speed;
      const q=geo(b);
      field.disturb?.(q,dt*2.7*e.level,u*speed,v*speed,0,b.depth);
      if(speed<3||!(lake(q.lon,q.lat)||bed(b)<.2)){
        e.target=q;e.hit=e.age;e.struck=true;impact(e);
      }
      return;
    }
    const k=Math.min(1,b.age/b.release);
    if(!b.launched){
      const q=ease(k);
      b.r=b.radius*(op==='fire'?.08+.92*ease(clamp((k-.28)*3.3,0,1)):op==='rock'?1:q);
      if(e.orb&&!b.rock)b.r=Math.max(b.r,Math.min(.47,b.radius));
      if(b.rock){
        b.x=mix(b.mine.x,b.core.x,q);b.y=mix(b.mine.y,b.core.y,q);
        b.z=mix(b.mine.z-.51*b.radius,b.core.z,q);
      }else if(e.launchPoint){
        b.x=mix(b.initial.x,b.core.x,q);b.y=mix(b.initial.y,b.core.y,q);
        b.z=mix(b.initial.z,b.core.z,q);
      }
      if(op==='fire'&&k>.31&&!b.flash){
        b.flash=true;spray(b,'spark',85,5,.054);pulse(b,1,0,1,4,.21);
      }
      if(k===1)discharge(b);
    }else{
      const [u,v,w]=volume.sample(b.x,b.y,b.z,air,sources);
      const drag=b.drag;
      b.u+=(u-b.u)*dt*drag;b.v+=(v-b.v)*dt*drag;b.w+=((w-b.w)*drag-b.g)*dt;
      b.x+=b.u*dt;b.y+=b.v*dt;b.z+=b.w*dt;

      trail(e,b);
      const q=geo(b),top=field.cuts?.length?solid(q.lon,q.lat):floor(q.lon,q.lat);
      const z=Math.max(tunnelFloor(q,top,b.z),water.at(q)?.level??-Infinity);
      if(field.hitAnimal?.(q,b,dt)||field.hitWood?.(q,b)){
        if(!Number.isFinite(z)||b.z>z+b.radius+.35)b.airHit={...q,h:b.z,air:true};
        e.wall=null;impactBall(e,b,impact);return;
      }
      if(e.wall&&((b.target.x-b.x)*sin(e.dir)+(b.target.y-b.y)*cos(e.dir))<=.03){
        impactBall(e,b,impact);return;
      }
      if(Number.isFinite(z)&&b.z-b.radius*.7<=z){
        if(!e.wall){
          // A gust can push the ball into an unplanned side face.
          const at=(dx,dy)=>{const p=point(q,dx,dy);return fast(p.lon,p.lat)};
          const slope=hypot(at(.4,0)-at(-.4,0),at(0,.4)-at(0,-.4))/.8;
          if(slope>1.15)e.wall={...q,h:b.z,wall:true,base:b.root.z};
          else if(z<top)e.wall={...q,h:z,wall:true,base:z,interior:true};
        }
        impactBall(e,b,impact);return;
      }
      if(b.age>b.release+5){
        e.hit=e.age;e.struck=true;
        for(const drop of b.liquid)drop.owner=null;
        return;
      }
    }
    if(frame%2===0&&b.r>.12&&op!=='water')wizard.emit(b,e.spell,e.dir,false,b.launched?1:.45,e.area);
    if(op==='rock'&&!b.launched)trail(e,b);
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
  function slide(p,t,wx,wy){
    const sample=(x,y)=>surface(x,y,p.z),{x,y}=p;
    const z=sample(x,y),sx=(sample(x-.25,y)-sample(x+.25,y))*2;
    const sy=(sample(x,y-.25)-sample(x,y+.25))*2;
    const g=9.81/(1+sx*sx+sy*sy);
    p.sliding=false;
    if(!Number.isFinite(z+g)||p.age>3||hypot(sx,sy)<.055)return false;
    const u=(p.u+(g*sx+wx*.06)*t)*.995,v=(p.v+(g*sy+wy*.06)*t)*.995;
    const nx=x+t*u,ny=y+t*v,h=sample(nx,ny);
    if(!Number.isFinite(h)||h-z>.22||z-h>.34)return false;
    const q=point(anchor,nx,ny);
    if(water.at(q)?.depth>.015||h<.2||lake(q.lon,q.lat))return false;
    p.x=nx;p.y=ny;p.u=u;p.v=v;p.z=h+.48*p.r;p.w=(h-z)/t;p.sliding=true;
    if(frame%6===0)field.soak(q,.49,.82);
    return true;
  }
  function stepParticle(p,t,air,impact){
    p.age+=t;
    if(p.age>=p.life){
      if(!p.m3)return false;
      // Never delete airborne mass on a visual lifetime limit.
      p.life+=2;
    }
    const [x,y,z]=volume.sample(p.x,p.y,p.z,air,sources);
    const kind=p.kind,b=p.owner;
    const gaseous=['wind','flame','steam','smoke','dust'].includes(kind);
    const drag=p.jet&&!p.bounces?jetDrag:kind==='wind'?19:gaseous?3.9:kind==='spark'?1.45:.42;
    const a=1-Math.exp(-t*drag);
    if(!b&&(!p.jet||p.bounces))wizard.mix(p);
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
    if(kind==='drop'&&!b){
      if(p.sliding&&slide(p,t,x,y))return true;
      const incoming=p.w;
      const touch=sweep(p,t,(x,y)=>surface(x,y,p.z));
      if(p.jet&&!p.jet.wall&&!p.bounces&&bed(p)<=p.z+.15)field.soak(geo(p),(1.15+.21*p.jet.level)*(p.jet.area??1),.83);
      if(touch){
        if(p.jet)jetHit(p,impact);
        else if(!p.wall){
          const q=geo(p);
          if(Math.abs(fast(q.lon,q.lat)-p.z)<.35)field.soak(q,1.2,.53);
        }
        const q=geo(p),pool=water.at(q),sea=lake(q.lon,q.lat)||fast(q.lon,q.lat)<.2;
        if(p.m3&&(sea||pool?.depth>0)&&!p.wall){
          field.disturb?.(q,p.m3,p.u,p.v,incoming);
          settle(p);return false;
        }
        if(p.m3&&!p.frozen&&!p.wall&&!pool&&p.bounces<3&&p.w<1.1&&hypot(p.u,p.v)>.75&&p.age<3&&hypot(surface(p.x+.25,p.y,p.z)-surface(p.x-.25,p.y,p.z),surface(p.x,p.y+.25,p.z)-surface(p.x,p.y-.25,p.z))>.03){
          p.sliding=true;p.w=0;return true;
        }
        if(p.bounces>=3||hypot(p.u,p.v,p.w)<.65||p.m3&&pool){
          settle(p);return false;
        }
        p.r*=.77;
      }
      return true;
    }
    p.x+=p.u*t;p.y+=p.v*t;p.z+=p.w*t;
    if(!b&&kind!=='flame'&&kind!=='smoke'&&kind!=='steam'){
      const h=bed(p);
      if(p.z<h){
        if(kind==='chip'){
          if(p.bounced)return false;
          p.bounced=true;p.w=Math.abs(p.w)*.29;p.u*=.54;p.v*=.54;
        }
        p.z=h+.03;
      }
    }
    return true;
  }
  function tick(dt,focus,casts,impact,orbit){
    if(!anchor)anchor={lat:focus.lat,lon:focus.lon};
    if(hypot(...offset(anchor,focus))>250&&!casts.some(e=>e.ball&&!e.struck)){
      clear(false);anchor={lat:focus.lat,lon:focus.lon};
    }
    water.tick(dt,focus,spill,(q,z)=>spray(xyz(q,z),'steam',2,1,.17));
    field.flying.length=0;
    for(const e of casts){flight(e,focus);branches(e)}
    const fountains=field.sources.filter(s=>!s.trail&&s.age<2.4&&(s.op==='geyser'||s.op==='waterspout'));
    const rain=field.sources.filter(s=>!s.trail&&s.rain);
    const jets=casts.filter(e=>e.jet&&e.emitting);
    for(const e of casts)if(e.struck&&!e.submerged&&!e.ball&&!e.jet&&!e.burst){
      e.burst=true;
      wizard.emit(xyz(e.target,e.target.h??fast(e.target.lon,e.target.lat)+.35),e.spell,e.dir,true,1,e.area);
    }
    if(!rain.length&&!orbit?.q&&!wizard.active&&!fountains.length&&!jets.length&&!particles.length&&!field.fires.length&&!sources.length&&!casts.some(e=>e.ball&&!e.struck)){
      if(frame){frame=0;volume=airVolume()}
      return;
    }
    terrain.clear();solids.clear();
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
      for(const e of jets)nozzle(e,focus,t,impact);
      for(const e of fountains)fountain(e,t);
      for(const e of rain)precipitation(e,t);
      if(particles.length)project(particles,t,.34,particles.length>300?1:2);
      if(frame%2===0){

        if(orbit?.q&&orbit.spell.op!=='water'&&orbit.spell.op!=='current'){
          const p=xyz(orbit.q,orbit.q.h);
          p.u=Math.cos(orbit.angle)*4;p.v=-Math.sin(orbit.angle)*4;
          wizard.emit(p,orbit.spell,orbit.angle,false,Math.min(.24,orbit.age*.7),.68);
        }
        wizard.step((x,y,z)=>volume.sample(x,y,z,focus.air,sources),(x,y,z)=>bed({x,y,z}));
      }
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
      const [ax,ay]=offset(focus,anchor);
      // New spray spawned on contact enters the next substep.
      const count=particles.length;
      let write=0;
      for(let i=0;i<count;i++){
        const p=particles[i];
        const air=focus.enchanted&&focus.windAt?focus.windAt(p.x+ax,p.y+ay):focus.air;
        if(stepParticle(p,t,air,impact))particles[write++]=p;
      }
      for(let i=count;i<particles.length;i++)particles[write++]=particles[i];
      particles.length=write;
      if(particles.length>2100){
        let n=0,excess=particles.length-2100;
        for(const p of particles){
          if(excess&&!p.owner){settle(p);excess--}
          else particles[n++]=p;
        }
        particles.length=n;
      }
    }
    for(const e of casts){
      const b=e.ball;
      if(b?.rock&&!e.struck)field.flying.push({...geo(b),h:b.z,rock:{...b.rock,angle:b.rock.angle+b.age*3}});
    }
  }
  function wind(q,op,dir,level,area=1){
    const h=q.h??fast(q.lon,q.lat)??floor(q.lon,q.lat);
    if(!anchor||!Number.isFinite(h))return;
    const p=xyz(q,h+.38);
    if(op==='vortex'||op==='gale'){
      pulse(p,(1.7+level*.57)*area,13+level*2,9,-4,4);
      spray(p,'wind',265,5,.075);spray(p,'dust',100,3,.37);
    }else if(op==='clap'||op==='blast')pulse(p,4*area,0,1,14,.81);
    else{
      pulse(p,2.1*area,0,11,0,1.2);
      Object.assign(sources.at(-1),{ax:sin(dir),ay:cos(dir),az:.09});
      spray(p,'wind',68,2,.08);
    }
  }
  return {begin,tick,clear,cancel,wind,wizard,water,displace,get anchor(){return anchor},get particles(){return particles},
    get sources(){return sources},get age(){return age}};
}
