import {deckPose} from './deck.js';
import {gameStore} from '../saves.js';
import {expedition} from './expedition.js';
import {companions} from './companions.js';
import {habitatAt,restoreHerd} from './habitat.js';
import {giantContact,contactPatch} from './contact.js';
import {mothWind} from './downwash.js';
import {pawDust} from './dust.js';
import {tremors} from './footfalls.js';
import {archive} from '../fauna/archive.js';
import {distance,delta} from '../fauna/ecology.js';
import {regions,territory,seedNext,advance,size,bodyBase,mountSurvey,syncPilotedMoth} from './range.js';
import {wildView} from './wild-view.js';
import {clamp} from '../world.js';

export function giantPrey(C,scene,mobile,terrain,lakes,flora,scree,field,ground=terrain,data){
  const contact=giantContact(terrain);
  const dust=pawDust(C,scene,mobile,terrain);
  const wind=mothWind(scene,land,dust.blow);
  const shock=tremors(field,scene,(q,r,jump,d)=>{
    if(d<r+180)flora.pulverize(q,r);
    const h=terrain(q.lon,q.lat);
    if(Number.isFinite(h))dust.emit(q,h,r,jump);
  });
  const store=archive({}),view=wildView(C,scene,mobile),cache=new WeakMap();
  let cells=[],last,token=0,elapsed=0,saved=0,observer,all=[],cursor=0;
  const pets=companions(gameStore()),orders=new Map();
  function objective(a){
    const target=orders.get(a.id);
    if(!target)return;
    const boss=target===scene.boss,p=boss?target.pose:target;
    if(a.dead||target.dead||target.hp<=0||!p||!Number.isFinite(p.lon+p.lat+p.z)){
      orders.delete(a.id);return;
    }
    return {lon:p.lon,lat:p.lat,z:p.z,clearance:boss?1600:target.rabbit!=null?220:24};
  }
  const save=()=>{pets.save();return store.save(cells)};
  let demoTarget;
  window.addEventListener('pagehide',save);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});
  async function load(center){
    last={...center};
    const seq=++token,sites=regions(center);
    save();
    const records=await store.read(sites);
    if(seq!==token)return;
    cells=sites.map(p=>restoreHerd(records.get(p.key)??territory(p),q=>
      land(q)??habitatAt(data,q,NaN,lakes.contains(q.lon,q.lat))));
  }
  function land(p){
    const h=terrain(p.lon,p.lat);
    if(!Number.isFinite(h))return;
    const g=habitatAt(data,p,h,lakes.contains(p.lon,p.lat));
    g.top=!g.wet&&distance(observer,p)<450?scree.top(p.lon,p.lat,h):g.h;
    return g;
  }
  function food(p,h){
    const env=flora.lookup(p.lon,p.lat);
    return h>1&&h<3600&&![11,13].includes(env.biome)&&Math.abs(p.lat)<71;
  }
  function blocked(a,p,r){
    const boss=scene.boss;
    if(boss?.visible&&boss.pose&&Math.abs(boss.pose.z-a.z)<900+r&&distance(p,boss.pose)<1550+r)return true;
    if(distance(observer,p)>r+700)return false;
    const bottom=bodyBase(a)-size(a)*(a.rabbit?0:35);
    if(!a.rabbit)for(const t of flora.trunks){
      if(t.z+t.height>bottom&&distance(p,t)<r+t.radius&&distance(p,t)<distance(a,t))return true;
    }
    for(const b of scree.bodies){
      if(b.r<r*.06)continue;
      if(b.z+2*b.r>bottom&&distance(p,b)<r+b.r&&distance(p,b)<distance(a,b))return true;
    }
    return false;
  }
  function tick(p,dt,utc,beam,player,sun,frameSeconds=dt){
    // Terrain can be ready before the habitat maps finish decompressing.
    // Wait before seeding or moving herds so food() has a valid lookup.
    const scout=player.scout,owned=scout?.giant;
    // Keep one live pose and one clock through region swaps and boarding.
    // Neither the habitat worker nor the wild AI owns a piloted transfer.
    const q=player.deck,m=q?.mount;
    const below=!!(q?.inside||q?.v7&&!q.v7.dorsal);
    if(below&&(!m||m.a.dead)||m&&!m.riding&&!!m.below!==below){
      view.tick([],beam);wind.clear();all=[];return;
    }
    if(m&&!m.a.dead){
      const a=m.a,k=size(a);
      if(!q.frame)return;
      const dx=m.x-q.x,dy=q.z-m.z,dz=m.y-q.y-player.body.lift;
      const d=Math.hypot(dx,dy,dz);
      const base=C.Matrix4.multiplyByTranslation(q.frame,new C.Cartesian3(dx,dy,dz+(a.rabbit?0:13*k)),new C.Matrix4());
      const geo=C.Cartographic.fromCartesian(C.Matrix4.getTranslation(base,new C.Cartesian3()));
      const speed=m.riding?player.body.speed||0:0;
      a.clock+=dt;a.time+=dt;a.phase+=dt*speed/(4*k);
      Object.assign(a,{lon:geo.longitude*180/Math.PI,lat:geo.latitude*180/Math.PI,z:geo.height,
        speed,air:0,vz:0,east:0,north:0,turn:0,heading:m.riding?q.travel:a.heading,
        mode:speed>.05?'walk':'idle',swimming:m.riding&&q.submerged});
      const s={lon:a.lon,lat:a.lat,r:200,grid:new Float32Array(81).fill(a.z-(a.rabbit?0:13*k))};
      const visible=!q.v7?.room&&(m.riding||d<2000);
      const local=visible&&!a.rabbit?deckPose(m,q.v7?.chart??scene.boss?.streets?.chart,
        m.riding&&(q.submerged||q.inside)):{a,s};
      view.tick(visible?[{...local,d,fade:1,base,platform:true,piloted:m.riding}]:[],beam);
      all=[a];wind.clear();return;
    }
    if(owned&&scout.approach&&!owned.dead){
      syncPilotedMoth(owned,scout,dt);
      view.tick([{a:owned,s:mountSurvey(owned,scout),d:scout.range,fade:1,piloted:true}],beam);
      all=[owned];wind.clear();return;
    }
    if(!flora.lookup||p.range>20500||Math.abs(p.lat)>73){
      const q=player.deck;
      if(owned&&!owned.dead){
        if(!owned.rabbit)syncPilotedMoth(owned,scout,dt);
        const s=cache.get(owned)?.s??mountSurvey(owned,scout);
        view.tick([{a:owned,s,d:scout.range||0,fade:1,piloted:true,bend:scout.bend}],beam);
        const v=view.pose(owned);
        if(v?.pose)contact.mount(player,contactPatch(v,owned,player,s,true),dt);
        all=[owned];wind.clear();return;
      }
      view.tick(q?.escort&&q.frame?[expedition(C,q,player,dt)]:[],beam);
      wind.clear();all=[];return;
    }
    observer=p;
    if(scene.boss?.frozen)dt=0;
    dust.step(dt,p,beam);
    if(!last||distance(last,p)>1800)load({lon:p.lon,lat:p.lat});
    elapsed+=dt;
    if(elapsed-saved>15){save();saved=elapsed}
    if(demoTarget&&cells.length){
      const a=pets.demo(cells,land,demoTarget,demoTarget.rabbit);
      if(a||--demoTarget.tries<=0)demoTarget=null;
    }
    const travel=pets.sync(cells);
    all=cells.flatMap(c=>c.animals).concat(travel.animals);
    // An open terrain-region transition must never evict the ridden animal.
    if(owned&&!owned.dead&&!all.includes(owned)){travel.animals.push(owned);all.push(owned)}
    const pending=cells.filter(c=>c.attempt<132&&c.animals.length<7&&distance(c,p)<13700);
    if(pending.length&&dt){
      const c=pending[cursor++%pending.length];
      const a=seedNext(c,p,land,food,all);
      if(a)all.push(a);
    }
    const walking=!player.map&&!player.deck&&!player.free&&!player.scout&&!player.dead&&Number.isFinite(player.walkZ);
    const ctx={objective,cache,land,adopt:pets.adopt,pilot:player.scout,depth:scene.waterDepth,carrots:walking?scene.carrots:null,budget:mobile?3:6,food,others:all,utc,blocked,sun,player:walking?player:null,ground};
    const nearby=cells.filter(c=>distance(c,p)<18000||c.animals.some(a=>a.bonded||a===owned));
    if(travel.animals.length)nearby.push(travel);
    const steps=Math.ceil(dt/.04);
    // The tool belt slows the world while choosing a companion. Use active
    // frame time for the flute deadline without accelerating the whole herd.
    if(steps)ctx.recallDt=Math.min(.25,frameSeconds)/steps;
    for(let i=0;i<steps;i++)advance(nearby,ctx,dt/steps);
    const list=[];
    const eye=scene.camera.positionCartographic;
    const camera={lon:eye.longitude*180/Math.PI,lat:eye.latitude*180/Math.PI};
    // Archive restores can provide another object with the same id.
    // Give the live pilot the sole render slot even on paused AI frames.
    if(owned&&!owned.rabbit&&!owned.dead)syncPilotedMoth(owned,scout,0);
    for(const a of all){
      if(owned&&a!==owned&&a.id===owned.id)continue;
      const ridden=a===owned;
      const s=cache.get(a)?.s??(ridden?mountSurvey(a,scout):null);
      if(!s)continue;
      const d=Math.hypot(distance(camera,a),eye.height-a.z);
      const range=mobile?9000:13500;
      const fade=ridden?1:clamp((range-d)/3100,0,1)*clamp((20500-(p.range??0))/4500,0,1);
      if(fade>0)list.push({a,s,d,fade,piloted:ridden,bend:ridden?scout.bend:null});
    }
    if(player.deck?.escort&&player.deck.frame)list.push(expedition(C,player.deck,player,dt));
    list.sort((a,b)=>a.d-b.d);
    view.tick(list,beam);
    wind.tick(list,p,dt,view);
    shock.tick(all,player,dt);
    const rider=player.scout?.giant??(walking&&player.perch!=null?all.find(a=>a.id===player.perch):null);
    if(rider&&!rider.dead){
      const v=view.pose(rider),s=cache.get(rider)?.s??(!rider.rabbit&&scout?mountSurvey(rider,scout):null);
      if(v?.pose&&s&&contact.mount(player,contactPatch(v,rider,player,s,true),dt))return;
      if(player.scout?.seated)return;
    }
    delete player.perch;
    let next;
    if(walking)for(const {a,s} of list){
      const v=view.pose(a);
      if(!v?.pose||distance(a,player)>size(a)*(a.rabbit?60:103)+10)continue;
      if(Math.abs(bodyBase(a)-player.walkZ-player.body.lift)>size(a)*(a.rabbit?87:96)+10)continue;
      next=contactPatch(v,a,player,s);
      if(next.patch.size)break;
    }
    contact.update(player,next,dt);
  }
  return {orders,tick,contact,shock,wind,dust,pets,view,
    request(rabbit,p,free){
      return pets.request(rabbit,p,all,free,a=>{
        cache.delete(a);
        if(a.rabbit===rabbit)orders.delete(a.id);
      });
    },
    demo(p,rabbit=true){demoTarget={...p,rabbit,tries:45}},get animals(){return all},get cells(){return cells}};
}
