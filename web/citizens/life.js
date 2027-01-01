import {agenda,census,now_at,room_for,waypoint,approach} from './program.js';
import {Trial} from '../leviatham/v7/sim.js';
import {boundary} from '../leviatham/v7/paving.js';

const {hypot,abs,cos,sin,atan2}=Math;
export function register(plots){
  const people=census(plots),local=new Map();
  for(const c of people){
    for(const id of new Set([c.home,c.job,c.visit,c.parish])){
      if(!id)continue;
      if(!local.has(id))local.set(id,[]);
      local.get(id).push(c);
    }
  }
  return {people,at(id,day,minute){
    const active=[];
    for(const c of local.get(id)||[]){
      if(c.day!==day){c.day=day;c.rows=agenda(c,day)}
      const [time,activity,place]=now_at(c.rows,minute);
      if(place===id)active.push({c,time,activity});
    }
    return active;
  }};
}
const apart=(x,z,group,r)=>group.every(p=>hypot(x-p.x,z-p.z)>r);
export function indoors(rec,level,item,group,q){
  const {m}=rec,f=m.floors[level],{scene}=f,[ox,y,oz]=m.originXYZ;
  const {c,activity}=item;
  const preferred=room_for(c.role,activity).split('|');
  const wanted=r=>preferred.some(k=>r.kind.startsWith(k));
  const rooms=f.rooms.filter(wanted);
  // Use the same collision query as the player, including moved props.
  for(const r of [...rooms,...f.rooms.filter(r=>!wanted(r)&&c.role!=='Preso')]){
    const valid=(x,z)=>Trial.inside(x-ox,z-oz,r.polygon)&&scene.valid(x-ox,z-oz,.93*c.height);
    const start=scene.spawn(r)??[r.x,r.z];
    for(let i=0;i<88;i++){
      const t=c.phase+2.4*i,d=.91*Math.sqrt(i);
      const x=ox+start[0]+d*cos(t),z=oz+start[1]+d*sin(t);
      if(valid(x,z)&&apart(x,z,group,2.16)&&hypot(x-q.x,z-q.z)>1.62)
        return {x,z,y:y+f.base,valid,room:r.id};
    }
  }
}
function outside(v,p,item,group,q){
  const {c}=item,poly=p.foot;
  if(!poly?.length)return;
  const neighbours=v.near.filter(l=>abs(l.floor-p.floor)<7&&hypot(l.center[0]-p.center[0],l.center[1]-p.center[1])<96);
  const ground=(x,z)=>v.chart.sample(x,z)?.height;
  const valid=(x,z)=>!neighbours.some(l=>Trial.inside(x,z,l.foot)||boundary(l.foot,x,z)<1.12)&&abs(ground(x,z)-p.floor)<.48;
  for(let j=0;j<poly.length;j++){
    const i=(j+c.id)%poly.length,[x,z]=poly[i],[a,b]=poly[(i+1)%poly.length];
    const len=hypot(a-x,b-z)||1;
    for(const s of [1.8,-1.8,3,-3]){
      const u=(x+a)/2+(z-b)*s/len,w=(z+b)/2+(a-x)*s/len;
      if(valid(u,w)&&apart(u,w,group,2.35)&&hypot(u-q.x,w-q.z)>2)return {x:u,z:w,y:ground(u,w),valid,ground};
    }
  }
}

export function neighbourhood(v){
  const registry=register(v.atlas.plots),active=new Map();
  let zone,lastCheck=-1,clock=0;
  function refresh(q,day,minute,limit){
    const indoorsNow=v.room,level=v.level??0;
    const key=indoorsNow?indoorsNow.p.id+'/'+level:'street';
    if(key!==zone){zone=key;active.clear()}
    const places=indoorsNow?[indoorsNow.p]:v.near.filter(p=>abs(p.floor-q.y)<5&&hypot(p.center[0]-q.x,p.center[1]-q.z)<60)
      .sort((a,b)=>hypot(a.center[0]-q.x,a.center[1]-q.z)-hypot(b.center[0]-q.x,b.center[1]-q.z));
    const next=[];
    for(const place of places){
      if(next.length>=limit)break;
      const items=registry.at(place.id,day,minute);
      // Keep the staff visible even at a crowded Sunday service.
      items.sort((a,b)=>Number(b.c.job===place.id)-Number(a.c.job===place.id));
      for(const item of items){
        if(next.length>=limit)break;
        const {c,activity}=item;
        if((activity==='Caminar')===!!indoorsNow||(!indoorsNow&&c.role==='Preso'))continue;
        if(indoorsNow){
          const match=room_for(c.role,activity).split('|');
          const floor=indoorsNow.m.floors.findIndex(f=>f.rooms.some(r=>match.some(k=>r.kind.startsWith(k))));
          if(Math.max(0,floor)!==level)continue;
        }
        const prior=active.get(c.id);
        if(prior&&prior.place===place.id&&prior.valid(prior.x,prior.z)&&
            room_for(c.role,prior.activity)===room_for(c.role,activity)&&apart(prior.x,prior.z,next,1.9)){
          if(prior.activity!==activity){prior.wait=0;prior.target=null}
          Object.assign(prior,item);next.push(prior);continue;
        }
        const point=indoorsNow?indoors(indoorsNow,level,item,next,q):outside(v,place,item,next,q);
        if(point)next.push({...point,...item,place:place.id,wait:c.phase*.75,yaw:0,goal:c.phase,speed:0});
      }
    }
    active.clear();for(const a of next)active.set(a.c.id,a);
  }
  return {registry,active,tick(q,utc,dt,limit){
    clock+=dt;
    const date=new Date(utc),minute=date.getUTCHours()*60+date.getUTCMinutes();
    if(clock-lastCheck>.35||lastCheck<0||zone!==(v.room?v.room.p.id+'/'+(v.level??0):'street')){
      refresh(q,date.getUTCDay(),minute,limit);lastCheck=clock;
    }
    const group=[...active.values()];
    for(const a of group){
      const {c,activity}=a;
      a.speed=0;a.wait-=dt;
      const peers=group.filter(b=>a!==b&&a.room===b.room);
      const social=['Familia','Conversar','Sacerdote','Creyente','Tendero','Cliente','Docente','Escolar'].includes(activity);
      const partner=social&&peers.sort((u,w)=>hypot(a.x-u.x,a.z-u.z)-hypot(a.x-w.x,a.z-w.z))[0];
      if(partner){
        a.goal=atan2(partner.x-a.x,partner.z-a.z);
        a.target=null;
      }else if(activity!=='Dormir'&&a.wait<=0){
        const clear=(x,z)=>a.valid(x,z)&&apart(x,z,peers,1.94)&&hypot(x-q.x,z-q.z)>1.47;
        a.target??=waypoint(a.x,a.z,c.phase,clock,clear);
        const [x,z,speed,goal]=approach(a.x,a.z,a.target,a.yaw,c.pace,dt);
        a.goal=goal;
        if(!clear(x,z)||hypot(x-a.target[0],z-a.target[1])<.25){
          a.target=null;a.wait=activity==='Caminar'?.12:4+c.phase;
        }else{
          a.speed=speed;a.x=x;a.z=z;
          if(a.ground)a.y+=(a.ground(x,z)-a.y)*(1-Math.exp(-dt*10));
        }
      }
    }
    return group;
  }};
}
