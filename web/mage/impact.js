import {clamp} from '../world.js';
import {point,offset} from '../magic/coordinates.js';

const {sin,cos,hypot,exp,min,max,abs}=Math;
const standingHip=1.252,headOffset=1.45,skull=.52;
const standingHeight=standingHip+headOffset+skull;
// Keep terrain callbacks out of the serializable locomotion state.
export const contactSpace=new WeakMap();

// The impulse moves the centre of mass. It never supplies a yaw or roll.
export function knockdown(b,push,fall=0,bearing=b.direction){
  const speed=hypot(...push);
  if(b.swimming||b.ragdoll||b.recoverLock>0||!Number.isFinite(speed)||
    (speed<11.5&&fall<15.5))return false;
  const dir=bearing??0;
  const angle=hypot(push[0],push[1])>.2?Math.atan2(push[0],push[1]):b.speed>.1?b.direction:dir;
  const forward=fall?clamp(b.speed*.8+fall*.16,2.8,8):clamp(hypot(push[0],push[1])*.68,1,15);
  const ex=sin(angle),ny=cos(angle);
  b.ragdoll={dir,ex,ny,vx:ex*forward,vy:ny*forward,tilt:dir-angle,
    lean:0,hip:standingHip,plant:0,extension:0,contact:0,recovery:0};
  b.vy=fall?min(3.2,fall*.14):clamp(push[2]*.68+2.8,1.8,11);
  b.direction=dir;b.ledge=null;b.autoJump=false;
  b.roll=b.stroke=b.grace=b.buffer=0;b.action='Fall';
  return true;
}

// Critically damped joint drives. Progress follows the remaining distance
// to support, including when a collision stops a joint before its goal.
function drive(r,key,target,k,h){
  const rate=key+'Rate',v=r[rate]||0,d=r[key]-target,f=exp(-k*h);
  r[key]=target+(d+(v+k*d)*h)*f;
  r[rate]=(v-k*(v+k*d)*h)*f;
}

// Sweep the hip, shoulders and skull in the direction of the fall.
// A small per-frame cache shares samples between the sweep and the IK.
function environment(sample,p){
  const origin={lon:p.lon,lat:p.lat},cache=new Map();
  return (x,y)=>{
    const key=Math.round(x*1e5)*1e7+Math.round(y*1e5);
    if(!cache.has(key)){
      const q=point(origin,x,y);
      cache.set(key,sample(q.lon,q.lat));
    }
    return cache.get(key);
  };
}
function clearance(r,at,x,y,base,lean,hip,normal,contacts){
  const rise=cos(lean),reach=sin(lean);
  let gap=Infinity;
  function check(along,side,low,high){
    const u=r.ex*along+r.ny*side,v=r.ny*along-r.ex*side;
    const q=at(x+u,y+v);
    // The floor can change under an already extended limb while falling.
    // Track each penetration separately when comparing two recovery poses.
    const depth=Number.isFinite(q.height)?max(0,q.height-base-low-.015):Infinity;
    if(contacts){
      contacts.push(depth,max(0,base+high-(q.ceiling??Infinity)));
      return true;
    }
    if(depth>0){
      if(normal){const d=hypot(u,v)||1;normal.x=-u/d;normal.y=-v/d}
      return false;
    }
    gap=min(gap,(q.ceiling??Infinity)-base-high);
    return true;
  }
  const head=hip+headOffset*rise,tip=headOffset*reach;
  const chest=hip+.82*rise;
  for(const side of [-1,1]){
    // Clearance for the resting hands is relative to the facing, which
    // can be perpendicular to the impulse when the hit comes from a flank.
    const palm=side*(r.tucked?.43:.79);
    // The knees and soles conform to the slope independently. Sweeping a
    // flat plate under both at ankle height pushes a resting body downhill.
    if(!check(-sin(r.tilt)*palm,cos(r.tilt)*palm,hip-.08,hip+.35)||
       !check(0,side*.38,hip-.16,hip+.37)||
       !check(.82*reach,side*(r.tucked?.47:.68),max(.02,chest-.49),chest+.49)||
       !check(tip,side*.39,max(.02,head-skull),head+skull))return -Infinity;
  }
  if(!check(-.42,0,hip-.16,hip+.36)||!check(0,0,.14,head+skull)||
     !check(.8*reach,0,max(.02,chest-.43),chest+.43)||
     !check(tip,0,max(.02,head-skull),head+skull)||
     !check(tip+.49,0,max(.02,head-skull),head+skull))return -Infinity;
  return gap;
}

