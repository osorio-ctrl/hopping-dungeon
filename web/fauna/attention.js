import {offset,point} from '../magic/coordinates.js';

// Short-lived encounter memory belongs to the live simulation, not the save.
const memories=new WeakMap();
const social=new Set(['bottlenose-dolphin','manatee','common-octopus','pekin','runner','cayuga','muscovy']);
export function notice(a,s,player,dt,ground){
  if(!player||player.dead||player.free||player.map||player.scout||player.deck||player.cave||
     a.den||a.attack||a.hatch||s.chick||a.dead||a.ragdoll){
    memories.delete(a);return;
  }
  if(Math.abs(a.lat-player.lat)*111195>48){memories.delete(a);return}
  const [x,y]=offset(a,player),d=Math.hypot(x,y);
  const bird=s.body==='bird',curious=social.has(s.id)||s.habit==='duck'||s.body==='penguin'&&a.variation>.24;
  const wary=!curious&&(bird||s.body==='crab'||s.body==='fish'||s.body==='turtle'||a.variation<.34);
  const sight=Math.min(48,14+3*s.size+(bird?7:0)+a.variation*6);
  if(!(d<sight)){memories.delete(a);return}
  const floor=ground(a);
  const swimming=floor?.water&&!bird&&!a.dry;
  const swimmer=player.body?.swimming||player.body?.onBed||player.body?.depth>0;
  const dz=swimming?(a.alt||0)+(player.body?.depth||0):
    Number.isFinite(player.walkZ)?(floor?.h??a.z??0)+(a.alt||0)-player.walkZ-(player.body?.lift||0):a.alt||0;
  if(Math.abs(dz)>Math.min(14,6+s.size)||swimming&&!swimmer&&a.alt< -2||
      !swimming&&(player.body?.depth||0)>2){memories.delete(a);return}
  let m=memories.get(a);
  if(!m){m={last:d,age:0,panic:0,check:0,closing:0};memories.set(a,m)}
  m.check-=dt;
  if(m.check<=0){
    m.check=.35+.21*a.variation;
    const mid=ground(point(a,x*.5,y*.5));
    m.hidden=swimming?mid&&!mid.water:mid&&floor&&mid.h>floor.h+(a.alt||0)-dz*.5+1.3;
  }
  m.closing+=(Math.min(9,(m.last-d)/Math.max(.01,dt)-(a.speed||0)) - m.closing)*(1-Math.exp(-dt*5));
  m.last=d;
  if(m.hidden){m.panic=0;return}
  const gap=Math.hypot(d,dz*.8);
  const stop=2.5+Math.min(13,s.size*.85);
  const fear=(wary?6.4+2.8*(1-a.variation):curious?stop*.48:Math.max(3.3,s.size*.52))+
    Math.max(0,m.closing-1.8)*(wary?1.3:.65);
  const bearing=Math.atan2(x,y);
  m.panic=Math.max(0,m.panic-dt);
  if(gap<fear)m.panic=1.6+1.4*a.variation;
  if(m.panic>0){
    m.age=0;
    return {kind:'huida',bearing:bearing+Math.PI+(a.variation-.5)*.6};
  }
  m.age+=dt;
  const observe=1.6+a.variation*1.7,interest=observe+(curious?6:1.4);
  if(m.age>interest){
    if(m.age>interest+5+7*a.variation)m.age=0;
    return;
  }
  if(curious&&m.age>observe&&!a.perched&&d>stop+.4)return {kind:'acercarse',bearing,stop,d};
  return {kind:'observar',bearing};
}
