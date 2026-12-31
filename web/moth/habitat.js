import {sample} from '../world.js';
import {delta,shift} from '../fauna/ecology.js';

// Coarse resident tiles can bridge the sea with a positive interpolated
// height. Use the atlas as an independent veto even before detail arrives.
export function habitatAt(data,p,h,lake){
  const chart=data&&sample(data,p.lon,p.lat);
  const sea=!lake&&(h<=.2||chart?.id===0);
  return {h:sea?0:h,lake,wet:sea||lake};
}

export function restoreHerd(cell,land){
  // Old saves can contain rabbits planted on an ocean tile. Reopen their
  // spawn slots instead of moving them to the observer's coordinates.
  cell.animals=cell.animals.filter(a=>{
    if(!a.rabbit||a.swimming)return true;
    const g=land(a);
    if(!g?.wet)return true;
    cell.attempt=0;
    return false;
  });
  return cell;
}

// A grounded animal can lose its support when a shore tile changes or
// floods. Adapt the physical and rendered support to the bed together.
export function immersionStep(a,s,ctx,k,dt){
  const level=s.h;
  const touching=s.water&&(a.rabbit||a.swimming||a.z<=level+13*k+.1);
  if(!touching){
    if(a.swimming){delete a.exitHeight;a.swimming=false;a.vz=0;a.avoid=0;return true}
    return false;
  }
  a.swimming=true;a.mode='swim';a.leap=0;a.air=0;a.time+=dt;
  a.age+=dt;a.clock+=dt;
  a.east=a.north=0;
  const draft=(a.rabbit?21:9)*k;
  const bed=level-Math.max(0,s.depth);
  const feet=a.rabbit?0:13*k;
  const goal=Math.max(bed+feet,a.exitHeight??(level-draft));
  a.vz=(goal-a.z)*.65;
  a.z=Math.max(bed+feet,a.z+Math.max(-16,Math.min(12,a.vz))*dt);
  // Avoid stretching the limbs against the old water surface.
  s.grid.fill(a.z-feet);s.fine=null;
  // Flooded shelters may have disappeared. Probe spokes only occasionally
  // and keep the chosen shore fixed until it changes.
  if(!a.shoreCheck||a.clock>=a.shoreCheck){
    a.shoreCheck=a.clock+5;
    if(ctx.land(a.refuge)?.wet){
      for(const r of [200,600,1500]){
        let dry;
        for(let i=0;i<8&&!dry;i++){
          const q=shift(a,r*Math.cos(i*Math.PI/4),r*Math.sin(i*Math.PI/4));
          const g=ctx.land(q);
          if(g&&!g.wet&&g.h>1)dry=q;
        }
        if(dry){a.refuge=dry;break}
      }
    }
  }
  const home=delta(a,a.refuge);
  if(home.d<1){a.speed=0;return true}
  const yaw=Math.atan2(home.dx,home.dy)-a.heading;
  a.turn=Math.max(-.65,Math.min(.65,Math.atan2(Math.sin(yaw),Math.cos(yaw))));
  a.heading+=dt*a.turn;
  a.speed=Math.max(0,Math.cos(yaw))*5;
  const q=shift(a,Math.sin(a.heading)*a.speed*dt,Math.cos(a.heading)*a.speed*dt);
  const g=ctx.land(q);
  if(g&&!ctx.blocked?.(a,q,k*35)){
    if(!g.wet&&g.h>a.z-feet+2){
      a.exitHeight=g.h+feet;
    }else{
      if(g.wet)delete a.exitHeight;
      Object.assign(a,q);
    }
  }
  a.phase+=dt*.38;
  return true;
}
