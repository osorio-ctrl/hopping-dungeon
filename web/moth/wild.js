import {archive} from '../fauna/archive.js';
import {distance,delta} from '../fauna/ecology.js';
import {regions,territory,seedNext,advance,size,bodyBase} from './range.js';
import {wildView} from './wild-view.js';
import {clamp} from '../world.js';

export function giantPrey(C,scene,mobile,terrain,lakes,flora,scree){
  const store=archive({}),view=wildView(C,scene,mobile),cache=new WeakMap();
  let cells=[],last,token=0,elapsed=0,saved=0,observer,all=[],cursor=0;
  const save=()=>store.save(cells);
  window.addEventListener('pagehide',save);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});
  async function load(center){
    last={...center};
    const seq=++token,sites=regions(center);
    save();
    const records=await store.read(sites);
    if(seq!==token)return;
    cells=sites.map(p=>records.get(p.key)??territory(p));
  }
  function land(p){
    const h=terrain(p.lon,p.lat);
    if(!Number.isFinite(h))return;
    const wet=h<=.2||lakes.contains(p.lon,p.lat);
    return {h,wet,top:distance(observer,p)<450?scree.top(p.lon,p.lat,h):h};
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
    for(const t of flora.trunks){
      if(t.z+t.height>bottom&&distance(p,t)<r+t.radius&&distance(p,t)<distance(a,t))return true;
    }
    for(const b of scree.bodies){
      if(b.z+2*b.r>bottom&&distance(p,b)<r+b.r&&distance(p,b)<distance(a,b))return true;
    }
    return false;
  }
  // Reject only inward steps. A player already standing within a volume
  // after a terrain change must always be able to walk out.
  function solid(from,to,z){
    for(const a of all){
      const k=size(a),base=bodyBase(a);
      if(z>base+k*(a.rabbit?51:30)||z+2<base-k*(a.rabbit?3:14))continue;
      const extent=p=>{
        const {dx,dy}=delta(a,p),s=Math.sin(a.heading),c=Math.cos(a.heading);
        return ((dx*c-dy*s)/(k*(a.rabbit?17:9)))**2+((dx*s+dy*c)/(k*(a.rabbit?28:30)))**2;
      };
      const q=extent(to);
      if(q<1&&q<extent(from))return true;
    }
    return false;
  }
  function tick(p,dt,utc,beam,player){
    // Terrain can be ready before the habitat maps finish decompressing.
    // Wait before seeding or moving herds so food() has a valid lookup.
    if(!flora.lookup)return;
    observer=p;
    if(p.range>20500||Math.abs(p.lat)>73){view.tick([],beam);all=[];return}
    if(!last||distance(last,p)>1800)load({lon:p.lon,lat:p.lat});
    if(scene.boss?.frozen)dt=0;
    elapsed+=dt;
    if(elapsed-saved>15){save();saved=elapsed}
    all=cells.flatMap(c=>c.animals);
    const pending=cells.filter(c=>c.attempt<132&&c.animals.length<7&&distance(c,p)<13700);
    if(pending.length&&dt){
      const c=pending[cursor++%pending.length];
      const a=seedNext(c,p,land,food,all);
      if(a)all.push(a);
    }
    const ctx={cache,land,food,others:all,utc,blocked:(a,q,r)=>{
      if(!player.free&&!player.deck&&!player.map&&Number.isFinite(player.walkZ)&&
        player.walkZ+3>a.z-(a.rabbit?20:r)&&distance(player,q)<r+25&&distance(player,q)<distance(player,a))return true;
      return blocked(a,q,r);
    }};
    const nearby=cells.filter(c=>distance(c,p)<18000);
    const steps=Math.ceil(dt/.04);
    for(let i=0;i<steps;i++)advance(nearby,ctx,dt/steps);
    const list=[];
    const eye=scene.camera.positionCartographic;
    const camera={lon:eye.longitude*180/Math.PI,lat:eye.latitude*180/Math.PI};
    for(const a of all){
      const s=cache.get(a)?.s;
      if(!s)continue;
      const d=Math.hypot(distance(camera,a),eye.height-a.z);
      const range=mobile?9000:13500;
      const fade=clamp((range-d)/3100,0,1)*clamp((20500-(p.range??0))/4500,0,1);
      if(fade>0)list.push({a,s,d,fade});
    }
    list.sort((a,b)=>a.d-b.d);
    view.tick(list,beam);
  }
  return {tick,solid,get animals(){return all},get cells(){return cells}};
}
