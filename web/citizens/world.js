import {actor} from './actor.js';
import {sceneMesh} from './render.js';
import {neighbourhood} from './life.js';

export function cityView(C,scene){
  const cache=new Map(),limit=matchMedia('(pointer:coarse)').matches?3:6;
  let world,town,worker,busy=false,failed=false,live=[];
  function reset(){
    worker?.terminate();worker=null;busy=false;
    for(const m of cache.values())m.gpu.destroy();
    cache.clear();world=null;town=null;live=[];
  }
  function fail(e){console.error('Ciudadanos',e);failed=true;reset()}
  function load(c){
    if(!worker){
      worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
      worker.onerror=fail;
      worker.onmessage=({data})=>{
        busy=false;
        if(data.error){fail(data.error);return}
        const entry=live.find(a=>a.c.id===worker.requested);
        if(!entry)return;
        try{
          const m=actor(data.bytes,entry.c);
          m.gpu=sceneMesh(C,scene,data.bytes,m);
          cache.set(entry.c.id,m);
        }catch(e){fail(e)}
      };
    }
    busy=true;worker.requested=c.id;worker.postMessage(c);
  }
  return {destroy:reset,render(v,q,list,matrix,state,dt){
    if(failed||!v.atlas?.plots||v.cave||v.route||v.ride||v.room?.fall)return;
    try{
      if(world!==v){reset();town=neighbourhood(v);world=v}
      const localTime=(scene.boss?.utc||Date.now())+(state.lon||0)*240000;
      live=town.tick(q,localTime,dt,limit);
      for(const [id,m] of cache)if(!live.some(a=>a.c.id===id)){m.gpu.destroy();cache.delete(id)}
      for(const a of live){
        const m=cache.get(a.c.id);
        if(!m){if(!busy)load(a.c);continue}
        const p=m.tick(dt,a.activity,a.goal,a.speed,v.room?0:2);
        a.yaw=p.yaw;
        const origin=C.Matrix4.multiplyByTranslation(matrix,new C.Cartesian3(a.x,-a.z,a.y+.015),new C.Matrix4());
        m.gpu.draw(p,origin,list);
      }
    }catch(e){fail(e)}
  }};
}
