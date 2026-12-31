import {behavior} from './bounds.js';
import {size} from './range.js';
import {point,offset} from '../magic/coordinates.js';

// Match the stance phase in behavior(). Ignore the flight part of the stride.
export function pawEvents(a,previous){
  const out=[];
  if(!previous||!a.rabbit)return out;
  const k=size(a),s=Math.sin(a.heading),c=Math.cos(a.heading);
  const pose=behavior(5,a.clock,{phase:a.phase,leap:a.leap,action:0,speed:a.speed});
  for(const back of [false,true])for(const side of [-1,1]){
    const phase=(back?.54:0)+(side>0?.5:0);
    const land=back?.87:.78;
    const jump=previous.leap<land&&a.leap>=land;
    if(!jump&&(a.leap||previous.leap||Math.floor(a.phase+phase)<=Math.floor(previous.phase+phase)))continue;
    const [x,,z]=pose.toe(side,back);
    out.push({q:point(a,k*(c*x+s*z),k*(c*z-s*x)),jump,r:k*(back?5.5:4),angle:a.heading});
  }
  return out;
}
export function tremors(field,scene,impact){
  const last=new WeakMap();
  let power=0,clock=0;
  function tick(list,player,dt){
    clock+=dt;power*=Math.exp(-dt*5.6);
    for(const a of list){
      if(!a.rabbit||a.swimming){last.delete(a);continue}
      const prior=last.get(a);
      last.set(a,{phase:a.phase,leap:a.leap});
      if(!dt||!prior||Math.abs(a.lat-player.lat)*111195>2400||(!a.leap&&a.phase===prior.phase))continue;
      for(const {q,jump,r,angle} of pawEvents(a,prior)){
        const d=Math.hypot(...offset(player,q));
        if(a.bonded&&d<r+85)continue;
        if(d<1900)impact?.(q,r,jump,d);
        const range=Math.hypot(d,Number.isFinite(player.walkZ-a.z)?player.walkZ-a.z:0);
        const gain=Math.max(0,1-range/(r*(jump?18:12)));
        if(!player.free&&!player.map&&!player.scout&&!player.deck)
          power=Math.max(power,gain*gain*(3-2*gain)*(jump?.185:.075));
        if(jump&&d<r+220){
          field.stomp(q,r,angle);
          if(d<r+65)scene.foley?.('stone',1.25,0,{...q,z:a.z});
        }
      }
    }
  }
  function apply(camera){
    if(power<.0004)return;
    camera.moveUp(power*Math.sin(clock*49));
    camera.moveRight(.36*power*Math.sin(clock*35));
  }
  return {tick,apply,get power(){return power}};
}
