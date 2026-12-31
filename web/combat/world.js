import {pushableRadius} from '../rocks/dynamics.js';
import {knockdown} from '../mage/impact.js';
import {wound} from '../leviatham/escort.js';
import {contact,damage,mend,canCast,mobility,bodyFrame} from './injury.js';
import {fragments} from './fragments.js';
import {offset} from '../magic/coordinates.js';
import {strike} from '../fauna/physics.js';
import {species} from '../fauna/species.js';

export function stoneImpact(player,stone){
  const {r,u,v,w,flight}=stone;
  const small=r<pushableRadius;
  if(small&&!flight?.end)return;
  const speed=small?flight.speed:Math.hypot(u,v,w);
  if(!Number.isFinite(speed)||speed<2.5)return;
  const end=small?flight.end:stone;
  const travel=small?[...offset(flight,end),end.z-flight.z]:undefined;
  if(Math.hypot(...offset(player,end))>2+r+(small?Math.hypot(...travel):0))return;
  const hit=contact(player,end,r,travel);
  // A pebble already touching a boot is not a new incoming strike.
  if(!hit||small&&hit.time===0)return;
  return {hit,power:Math.min(1.1,speed*r*.086),push:small?flight.push:[u,v,w]};
}

export function combat(C,scene,mobile,state,field,terrainState,fauna,boss,scree,lakes,height,respawn){
  const cache=new Map(),targets=[];
  const debris=fragments(C,scene,mobile,q=>{
    // Same ~0.5 m probe cells. Latitude occupies <40,000,001 slots,
    // leaving the packed longitude/latitude key exactly representable.
    const key=Math.round(q.lon*220000)*40000001+Math.round(q.lat*220000);
    let g=cache.get(key);
    if(g)return g;
    const h=height(q.lon,q.lat),lake=lakes.contains(q.lon,q.lat),sea=lake||h<.2;
    const runoff=sea?null:terrainState.simulation.water.at(q);
    g={floor:sea?h-(scene.waterDepth(q,lake)||0):h,water:sea?h:runoff?.level??-Infinity};
    cache.set(key,g);return g;
  });
  const label=document.createElement('div'),notice=document.createElement('span'),button=document.createElement('button');
  label.id='injuries';label.hidden=true;label.append(notice,button);document.body.append(label);
  button.textContent='Reaparecer';
  let safe=0,burn=0,shot=0;
  button.onclick=()=>{
    if(!state.dead)return;
    delete state.dead;delete state.wound;state.hp=1;safe=4;burn=0;
    respawn();label.hidden=true;
  };
  field.hurtPlayer=(hit,power,push)=>{
    if(!hit||state.dead||safe>0||state.map||state.free)return;
    safe=.32;scene.foley?.('pain');
    // The saddle owns the root. A free fall cannot settle while the
    // mount is moving the player, so keep the damage and absorb the push.
    if(push&&!state.scout?.seated&&!state.deck?.escort)knockdown(state.body,push,0,state.bearing??state.travel);
    if(damage(state,hit,power,push)){
      state.dead=true;
      state.body.speed=state.body.roll=state.body.stroke=0;
    }
  };
  function land(speed){
    if(speed>12&&!state.body.swimming)field.hurtPlayer(contact(state,{...state,z:state.walkZ-.3}),Math.min(.95,(speed-10)*.058),[0,0,4]);
  }
  // Precise, short-range strike. Pick the first occupied cell, never the
  // centre of the animal or a distant body behind a solid surface.
  function aim(x,y){
    if(!canCast(state)||shot>0)return;
    const ray=scene.camera.getPickRay(new C.Cartesian2(x,y));
    if(!ray)return;
    const V=C.Cartesian3,origin=ray.origin;
    const terrain=scene.globe.pick(ray,scene);
    const range=Math.min(state.range+55,terrain?V.distance(origin,terrain):Infinity);
    const coord=t=>{
      const g=C.Cartographic.fromCartesian(C.Ray.getPoint(ray,t,new V()));
      return {lon:g.longitude*180/Math.PI,lat:g.latitude*180/Math.PI,z:g.height};
    };
    const start=coord(0),end=coord(range),path=[...offset(start,end),end.z-start.z];
    let first,hit;
    for(const a of fauna.actors){
      if(a.dead||Math.hypot(...offset(start,a))>range+species[a.kind].size*2.5)continue;
      const h=contact(a,end,.035,path);
      if(h&&(!hit||h.time<hit.time)){first=a;hit=h}
    }
    for(const a of boss.dead?[]:field.spirits||[]){
      if(!a.hp||!Number.isFinite(a.lon)||Math.hypot(...offset(start,a))>range+a.size*1.5)continue;
      const h=contact(a,end,.035,path);
      if(h&&(!hit||h.time<hit.time)){first=a;hit=h}
    }
    const spot=coord(range*(hit?.time??1));
    if(boss.hit(spot,.035,.54,path.map(v=>v*(hit?.time??1))))shot=.27;
    else if(hit){
      if(first.mode)wound(first,.56,hit);
      else strike(first,...path.map(v=>v*3/Math.max(1,range)),.56,Date.now(),hit);
      shot=.27;
    }
    return shot>0;
  }
  function tick(dt,eye,playing){
    shot=Math.max(0,shot-dt);safe=Math.max(0,safe-dt);
    mend(state,dt);
    if(playing&&!state.dead&&bodyFrame(state)){
      const hot=field.cell(state).heat;
      burn=hot>.18&&!state.body.swimming&&!state.body.lift?burn+dt:0;
      if(burn>.61){
        burn=0;field.hurtPlayer(contact(state,{...state,z:state.walkZ}),.41,[0,0,2]);
      }
      if(!safe)for(const o of scree.bodies){
        const impact=stoneImpact(state,o);
        if(impact){field.hurtPlayer(impact.hit,impact.power,impact.push);break}
      }
    }
    label.hidden=!playing||!state.wound;
    if(!label.hidden){
      button.hidden=!state.dead;
      const parts=[];
      if(state.dead)parts.push('Perdiste el corazón');
      else{
        if(state.wound.exposed)parts.push('Corazón expuesto');
        if(!canCast(state))parts.push('Sin brazos');
        else if(state.wound.lost.armL||state.wound.lost.armR)parts.push('Un brazo');
        if(mobility(state)<.92)parts.push('Movilidad '+Math.round(100*mobility(state))+' %');
        parts.push(state.wound.delay>0?'Regeneración en '+Math.ceil(state.wound.delay)+' s':'Regenerando');
      }
      const msg=parts.join('  ·  ');
      if(notice.textContent!==msg)notice.textContent=msg;
    }
    cache.clear();
    targets.length=0;
    if(state.wound&&!state.dead)targets.push(state);
    if(boss.visible&&boss.wound&&!boss.dead)targets.push(boss);
    for(const a of fauna.actors)if(a.wound&&!a.dead)targets.push(a);
    if(!boss.dead&&field.spirits)for(const a of field.spirits)if(a.wound&&!a.dead)targets.push(a);
    debris.tick(dt,eye,targets);
  }
  // Narrow phase uses the same per-voxel contacts as the injury system.
  // One conservative broad phase per blade sweep or arrow subtrajectory.
  function candidates(q,r,index=new Map()){
    const near=(a,limit)=>Math.abs(a.lat-q.lat)*111195<=limit+r&&Math.hypot(...offset(q,a))<=limit+r;
    return {animals:fauna.actors.filter(a=>!a.dead&&species[a.kind]&&near(a,species[a.kind].size*2.5+1)),
      spirits:(field.weaponSpirits??field.spirits??[]).filter(a=>a.hp&&near(a,a.size*1.5+1)),index};
  }
  function weaponHit(q,r,v,sword,near,probe=false){
    const reach=sword?.62:.48;
    for(const a of near?.animals??fauna.actors){
      if(a.dead)continue;
      const limit=species[a.kind].size*2.5+1;
      if(Math.abs(a.lat-q.lat)*111195>limit||Math.hypot(...offset(q,a))>limit)continue;
      const frame=bodyFrame(a);
      if(!frame||Math.abs(frame.anchor.z-q.z)>limit)continue;
      const hit=contact(a,q,r,undefined,near?.index);
      if(hit){
        if(probe)return {actor:a,cell:hit.cell};
        const force=(sword?4:6)/(Math.hypot(...v)||1);
        strike(a,v[0]*force,v[1]*force,v[2]*force,reach,Date.now(),hit);return true;
      }
    }
    for(const a of near?.spirits??field.weaponSpirits??field.spirits??[]){
      if(!a.hp||Math.hypot(...offset(q,a))>a.size*1.5+1)continue;
      const hit=contact(a,q,r,undefined,near?.index);if(hit){if(probe)return {actor:a,cell:hit.cell};wound(a,reach,hit);return true}
    }
    return false;
  }
  return {tick,land,aim,debris,weaponHit,candidates};
}
