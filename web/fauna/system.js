import {nestView} from './nest-view.js';
import {denView} from './den-view.js';
import {contact} from '../combat/injury.js';
import {strike} from './physics.js';
import {chartDepth} from '../anywater/depth.js';
import {canSpawn,spawnHeight} from './ranges.js';
import {contacts,hitAnimal,opacity} from './physics.js';
import {populate,openingGroup} from './population.js';
import {archive} from './archive.js';
import {migrateCell,cellAt,vicinity,shift,delta,distance,seedCell,simulate,maturity} from './ecology.js';
import {renderer} from './render.js';
import {species} from './species.js';
import {sample} from '../world.js';
import {surfaceHeight} from '../grass/horizon.js';

const modes={graze:'herbívoro',mixed:'omnívoro',hunt:'carnívoro',plankton:'planctívoro'};
export function wildlife(C,scene,mobile,data,flora,lakes,field,scree,look,exact){
  const info={storage:'sesión',cells:0,population:0,models:0,submitted:0,errors:0};
  const dens=field.dens;
  denView(C,scene,dens);
  const nests=nestView(C,scene);
  const openings=scene.digTracks=Array.from({length:3},()=>new C.Cartesian4());
  const walker=scene.walker=new C.Cartesian4();
  const tracks=scene.herdTracks=Array.from({length:8},()=>new C.Cartesian4());
  const ledger=archive(info),view=renderer(C,scene,mobile,info);
  const active=new Map(),point=new C.Cartographic(),visual=new Map();
  const journal=document.getElementById('wildlife'),log=document.getElementById('wildlifeLog');
  let anchor,waiting,sequence=0,loadTime=0,last=0,lastSaved=0,nextList=0,actors=[],visible=[],cells=[],utc;
  field.hitAnimal=(q,b,dt)=>field.hitSpirit?.(q,b,dt)||hitAnimal(actors,q,b,dt,utc,ground)||!!scene.boss?.hit?.({...q,z:b.z},b.radius,b.rock?.9:.45,[b.u*dt,b.v*dt,b.w*dt]);
  field.blast=(q,r,power,dir,source)=>{
    if(!Number.isFinite(q.z))return;
    field.blastSpirit?.(q,r,power);
    if(source!==scene.boss)scene.boss?.hit?.(q,r,power);
    for(const a of actors){
      const s=species[a.kind];
      if(a.dead||s.body==='fungus'||distance(q,a)>r+s.size*2.6)continue;
      const hit=contact(a,q,r);
      if(hit)strike(a,Math.sin(dir)*6,Math.cos(dir)*6,2,power,utc,hit);
    }
  };
  field.hitStones=(q,b)=>scree.hit(q,b.z,b.radius,b.u,b.v,b.w);
  const save=()=>ledger.save(cells);
  window.addEventListener('pagehide',save);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
  function ground(p){
    point.longitude=p.lon*Math.PI/180;point.latitude=p.lat*Math.PI/180;
    let h=surfaceHeight(C,scene.globe,point,false);
    if(!Number.isFinite(h))return;
    h+=field.delta(p);
    const lake=lakes.contains(p.lon,p.lat);
    const water=lake||h<.2,depth=water?scene.waterDepth(p,lake):0;
    // Coastal shallows are narrower than a chart pixel.
    const chart=water&&!lake&&depth>12?chartDepth(data,p):0;
    return {h,water,lake,depth,metres:chart>0?chart:depth};
  }
  function localGround(p){
    const g=ground(p);
    if(!g)return;
    // Far offshore, the animal's support is chart depth, never a
    // triangle pick on the zero-height surface tile above the animal.
    if(g.water&&!g.lake&&g.depth>35&&!field.edits.length)return g;
    const h=exact(p.lon,p.lat);
    if(Number.isFinite(h)){
      g.h=h;g.water=g.lake||h<.2;
      if(g.water&&!g.depth)g.metres=g.depth=scene.waterDepth(p,g.lake);
    }
    return g;
  }
  function visibility(p,g,s){
    const eye=scene.camera.positionCartographic;
    const origin={lon:eye.longitude*180/Math.PI,lat:eye.latitude*180/Math.PI};
    const {dx,dy,d}=delta(origin,p);
    const z=g.h+(s.water?-(scene.diveDepth||0):s.size*1.12);
    const center=C.Cartesian3.fromDegrees(p.lon,p.lat,z);
    const xy=C.SceneTransforms.worldToWindowCoordinates(scene,center);
    if(!xy)return -1000;
    const x=xy.x/scene.canvas.clientWidth,y=xy.y/scene.canvas.clientHeight;
    let score=10-Math.abs(Math.abs(x-.5)-.23)*15-Math.abs(y-.5)*12-d*.09;
    if(x<.07||x>.93||y<.1||y>.88)score-=80;
    for(let i=1;i<9;i++){
      const t=i/9,q=shift(origin,dx*t,dy*t),h=exact(q.lon,q.lat);
      if(!(s.water&&h<.2)&&scree.top(q.lon,q.lat,h)>eye.height+(z-eye.height)*t-.18)return score-50;
    }
    return score;
  }
  let batch=0,opening=true,loadedAt;
  function begin(observer,t){
    const key=cellAt(observer.lon,observer.lat).key;
    if(anchor===key)return;
    anchor=key;loadTime=t;
    const area=vicinity(observer),pending=area.filter(c=>!active.has(c.key));
    const keep=new Set(area.map(c=>c.key));
    const ticket=++sequence;
    if(cells.length)save();
    for(const [key] of active)if(!keep.has(key))active.delete(key);
    cells=[...active.values()];waiting=null;
    for(const [id,a] of visual)if(distance(observer,a)>510)visual.delete(id);
    ledger.read(pending).then(known=>{if(sequence===ticket)waiting={known,pending};});
  }
  function fill(t,observer,first){
    if(!waiting||!flora.lookup)return;
    const {pending,known}=waiting;
    for(let n=0;n<3&&pending.length;n++){
      const p=pending.shift();
      let record=known.get(p.key);
      if(record)migrateCell(record);
      if(!record){
        const g=ground(p),base=sample(data,p.lon,p.lat);
        if(!g&&t-loadTime<2500){pending.push(p);continue;}
        const env=flora.lookup(p.lon,p.lat);
        record=seedCell(p,env,g?.h??Math.max(0,base.height),-base.height,g?.lake,utc);
        // Each site is seeded once, before entering the draw radius. Reject
        // misplaced groups on islands/coasts, without moving them to the player.
        record.animals=record.animals.filter(a=>{
          const s=species[a.kind],floor=ground(a);
          if(floor)a.z=floor.h;
          if(!s.water)return !floor||!floor.water;
          if(!floor?.water||!canSpawn(s,a,floor))return false;
          a.alt=spawnHeight(s,floor,a.variation);a.depthReady=true;
          return true;
        });
      }
      const base=sample(data,p.lon,p.lat);
      const fallback=ground(p)??{h:Math.max(0,base.height),water:base.height<=0,depth:Math.max(0,-base.height)};
      populate(record,p,flora.lookup,q=>ground(q)??fallback,-base.height,utc);
      if(first&&opening&&p.key===anchor){
        openingGroup(record,observer,flora.lookup,localGround,utc,visibility);
        opening=false;loadedAt=t;
      }
      active.set(p.key,record);
    }
    cells=[...active.values()];
    if(!pending.length)waiting=null;
  }
  function describe(observer){
    const closest=new Map();
    for(const a of actors){
      const s=species[a.kind],d=Math.hypot(distance(a,observer),a.alt+(scene.diveDepth||0));
      if(d>240||a.dead||!s.water)continue;
      const key=a.kind;
      let record=closest.get(key);
      if(!record)closest.set(key,record={s,d:Infinity,count:0});
      record.count++;
      if(d<record.d){record.a=a;record.d=d;}
    }
    const ordered=[...closest.values()].sort((a,b)=>a.d-b.d);
    const fragment=document.createDocumentFragment();
    for(const {s,d,a,count} of ordered){
      const b=document.createElement('button');
      b.type='button';
      b.textContent=s.name+' × '+count+' · '+Math.round(d)+' m';
      const tag=document.createElement('small');
      tag.textContent=(s.body==='vampire'?'detritívoro':modes[s.diet])+' · '+a.action+(a.due?' · en gestación':maturity(a,utc)<1?' · cría':'');
      b.append(tag);
      b.onclick=()=>look(a);
      fragment.append(b);
    }
    if(!ordered.length)fragment.append('Busca animales en el mar o cerca de la costa.');
    log.replaceChildren(fragment);
  }
  function tick(observer,floor,t,date,beam,player,first,dt=.016){
    utc=date;
    for(const v of tracks)v.w=0;
    walker.w=0;
    if(!player.dead&&!player.deck&&!player.map&&!player.free&&Number.isFinite(player.walkZ)){
      const q=delta(observer,player);
      C.Cartesian4.fromElements(q.dx,q.dy,player.walkZ+(player.body?.lift||0)+.44,1.32,walker);
    }
    for(const v of openings)v.w=0;
    if(observer.range>740||!Number.isFinite(floor)){
      dens.clear();nests.clear();view.hide();actors=[];visible=[];
      if(anchor){save();active.clear();cells=[];sequence++;anchor=waiting=null;visual.clear();}
      if(journal.open)describe(observer);
      return true;
    }
    if(first&&anchor!==cellAt(observer.lon,observer.lat).key){
      opening=true;loadedAt=undefined;
    }
    begin(observer,t);
    fill(t,observer,first);
    const elapsed=Math.min(.28,(t-last)*.001);
    if(first||elapsed>=(mobile?.14:.10)){
      last=t;
      // Detached cameras do not scare animals. Keep a local spatial index
      // around the observer but only flee from the physical player.
      if(!first&&!scene.boss?.frozen&&elapsed>0)simulate(cells,observer,utc,elapsed,ground,player,batch++,observer.windAt,flora.trunks,flora.candidates);
      for(const a of actors)if(a.dispersed)visual.delete(a.id);
      actors=cells.flatMap(c=>c.animals);
      if(!first&&!scene.boss?.frozen&&elapsed>0)dens.tick(actors,observer,scene.diveDepth||0,elapsed,localGround);
      nests.update(cells,observer,floor);
      info.cells=cells.length;info.population=actors.length;
      if(t-lastSaved>12000){save();lastSaved=t;}
    }
    if(!first&&!scene.boss?.frozen)contacts(actors,observer,player,dt,utc,ground,field,scree.bodies,flora.trunks);
    let slot=0;
    for(const d of dens.active.values())if(!d.wet&&d.layers){
      const p=delta(observer,d);
      C.Cartesian4.fromElements(p.dx,p.dy,d.base,d.cell*4.5,openings[slot++]);
    }
    const render=[],near=[];
    for(const a of actors){
      const s=species[a.kind],d=distance(observer,a);
      if(!opacity(a)||d>332||s.small&&d>(mobile?104:136))continue;
      let v=visual.get(a.id);
      if(!v||v.kind!==a.kind){
        v={...a,stamp:t,next:0,angle:a.heading};
        visual.set(a.id,v);
      }
      const dt=scene.boss?.frozen?0:Math.min(.25,(t-v.stamp)*.001),blend=1-Math.exp(-dt*13);
      v.hatch=a.hatch;v.nestling=a.nestling;v.den=a.den;v.perched=a.perched;v.actor=a;v.attack=a.attack;v.stamp=t;
      const step=delta(v,a);
      if(v.den||step.d>13){v.lon=a.lon;v.lat=a.lat;}
      else Object.assign(v,shift(v,step.dx*blend,step.dy*blend));
      v.heading+=Math.atan2(Math.sin(a.heading-v.heading),Math.cos(a.heading-v.heading))*blend;
      v.alt+=(a.alt-v.alt)*blend;
      if((s.body==='bird'||a.nestling)&&Number.isFinite(a.z)){
        const z=a.z+a.alt;
        v.flyZ=v.flyZ==null||step.d>13?z:v.flyZ+(z-v.flyZ)*blend;
      }
      v.pitch=(v.pitch||0)+((a.pitch||0)-(v.pitch||0))*blend;v.ragdoll=a.ragdoll;v.fade=opacity(a)*(a.hatch?.fade??1);v.burning=a.burning||0;
      v.dry=a.dry;v.airspeed=a.airspeed;v.flight=a.flight;v.afloat=a.afloat;
      v.drift=a.drift;v.action=a.action;v.biting=a.biting;v.flowX=a.flowX;v.flowY=a.flowY;v.turn=a.turn;v.speed=a.speed;v.dead=a.dead;v.mass=a.mass;
      if(t>v.next||step.d>(d<50?.12:2.5)){
        v.next=t+(d<36?90:365)+a.variation*50;
        const g=d<42?localGround(v):ground(v);
        v.g=g;
        if(!g)continue;
        if(s.id==='walrus'&&!g.water&&d<67){
          const r=Math.min(1.1,s.size*.52),probe=d<42?localGround:ground,east=probe(shift(v,r,0)),north=probe(shift(v,0,r));
          v.slopeX=east?(east.h-g.h)/r:0;v.slopeY=north?(north.h-g.h)/r:0;
          if(d<22&&!v.ragdoll)g.h=scree.top(v.lon,v.lat,g.h);
        }
      }
      if((s.body==='octopus'||s.body==='vampire'||s.body==='jelly'||s.body==='siphon')&&v.g&&d<42){
        v.anchorObject=null;
        let closest=s.size*1.5;
        const z=v.g.h+(v.alt||0);
        const consider=(p,r,base,height,round=false)=>{
          if(Math.abs(p.lat-v.lat)*111195>closest+r||z<base-closest||z>base+height+closest)return;
          const gap=distance(v,p)-r;
          if(gap<closest){closest=gap;v.anchorObject={lon:p.lon,lat:p.lat,z:round?base+r:Math.max(base,Math.min(base+height,z)),r,round}}
        };
        for(const rock of scree.bodies)if(rock.r)consider(rock,rock.r,rock.z,2*rock.r,true);
        for(const tree of flora.trunks)consider(tree,tree.radius,tree.z,tree.height);
        const o=v.anchorObject;
        if(o?.round){
          const rock=scree.bodies.find(b=>b.lon===o.lon&&b.lat===o.lat);
          const profile=rock&&scree.profile?.(rock);
          if(profile){
            o.z=rock.z+.5*profile.height*rock.r;
            o.profile=profile;o.angle=(v.heading||0)+(rock.angle||0);
          }
        }
      }
      if(s.body==='crab'&&v.g){
        v.footHeight=!v.den&&d<30&&!v.g.water?(x,y)=>{
          const k=v.legScale||s.size,h=v.heading;
          const r=shift(v,k*(-x*Math.sin(h)+y*Math.cos(h)),k*(-x*Math.cos(h)-y*Math.sin(h)));
          const ground=localGround(r);
          if(!ground)return 0;
          return Math.max(-.077,Math.min(.077,(scree.top(r.lon,r.lat,ground.h)-v.g.h)/k));
        }:null;
      }
      if(!v.den&&d<36&&v.g&&!v.g.water&&Math.abs(v.alt||0)<13)
        near.push({v,d,z:v.g.h+(v.alt||0)+.28*Math.min(2,s.size),radius:Math.max(.42,s.size*.92)});
      if(!v.den&&d<38&&v.g?.water)scene.waterContact?.move(v,v,-v.alt,Math.max(.16,s.size*.36),'animal');
      render.push(v);
    }
    for(const b of scree.bodies)if(b.moved&&b.sleep<=.45){
      const d=distance(observer,b);
      if(d<36)near.push({v:b,d,z:b.z+.4*b.r,radius:b.r+.36});
    }
    for(const b of flora.logs)if(b.still<=.65){
      for(const f of [.15,.5,.85]){
        const at=i=>b.a[i]+(b.b[i]-b.a[i])*f;
        const v=shift(b,at(0),at(1)),d=distance(observer,v);
        if(d<36)near.push({v,d,z:at(2),radius:b.r+.8});
      }
    }
    near.sort((a,b)=>a.d-b.d);
    for(let i=0;i<Math.min(near.length,tracks.length);i++){
      const {v,d,z,radius}=near[i],q=delta(observer,v);
      C.Cartesian4.fromElements(q.dx,q.dy,z,Math.min(3.3,radius)*Math.min(1,(36-d)/6),tracks[i]);
    }
    if(journal.open&&t>nextList){describe(observer);nextList=t+1700;}
    visible=render;
    const ready=view.tick(observer,floor,render,t,utc,beam,v=>v.g);
    // Close groups and their models must be present before fading in.
    if(!first)return ready;
    if(!loadedAt||waiting&&cells.length<9)return t-loadTime>12000;
    return ready||!actors.length||t-loadedAt>9000;
  }
  return {tick,info,save,hideNests:nests.clear,get cells(){return cells;},get actors(){return actors;},get visible(){return visible;}};
}
