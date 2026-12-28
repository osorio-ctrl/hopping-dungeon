import {archive} from './archive.js';
import {cellAt,vicinity,shift,delta,distance,seedCell,simulate,maturity} from './ecology.js';
import {renderer} from './render.js';
import {species} from './species.js';
import {sample} from '../world.js';
import {surfaceHeight} from '../grass/horizon.js';

const modes={graze:'herbívoro',mixed:'omnívoro',hunt:'carnívoro',insects:'insectívoro',rot:'descomponedor',
  carrion:'carroñero',decay:'detritívoro',nectar:'polinizador',plankton:'planctívoro'};
export function wildlife(C,scene,mobile,data,flora,lakes,field,scree,look){
  const info={storage:'sesión',cells:0,population:0,models:0,submitted:0,errors:0};
  const ledger=archive(info),view=renderer(C,scene,mobile,info);
  const active=new Map(),point=new C.Cartographic(),visual=new Map();
  const journal=document.getElementById('wildlife'),log=document.getElementById('wildlifeLog');
  let anchor,waiting,sequence=0,loadTime=0,last=0,lastSaved=0,nextList=0,actors=[],cells=[],utc;
  const save=()=>ledger.save(cells);
  window.addEventListener('pagehide',save);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
  function ground(p){
    point.longitude=p.lon*Math.PI/180;point.latitude=p.lat*Math.PI/180;
    let h=surfaceHeight(C,scene.globe,point,false);
    if(!Number.isFinite(h))return;
    if(field.edits.length)h+=field.delta(p);
    const lake=lakes.contains(p.lon,p.lat);
    return {h,water:lake||h<.2,lake};
  }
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
  function fill(t){
    if(!waiting||!flora.lookup)return;
    const {pending,known}=waiting;
    for(let n=0;n<5&&pending.length;n++){
      const p=pending.shift();
      let record=known.get(p.key);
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
          return !floor||s.air||floor.water===s.water;
        });
      }
      active.set(p.key,record);
    }
    cells=[...active.values()];
    if(!pending.length)waiting=null;
  }
  function describe(observer){
    const closest=new Map();
    for(const a of actors){
      const d=distance(a,observer),s=species[a.kind];
      if(d>240||a.dead)continue;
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
      tag.textContent=modes[s.diet]+' · '+a.action+(a.due?' · en gestación':maturity(a,utc)<1?' · cría':'');
      b.append(tag);
      b.onclick=()=>look(a);
      fragment.append(b);
    }
    if(!ordered.length)fragment.append('Acércate a la superficie para buscar rastros.');
    log.replaceChildren(fragment);
  }
  function tick(observer,floor,t,date,beam,player){
    utc=date;
    if(observer.range>740||!Number.isFinite(floor)){
      view.hide();actors=[];
      if(anchor){save();active.clear();cells=[];sequence++;anchor=waiting=null;visual.clear();}
      if(journal.open)describe(observer);
      return true;
    }
    begin(observer,t);
    fill(t);
    const elapsed=Math.min(.28,(t-last)*.001);
    if(elapsed>=(mobile?.17:.125)||actors.length===0){
      last=t;
      // Detached cameras do not scare animals. Keep a local spatial index
      // around the observer but only flee from the physical player.
      simulate(cells,observer,utc,elapsed,ground,player);
      actors=cells.flatMap(c=>c.animals);
      info.cells=cells.length;info.population=actors.length;
      if(t-lastSaved>12000){save();lastSaved=t;}
    }
    const render=[];
    for(const a of actors){
      const s=species[a.kind],d=distance(observer,a);
      if(d>335)continue;
      let v=visual.get(a.id);
      if(!v){
        v={...a,stamp:t,next:0,angle:a.heading};
        visual.set(a.id,v);
      }
      const dt=Math.min(.25,(t-v.stamp)*.001),blend=1-Math.exp(-dt*13);
      v.stamp=t;
      const step=delta(v,a);
      if(step.d>13){v.lon=a.lon;v.lat=a.lat;}
      else Object.assign(v,shift(v,step.dx*blend,step.dy*blend));
      v.heading+=Math.atan2(Math.sin(a.heading-v.heading),Math.cos(a.heading-v.heading))*blend;
      v.alt+=((a.dead?0:a.alt)-v.alt)*blend;
      v.action=a.action;v.turn=a.turn;v.speed=a.speed;v.dead=a.dead;v.mass=a.mass;
      if(t>v.next||step.d>.12){
        v.next=t+(d<36?90:365)+a.variation*50;
        const g=ground(v);
        v.g=g;
        if(!g)continue;
        if(!s.air&&!s.water&&!s.small&&d<67){
          const r=Math.min(.7,s.size*.28),east=ground(shift(v,r,0)),north=ground(shift(v,0,r));
          v.slopeX=east?(east.h-g.h)/r:0;v.slopeY=north?(north.h-g.h)/r:0;
          if(d<22)g.h=scree.top(v.lon,v.lat,g.h);
        }
      }
      render.push(v);
    }
    if(journal.open&&t>nextList){describe(observer);nextList=t+1700;}
    const ready=view.tick(observer,floor,render,t,utc,beam,v=>v.g);
    return ready||t-loadTime>3500;
  }
  return {tick,info,save,get cells(){return cells;},get actors(){return actors;}};
}