// If already embedded in a step, allow the body to retract towards the
// verified standing pose only when no other contact gets worse.
function retracting(r,at,x,y,base,lean,hip){
  const before=[],after=[];
  clearance(r,at,x,y,base,lean,hip,null,before);
  clearance(r,at,x,y,base,r.lean,r.hip,null,after);
  return after.every((v,i)=>v<=before[i]+1e-7)&&
    (after.some((v,i)=>v<before[i])||r.lean<lean&&r.hip>=hip);
}

// Find a reachable patch to get up under a low overhang. Never warp
// directly to it: the same swept contacts apply to every centimetre.
function seekRoom(r,at,x,y,floor){
  for(const d of [.5,1,1.5,2])for(let i=0;i<8;i++){
    const a=r.dir+i*Math.PI/4,u=sin(a),v=cos(a);
    const q=at(x+d*u,y+d*v);
    if(abs(q.height-floor.height)>.15||q.water||q.ceiling-q.height<standingHeight)continue;
    if(clearance(r,at,x+d*u,y+d*v,q.height,0,standingHip)>=0){
      r.vx=u*.85;r.vy=v*.85;return;
    }
  }
}

// A real foothold is the last resort for a closed pocket. Key it by
// body and place so a moving deck's per-frame chart cannot reuse it.
const footholds=new WeakMap();
export function rememberFooting(b,p){
  let q=footholds.get(b);
  if(!q){q={};footholds.set(b,q)}
  q.place=p;q.lon=p.lon;q.lat=p.lat;
}
function standUp(b){
  b.ragdoll=null;b.recoverLock=.4;b.action='Idle';b.speed=b.vy=b.lift=0;
}

// A blocked root can prevent the physics step entirely. A trapped limb
// can also oscillate in place, repeatedly resetting the contact timer.
// Measure net motion and the best get-up progress, not just velocity.
const rings=[0,.25,.5,.85,1.2,1.6,2.1,2.7,3.4,4.2];
function stalled(b,p,r,dt,at,floor,dx,dy){
  const blocked=!Number.isFinite(floor.height);
  if(!blocked&&(b.lift>.12||Math.abs(b.vy)>1||floor.water)){
    r.stall=null;return false;
  }
  const w=r.stall??={x:0,y:0,time:0,best:0,ring:0};
  w.x+=dx;w.y+=dy;w.time+=dt;
  if(hypot(w.x,w.y)>.45||r.recovery>w.best+.08){
    w.x=w.y=w.time=w.ring=0;w.best=r.recovery;
  }
  if(w.time<(blocked?.4:1.6))return false;
  // Bound the extra work to one ring per frame, only as a last resort.
  const d=rings[w.ring++],pose={...r,tucked:true};
  for(let i=0;i<(d?16:1);i++){
    const a=r.dir+i*Math.PI/8,u=sin(a),v=cos(a),x=dx+d*u,y=dy+d*v;
    const q=at(x,y);
    if(!Number.isFinite(q.height)||q.water||q.ceiling-q.height<standingHeight||
       clearance(pose,at,x,y,q.height,0,standingHip)<0)continue;
    // Trace back to the root. Allow leaving an existing overlap, never
    // entering another obstacle or crossing a cliff to reach a free patch.
    let prev=floor.height,valid=true;
    const steps=Math.ceil(d/.07);
    for(let j=1;j<=steps;j++){
      const s=at(dx+d*u*j/steps,dy+d*v*j/steps);
      if(!Number.isFinite(prev)&&!Number.isFinite(s.height))continue;
      if(!Number.isFinite(s.height)||s.water||s.ceiling-s.height<1.4||
         Number.isFinite(prev)&&abs(s.height-prev)>.76){valid=false;break}
      prev=s.height;
    }
    if(!valid)continue;
    Object.assign(p,point(p,x,y));p.travel=r.dir;
    if(blocked&&b.lift>.12){r.stall=null;return true}
    standUp(b);return true;
  }
  if(w.ring===rings.length){
    w.ring=0;w.time=0;
    const last=footholds.get(b);
    if(last?.place===p){
      const [x,y]=offset(p,last);
      if(hypot(x,y)>25)return false;
      const q=at(x,y);
      if(Number.isFinite(q.height)&&!q.water&&clearance(pose,at,x,y,q.height,0,standingHip)>=0){
        p.lon=last.lon;p.lat=last.lat;p.travel=r.dir;
        standUp(b);return true;
      }
    }
  }
  return false;
}

