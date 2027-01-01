import {frontage,boundary,pavement} from './paving.js';
import {crownPlan} from './crownPlan.js';
import {session,boarded} from './runtime.js';
import {townEnabled} from '../townSwitch.js';
import {Trial} from './sim.js';
import {terraceHeight,terraceStep} from '../../terrain/terraces.js';

const {abs,hypot,max,min,floor}=Math;
// The walking chart, meadows, distant hills and player all query the same pads.
export function crown(chart){
 const {plots,towns}=crownPlan(),bins=new Map(),step=terraceStep(18);
 const key=(x,z)=>floor(x/128)*128+floor(z/128);
 for(const t of towns){
   for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
    const k=key(t.x+a*128,t.z+b*128);
    if(!bins.has(k))bins.set(k,[]);
    bins.get(k).push(t);
   }
   const dz=t.icon==='temple'?-39:t.icon==='wheel'?10:0;
   t.arrival={x:t.x-(t.icon==='temple'?7.81:0),y:t.y,z:t.z+dz};
 }
 function find(x,z,r=0){
  return bins.get(key(x,z))?.find(t=>abs(t.x-x)<=t.w+r&&abs(t.z-z)<=t.d+r)
 }
 function grade(x,z,h){
  if(!townEnabled)return;
  const t=find(x,z,56);if(!t)return;
  const d=max(0,abs(t.x-x)-t.w,abs(t.z-z)-t.d);
  const f=d/56;
  return terraceHeight(t.y+(h-t.y)*f*f*(3-2*f),step);
 }
 const near=(x,z,r)=>towns.filter(t=>hypot(t.x-x,t.z-z)<r+104);
 function nearby(x,z,r){return near(x,z,r).flatMap(t=>t.plots).filter(p=>hypot(x-p.center[0],z-p.center[1])<r)}
 function links(x,z,r){
  const out=[];
  for(const t of near(x,z,r)){
   if(t.icon==='temple')continue;
   const street=(a,b,dx,dz,width)=>out.push({x:t.x+a,z:t.z+b,y:t.y+.035,dx,dz,dy:0,len:hypot(dx,dz),width});
   const mid=t.icon==='wheel'?9:0;
   street(-72,mid,144,0,7.6);
   for(const u of [-68,-32,0,32,68]){
    const start=t.icon==='square'||abs(u)===68?-50:mid;
    street(u,start,0,50-start,4.5);
   }
  }
  return out;
 }
 for(const t of towns){
   t.streets=links(t.x,t.z,1);
   for(const p of t.plots){
     const drive=frontage(p,t.streets,(x,z)=>t.plots.some(a=>Trial.inside(x,z,a.foot)));
     if(drive&&drive.len>.1)t.streets.push(drive);
   }
 }
 function kerb(t,x,z){
   for(const p of t.plots){
    if(abs(p.center[0]-x)>p.w*.5+3||abs(p.center[1]-z)>p.d*.5+3)continue;
    const d=boundary(p.foot,x,z);
    if(d<=1.85)return d>1.4?2:1;
   }
   return 0;
 }
 function garden(t,x,z){
   const u=x-t.x,v=z-t.z,a=abs(u);
   // Keep the original central walk, cross paths, entrance and lanterns.
   if(a>80||abs(v)>62||a<27&&v>9&&v<41)return false;
   if(abs(u+7.81)<6.7&&v<12||abs(v+10)<3.7&&a<72||
      abs(v-5)<4.2&&a<33||abs(v-46)<2.7&&a<72||abs(a-26)<2.7&&v<15)return false;
   return !t.plots.some(p=>Trial.inside(x,z,p.foot));
 }
 function lawn(x,z){
   if(!townEnabled)return;
   const t=find(x,z);
   if(!t)return;
   if(t.icon==='temple')return garden(t,x,z);
   if(t.icon==='wheel'&&z<t.z+12&&abs(x-t.x)<35)return false;
   if(pavement(t.streets,x,z,t.y,.18)||kerb(t,x,z))return false;
   return !t.plots.some(p=>Trial.inside(x,z,p.foot));
 }
 function paving(x,z,y){
   if(!townEnabled)return 0;
   const t=find(x,z);if(!t)return 0;
   if(t.icon==='temple'){
     const u=abs(x-t.x),v=abs(z-t.z);
     if(abs(abs(u-50)-11)<9.5&&abs(v-24.5)<19&&
       (abs(abs(u-50)-11)>9||abs(v-24.5)>18.5))return 2;
     return 0;
   }
   const road=pavement(t.streets,x,z,y);
   return road?(road.d>-.52?2:1):kerb(t,x,z);
 }
 const sim=session({plots,chart,nearby,links,routes:[],focus(){},dorsal:true});
 const spawn=towns[5].arrival;
 function reserved(x,z,r=.1){
   const t=find(x,z,r);if(!t)return false;
   if(t.icon==='temple')return abs(x-t.x)<81+r&&abs(z-t.z)<63+r;
   if(t.icon==='wheel'&&z<t.z+12)return true;
   return !!kerb(t,x,z)||!!pavement(t.streets,x,z,t.y,r)||
     t.plots.some(p=>abs(p.center[0]-x)<p.w*.5+2+r&&abs(p.center[1]-z)<p.d*.5+2+r&&
       (Trial.inside(x,z,p.foot)||boundary(p.foot,x,z)<.35+r));
 }
 function nearest(x,z){
   return towns.reduce((a,t)=>hypot(t.x-x,t.z-z)<hypot(a.x-x,a.z-z)?t:a).arrival
 }
 let player,active;
 function sample(x,z,y,g){
   if(!townEnabled||!active||!boarded(player)||player.inside||player.v7&&!player.v7.dorsal||!find(x,z))return g;
   const t=find(x,z),u=abs(x-t.x),v=z-t.z;
   if(t.icon==='wheel'&&!sim.loaded.get(t.plots[0].id)?.fall){
     if(abs(u-24)<3.5&&v>=-10.3&&v< -2.3){
       const rise=.25*Math.ceil((-2.3-v)*2);
       return {height:t.y+rise,town:true,ceiling:Infinity}
     }
     if(u<33.45&&abs(v+28)<17.7){
       const blocked=y<t.y+3||abs(u-16.34)<3.1&&abs(abs(v+28)-14.4)<2.9;
       return {height:blocked?Infinity:t.y+3.95,town:true,blocked,ceiling:Infinity}
     }
   }
   if(t.icon==='temple'&&abs(y-t.y)<8&&!sim.loaded.get(t.plots[0].id)?.fall){
     const hedge=(abs(u-39)<9||abs(u-61)<9)&&abs(abs(v)-25)<18.5;
     const tree=abs(u-78)<2&&abs(v)<51&&abs(v-Math.round(v/8)*8)<2;
     const post=abs(abs(x-t.x+7.81)-7.8)<.8&&v<1&&v> -57&&abs(v-Math.round(v/8)*8)<.8;
     if(hedge||tree||post||u>35&&u<81&&abs(abs(v)-50)<1.4)return {height:Infinity,town:true,blocked:true,ceiling:Infinity};
   }
   const p=active.near.find(p=>abs(p.center[0]-x)<p.w*.5+2&&abs(p.center[1]-z)<p.d*.5+2&&Trial.inside(x,z,p.foot));
   if(!p){
    for(const lot of t.plots){
     const rec=sim.loaded.get(lot.id);if(!rec||rec.fall)continue;
     const door=rec.m.floors[0].scene.doors.find(o=>o.kind==='entrada');
     if(door&&!door.bar.dead&&Trial.hit(door.bar,x-rec.m.originXYZ[0],z-rec.m.originXYZ[2],.96))return {height:Infinity,town:true,blocked:true}
    }
    return g
   }
   if(sim.loaded.get(p.id)?.fall)return g;
   const h=active.sample(x,z,y);
   return {...h,town:true,blocked:!Number.isFinite(h.height)}
 }
 function attach(state){
   const q=state.deck;
   if(q!==player||!q.crown){
    player=q;active=sim.start(state,'surface');
    Object.defineProperty(q,'crown',{value:active,configurable:true});
   }
   return active;
 }
 function tick(state,dt){
   const q=state.deck;
   if(!boarded(q)||q.inside||q.v7&&!q.v7.dorsal)return;
   if(!townEnabled){
    if(q.v7?.dorsal){q.v7.leave();delete q.v7}
    delete q.crown;return
   }
   const v=attach(state);
   v.step(dt,v.input);v.input=null;
   if(v.room||v.hold)Object.defineProperty(q,'v7',{value:v,configurable:true});
   else if(q.v7===v)delete q.v7;
 }
 function travel(state,id){
   const q=state.deck;
   if(q.v7&&!q.v7.dorsal)q.v7.goto('lomo');
   const v=attach(state),t=towns.find(t=>id==='D'+t.i);
   v.vista=null;
   if(t){
    const {x,y,z}=t.arrival;
    v.land(x,y,z);state.heading=t.icon==='temple'?Math.PI:0;
    state.tilt=19;
    const temple=t.icon==='temple',wheel=t.icon==='wheel';
    const high=t.icon==='castle'||t.icon==='church';
    v.vista={x:t.x,y:t.y+(wheel?51:temple?17:high?23:14),z:t.z+(wheel?-28:temple?4:high?-19:-5),
      heading:temple?Math.PI+.33:high?2.6:.37,tilt:wheel?.29:temple?.49:.56,radius:wheel?213:temple?160:high?153:140};
   }else v.goto(id);
   tick(state,0)
 }
 function hit(x,y,z,r,sword,probe=false){
   if(!townEnabled||!active||!boarded(player)||player.inside||player.v7&&!player.v7.dorsal)return false;
   if(probe)return active.hit(x,y,z,r,true);
   return active.hit(x,y,z,r)
 }
 const destinations=[...towns.slice().sort((a,b)=>Number(b.i===5)-Number(a.i===5)).map(t=>['D'+t.i,'Lomo · '+t.name]),
   ...plots.map(p=>[p.id,p.id+' · '+p.use])];
 return {plots,towns,spawn,nearest,paving,lawn,occupied:(x,z,r)=>townEnabled&&reserved(x,z,r),reserved,grade,hit,
  layers:[],tiles:[],portals:[],edges:[],sample,travel,tick,sim,destinations};
}
