import {clamp} from '../world.js';
import {destination} from '../terrain/terrain-stream.js';

// Root impulses in ENU m/s. A normal jump returns at 8 m/s, well below
// the knockdown threshold. Water entry stays with the buoyancy solver.
export function knockdown(b,push,fall=0){
  const speed=Math.hypot(...push);
  if(b.swimming||b.ragdoll||b.recoverLock>0||!Number.isFinite(speed)||
    (speed<11.5&&fall<15.5))return false;
  const strength=Math.min(1.8,Math.max(speed/12,fall/16));
  const dir=Math.hypot(push[0],push[1])>.2?Math.atan2(push[0],push[1]):b.direction||0;
  const forward=fall?clamp(b.speed*.8+fall*.16,2.8,8):clamp(Math.hypot(push[0],push[1])*.68,1,15);
  b.ragdoll={dir,vx:Math.sin(dir)*forward,vy:Math.cos(dir)*forward,
    age:0,roll:0,spin:(fall?7:-4.3)*strength,energy:strength,recovery:0,contact:0};
  b.vy=fall?Math.min(3.2,fall*.14):clamp(push[2]*.68+2.8,1.8,11);
  b.direction=dir;b.ledge=null;b.autoJump=false;
  b.roll=b.stroke=b.grace=b.buffer=0;b.action='Fall';
  return true;
}
export function tumble(b,p,dt,sample,floor){
  const r=b.ragdoll,steps=Math.max(1,Math.ceil(dt*100)),h=dt/steps;
  let moved=false;
  for(let n=0;n<steps;n++){
    r.age+=h;
    const speed=Math.hypot(r.vx,r.vy);
    const [lon,lat]=destination(p.lon,p.lat,Math.atan2(r.vx,r.vy),speed*h);
    const next=sample(lon,lat),rise=next.height-floor.height;
    if(Number.isFinite(rise)&&rise<=b.lift+.27&&!(next.ceiling<floor.height+b.lift+1.1)){
      b.lift=Math.max(0,b.lift-rise);p.lon=lon;p.lat=lat;floor=next;
      moved=moved||speed>.01;
    }else{
      r.vx*=-.27;r.vy*=-.27;r.spin*=-.46;
    }
    b.lift+=b.vy*h-7.5*h*h;b.vy-=15*h;
    if(floor.ceiling<floor.height+b.lift+1.1){
      b.lift=Math.max(0,floor.ceiling-floor.height-1.1);b.vy=Math.min(0,-.2*b.vy);
    }
    if(b.lift<=0){
      if(b.vy< -1.5)b.landing={speed:-b.vy};
      b.lift=0;
      if(floor.water){
        b.entry={x:r.vx,y:r.vy,age:0};b.swimming=true;b.sink=Math.max(0,-b.vy);
        b.vy=0;b.ragdoll=null;b.action='Swim';return true;
      }
      if(b.vy< -4.5){r.spin+=Math.min(6,-b.vy*.49);b.vy*=-.21}
      else b.vy=0;
      r.contact+=h;
      const drag=Math.exp(-h*4.6);
      r.vx*=drag;r.vy*=drag;
      r.spin+=(speed*.91-r.spin)*(1-Math.exp(-h*9));
    }
    r.roll+=r.spin*h;
    if(r.contact>.19&&r.age>.56&&!b.lift){
      r.recovery=Math.min(1,r.recovery+h/.51);
      r.vx*=.86;r.vy*=.86;
    }
  }
  b.speed=Math.hypot(r.vx,r.vy);b.action='Fall';p.travel=r.dir;
  if(r.recovery>=1&&!b.lift){
    b.ragdoll=null;b.recoverLock=.4;b.action='Idle';b.speed=b.vy=0;
  }
  return moved;
}