export function tumble(b,p,dt,sample,floor,input={}){
  const r=b.ragdoll,steps=max(1,Math.ceil(dt*max(100,hypot(r.vx,r.vy)/.075))),h=dt/steps;
  const at=environment(sample,p);
  if(!Number.isFinite(floor.height))return stalled(b,p,r,dt,at,floor,0,0);
  let x=0,y=0;
  function slide(dx,dy){
    const next=at(x+dx,y+dy),base=floor.height+b.lift;
    if(!Number.isFinite(next.height)||next.height>base+.14||
       clearance(r,at,x+dx,y+dy,max(base,next.height),r.lean,r.hip)<0)return false;
    // Follow a continuous downhill contact. Treating every millimetre of
    // descent as free fall resets friction and the get-up solver forever.
    const drop=base-next.height;
    const grounded=!b.lift&&b.vy<=0&&drop<=hypot(dx,dy)*1.1+.0001;
    x+=dx;y+=dy;b.lift=grounded?0:max(0,drop);floor=next;
    return true;
  }
  for(let n=0;n<steps;n++){
    if(hypot(r.vx,r.vy)>.012){
      // Discard only the blocked component, preserving tangential travel.
      if(r.vx&&!slide(r.vx*h,0))r.vx=0;
      if(r.vy&&!slide(0,r.vy*h))r.vy=0;
    }
    // A hit can start closer to a wall than the outstretched body fits.
    // Resolve that existing overlap gradually, even when a full step fails.
    const normal={};
    let room=clearance(r,at,x,y,floor.height,r.lean,r.hip,normal);
    if(room===-Infinity&&clearance(r,at,x,y,floor.height+b.lift,r.lean,r.hip)<0){
      const dx=normal.x*h*1.8,dy=normal.y*h*1.8,next=at(x+dx,y+dy);
      if(Number.isFinite(next.height)&&abs(next.height-floor.height)<.16){
        // Small corrections of an existing overlap are not new falls.
        if(b.lift>0||b.vy>0)b.lift=max(0,b.lift+floor.height-next.height);
        x+=dx;y+=dy;floor=next;
        room=clearance(r,at,x,y,floor.height,r.lean,r.hip);
      }
    }
    const base=floor.height;
    b.lift+=b.vy*h-7.5*h*h;b.vy-=15*h;
    if(room>=0&&b.lift>room){b.lift=room;b.vy=min(0,b.vy)}
    else if(room<0&&Number.isFinite(floor.ceiling)){
      const limit=max(0,floor.ceiling-base-r.hip-headOffset*cos(r.lean)-skull);
      if(b.lift>limit){b.lift=limit;b.vy=min(0,b.vy)}
    }
    if(b.lift<=0){
      if(b.vy< -1.5)b.landing={speed:-b.vy};
      b.lift=0;
      if(floor.water){
        Object.assign(p,point(p,x,y));
        b.entry={x:r.vx,y:r.vy,age:0};b.swimming=true;b.sink=max(0,-b.vy);
        b.vy=0;b.ragdoll=null;b.action='Swim';return true;
      }
      b.vy=0;r.contact+=h;
      const drag=exp(-h*6);
      r.vx*=drag;r.vy*=drag;
    }else r.contact=0;
    const settled=r.contact>.29&&hypot(r.vx,r.vy)<.6;
    let clear=settled&&clearance(r,at,x,y,base,0,standingHip)>=0;
    if(settled&&!clear&&!r.tucked&&r.contact>.5){
      // Elbows can fold against the chest in a confined landing. Keep
      // testing shoulders, skull, the floor and the full standing height.
      r.tucked=true;
      clear=clearance(r,at,x,y,base,0,standingHip)>=0;
    }
    if(settled&&!clear&&n===0&&r.contact>=(r.searchAt||0)){
      // In an enclosed passage keep low and let the player crawl out.
      if(input.strength>.1&&Number.isFinite(input.direction)){
        r.vx=sin(input.direction);r.vy=cos(input.direction);
      }else seekRoom(r,at,x,y,floor);
      r.searchAt=r.contact+.14;
    }
    drive(r,'plant',settled?1:0,15,h);
    const supported=clamp((r.plant-.42)/.56,0,1)*(r.support??1);
    drive(r,'extension',clear?supported:0,11,h);
    const lean=r.lean,hip=r.hip;
    const target=(b.lift?.82:1.51)-.68*r.plant*r.plant;
    drive(r,'lean',max(0,target)*(1-r.extension),r.plant?13:16,h);
    const bent=.49+(standingHip-.49)*cos(r.lean);
    const crouch=.57+(standingHip-.57)*r.extension;
    drive(r,'hip',bent+(crouch-bent)*r.plant,18,h);
    const gap=clearance(r,at,x,y,base+b.lift,r.lean,r.hip);
    // Under an existing overhang allow motion that reduces penetration.
    if(gap<0&&gap<=room-b.lift&&!(clear&&room===-Infinity&&r.lean<=lean&&
       retracting(r,at,x,y,base,lean,hip))){
      // A wall stops the tilt. The hips can still sink against it.
      r.lean=lean;r.leanRate=0;
      if(clearance(r,at,x,y,base+b.lift,lean,r.hip)<0&&
         !(clear&&room===-Infinity&&r.hip>hip&&retracting(r,at,x,y,base,lean,hip))){
        r.hip=hip;r.hipRate=0;
      }
    }
    r.recovery=min(r.extension,clamp((r.hip-.57)/(standingHip-.57),0,1),1-r.lean/1.51);
    if(clear&&r.recovery>.992){
      standUp(b);
      break;
    }
  }
  if(b.ragdoll&&stalled(b,p,r,dt,at,floor,x,y))return true;
  Object.assign(p,point(p,x,y));p.travel=r.dir;
  if(b.ragdoll){
    b.speed=hypot(r.vx,r.vy);b.action='Fall';
    const c=cos(r.dir),s=sin(r.dir),base=floor.height+b.lift;
    // Keep planted effectors fixed in the world as the pelvis slides.
    if(r.links)for(const link of Object.values(r.links)){
      if(link.anchor){
        link.anchor[0]+=c*x-s*y;
        link.anchor[2]-=s*x+c*y;
        if(r.plant<.05&&b.speed>.6)link.anchor=null;
      }
    }
    contactSpace.set(r,(u,v)=>{
      const q=at(x-c*u+s*v,y+s*u+c*v);
      return {lo:q.height-base,hi:(q.ceiling??Infinity)-base};
    });
  }
  return !!(x||y);
}
