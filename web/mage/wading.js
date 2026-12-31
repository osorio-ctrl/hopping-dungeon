// Rest pose in errant.js, in physical metres. Ignore screen-space enlargement.
export const chest=34/40*2.15;
export const swimLift=(deck,blend)=>Number.isFinite(deck?.lake)?(chest-.805)*blend:0;
export function swimDepth(depth,swimming=false){
  return depth>=(swimming?chest-.32:chest);
}

// Keep a continuous support for step and jump tests across the waterline.
// During the stroke transition, ease the animated origin up to the surface.
export function footing(level,depth,swimming=false){
  const column=Math.max(0,depth);
  return {height:level-Math.min(column,chest),water:swimDepth(column,swimming),level,column};
}

// A prone swimmer's root stops 1.5 metres above the substrate in buoyancy().
// Move the reference point with the same blend that unfolds the legs.
export const trimHeight=1.5;
export function bedFooting(pad,rock){
  const column=rock.cave?-rock.floor:Math.min(pad.column,-rock.floor);
  return {...pad,height:pad.level-column,column,water:false,ceiling:pad.level+rock.ceiling};
}
export function plantFeet(body,column,ceiling,axis,dt){
  body.pushTime=Math.max(0,(body.pushTime||0)-dt);
  if(!body.swimming||body.pushTime||axis<0||body.sink<-.05||body.ragdoll||
     !Number.isFinite(column)||column<chest||ceiling+column<2.52||
     body.depth<column-trimHeight-.012)return false;
  body.onBed=true;body.swimming=false;
  body.depth=column;body.sink=body.bob=body.stroke=0;
  body.entry=null;body.holdDepth=false;
  body.action=body.speed>.06?'Walk':'Idle';
  return true;
}
export function pushOff(body){
  body.onBed=false;body.swimming=true;
  body.pushTime=.48;body.sink=-4.3;
  body.depth=Math.max(0,body.depth-trimHeight);
  body.holdDepth=false;body.action='Swim';
  body.lift=body.vy=body.buffer=body.grace=0;
}
export function swimOrigin(support,body){
  const blend=body.immersionBlend||0;
  if(body.onBed)return support.height+trimHeight*blend;
  if(body.pushTime&&support.water)return support.level-body.depth-trimHeight*(1-blend);
  return support.height+((support.level??support.height)-support.height)*blend-(body.depth||0);
}
