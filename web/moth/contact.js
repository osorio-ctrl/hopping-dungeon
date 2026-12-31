// Express local up in the moving tangent plane, as on the whale's deck.
export function supportFrame(C,origin,tilt){
  const R=C.Matrix3,M=C.Matrix4,V=C.Cartesian3;
  const z=V.normalize(new V(-tilt.east,-tilt.north,1),new V());
  const x=V.normalize(V.cross(V.UNIT_Y,z,new V()),new V());
  const y=V.cross(z,x,new V()),r=new R();
  [x,y,z].forEach((u,i)=>R.setColumn(r,i,u,r));
  return M.multiplyByMatrix3(C.Transforms.eastNorthUpToFixedFrame(origin),r,new M());
}
import {surveyHeight} from './range.js';
import {column,section} from './surface.js';
import {vertex,support,sample,Climber} from './grip.js';
import {point,offset} from '../magic/coordinates.js';
import {knockdown} from '../mage/impact.js';
import {clamp} from '../world.js';

const {sin,cos,abs,min,max,hypot}=Math;
// World-space boxes for the small patch around the walker only. Use both
// animation buffers, the wing/spine warp and the renderer's terrain support.
export function contactPatch(v,a,player,survey,riding=false){
  const u=v.u,k=u.scaleMetres,yaw=v.spine.yaw,S=sin(yaw),C=cos(yaw);
  const [x,y]=offset(a,player);
  const crown=v.pose.crown?.map((n,i)=>n*u.tween+(v.prev?.crown?.[i]??n)*(1-u.tween));
  const px=riding?(crown?.[0]??0):(x*C-y*S)/k,pz=riding?(crown?.[2]??0):(x*S+y*C)/k;
  const patch=new Map(),margin=9/k,feet=player.walkZ+player.body.lift;
  const state={...u,rabbit:a.rabbit,frames:v.frames,habit:[u.habit.x,u.habit.y,u.habit.z]};
  const sb=sin(u.bank),cb=cos(u.bank);
  const saddle=riding&&u.piloted&&!a.rabbit;
  const cp=cos(u.pitch||0),sp=sin(u.pitch||0);
  let spineTop=-Infinity;
  const scratch=new Float32Array(16),[ox,oy]=offset(survey,a);
  const height=(x,y)=>surveyHeight(survey,x+ox,y+oy);
  function scan(p,old,base){
    if(!p)return;
    const b=p.data,t=u.tween,l=old?.data??b;
    const limit=u.coverage?.y>0?b.length:p.core*16;
    for(let j=0;j<limit;j+=16){
      if(saddle&&(b[j+15]===1||b[j+15]===2||b[j+15]===8))continue;
      const rigid=a.rabbit||b[j+15]===8;
      if(rigid&&!u.bank){
        const r=margin+.5*(abs(b[j+3])+abs(b[j+6])+abs(b[j+9]));
        if(abs(px-b[j])>r+abs(l[j]-b[j]))continue;
        const h=margin+.5*(abs(b[j+5])+abs(b[j+8])+abs(b[j+11]));
        if(abs(pz-b[j+2])>h+abs(l[j+2]-b[j+2]))continue;
      }else{
        // Reject distant, already deformed boxes before evaluating corners.
        const [cx,cy,cz]=vertex(b,j,0,state);
        const span=margin+2*(hypot(b[j+3],b[j+4],b[j+5])+hypot(b[j+6],b[j+7],b[j+8])+hypot(b[j+9],b[j+10],b[j+11]));
        if(saddle){
          if(abs(cx)>span||abs(cz*cp+cy*sp)>span)continue;
        }else if(abs(px-cb*cx+sb*cy)>span||abs(pz-cz)>span)continue;
      }
      for(let n=0;n<12;n++)scratch[n]=l[j+n]+(b[j+n]-l[j+n])*t;
      scratch[15]=b[j+15];
      const vertices=[],backFrame=saddle?[]:null;
      let left=Infinity,right=-Infinity,back=Infinity,front=-Infinity,lo=Infinity,hi=-Infinity;
      for(let i=0;i<8;i++){
        const [rx,ry,Z]=vertex(scratch,0,i,state),X=rx*cb-ry*sb,Y=ry*cb+rx*sb;
        if(saddle)backFrame.push([rx,ry*cp-Z*sp,ry*sp+Z*cp]);
        const dx=(X*C+Z*S)*k,dy=(Z*C-X*S)*k;
        const ground=height(dx,dy),foot=a.rabbit?0:-13;
        const f=clamp((Y-foot)/13,0,1),w=(1-f*f*(3-2*f))*(1-u.flight);
        const tilt=(a.east||0)*dx+(a.north||0)*dy;
        const z=u.piloted&&!a.rabbit?a.z+Y*k:max(ground,a.z+Y*k+(1-w)*tilt+w*(ground-a.z-foot*k));
        vertices.push([X*k,z,Z*k]);
        left=min(left,X*k);right=max(right,X*k);back=min(back,Z*k);front=max(front,Z*k);
        lo=min(lo,z);hi=max(hi,z);
      }
      if(saddle){
        const seat=column({vertices:backFrame,id:j+base,left:-1,right:1,back:-1,front:1},0,0);
        if(seat&&seat.hi>spineTop)spineTop=seat.hi;
      }
      if(px*k<left-9||px*k>right+9||pz*k<back-9||pz*k>front+9||hi-lo<.01)continue;
      if(!riding&&(hi<feet-23||lo>feet+27))continue;
      patch.set(j+base,{id:j+base,vertices,part:b[j+15],left,right,back,front,lo,hi});
    }
  }
  scan(v.pose,v.prev,0);scan(v.shell,null,1e7);
  const perch=Number.isFinite(spineTop)?{x:-sb*cp*spineTop*k,y:-sp*spineTop*k,z:a.z+cb*cp*spineTop*k,height:spineTop*k}:null;
  return {patch,perch,mesh:{facets:patch,keys:[...patch.keys()]},rabbit:a.rabbit,seat:[px*k,pz*k],lon:a.lon,lat:a.lat,id:a.id,S,C,bonded:a.bonded,
    east:(a.east||0)+u.bank*C-Math.sin(u.pitch||0)*S,
    north:(a.north||0)-u.bank*S-Math.sin(u.pitch||0)*C};
}

function local(p,q){
  const [x,y]=offset(p,q);
  return [x*p.C-y*p.S,x*p.S+y*p.C];
}
function world(p,x,y){return point(p,x*p.C+y*p.S,y*p.C-x*p.S)}
function overlap(b,x,y,r){return x>b.left-r&&x<b.right+r&&y>b.back-r&&y<b.front+r}
const faces=['left','right','back','front'];
function side(b,x,y){
  const gaps=[x-b.left,b.right-x,y-b.back,b.front-y];
  const i=gaps.indexOf(min(...gaps));
  return {axis:i>>1,sign:i%2?1:-1,key:faces[i],gap:gaps[i]};
}
// Follow the rigid saddle relative to the live scout transform before
// any asynchronous terrain/mesh update. The animated contact corrects
// seatHeight when a new pose is available.
export function followMothSeat(s,height){
  const a=s.scout;
  if(!a?.giant||a.giant.rabbit)return false;
  const yaw=a.heading,bank=a.bank||0,pitch=a.pitch||0;
  const h=height??a.seatHeight;
  if(!Number.isFinite(h))return false;
  a.seatHeight=h;
  const x=-sin(bank)*cos(pitch)*h,y=-sin(pitch)*h;
  Object.assign(s,point(a,x*cos(yaw)+y*sin(yaw),y*cos(yaw)-x*sin(yaw)));
  s.walkZ=a.altitude+cos(bank)*cos(pitch)*h;
  s.body.vy=s.body.lift=s.body.stepOffset=s.body.stepVelocity=0;
  a.seatYaw=yaw;a.seated=true;s.travel=yaw;
  return true;
}
export function giantContact(terrain){
  let patch,standing;
  function closest(s,id){
    if(patch?.id!==id)return;
    const [x,y]=local(patch,s),foot=s.walkZ+s.body.lift;
    let nearest;
    for(const b of patch.patch.values()){
      const u=clamp(x,b.left,b.right)-x,v=clamp(y,b.back,b.front)-y;
      const z=clamp(foot+1.72,b.lo,b.hi)-foot,d=hypot(u,v,z-1.72);
      if(!nearest||d<nearest.d)nearest={x:u*patch.C+v*patch.S,y:v*patch.C-u*patch.S,z,d};
    }
    return nearest;
  }
  function bind(s,p,dt,carry){
    const h=s.supportFrame??={east:0,north:0,carry:0};
    const k=1-Math.exp(-dt*7);
    h.id=p.id;h.carry+=carry;
    h.east+=(clamp(p.east||0,-.68,.68)-h.east)*k;
    h.north+=(clamp(p.north||0,-.68,.68)-h.north)*k;
  }
  function mount(s,next,dt){
    let [x,y]=next.seat;
    let best;
    for(const box of next.patch.values()){
      if(!next.rabbit&&[1,2,8].includes(box.part))continue;
      const hit=column(box,x,y);
      if(hit&&(!best||hit.hi>best.hi))best=hit;
    }
    if(s.scout&&next.perch){
      ({x,y}=next.perch);best={hi:next.perch.z};
      s.scout.seatYaw=Math.atan2(next.S,next.C);
      if(Number.isFinite(next.perch.height))s.scout.seatHeight=next.perch.height;
    }
    if(!best)return followMothSeat(s);
    patch=next;standing=best.id;
    const dz=best.hi-s.walkZ;
    Object.assign(s,world(next,x,y));s.walkZ=best.hi;
    s.body.vy=s.body.lift=s.body.stepOffset=s.body.stepVelocity=0;
    if(s.scout){
      s.scout.seated=true;
      s.travel=Math.atan2(next.S,next.C);
    }
    bind(s,next,dt,s.scout||!Number.isFinite(dz)?0:dz);
    return true;
  }
  function surface(s,q,floor){
    if(!patch||!Number.isFinite(s.walkZ)||s.dead)return;
    const body=s.body,g=body.ledge;
    if(g?.giant&&hypot(...offset(s,q))<.35)return {height:g.z,grippable:true};
    const [x,y]=local(patch,q),z=s.walkZ+body.lift;
    let top=floor,ceiling=Infinity,box;
    for(const candidate of patch.patch.values()){
      const b=section(candidate,x,y,.22);
      if(!b)continue;
      if(b.lo>=z+2.32){ceiling=min(ceiling,b.lo);continue}
      // A descending foot is a moving wall, never an instantaneous lift
      // to the top of the animal. Resolve penetration in update().
      if(b.hi>z+.76&&q.lon===s.lon&&q.lat===s.lat)continue;
      if(b.hi>top){top=b.hi;box=b}
    }
    if(box||ceiling<Infinity)return {height:top,ceiling,grippable:!!box};
  }
  function release(s,z,hop=false){
    const b=s.body;
    b.ledge=null;b.releaseTime=.55;b.vy=hop?4:0;
    const base=terrain(s.lon,s.lat);
    s.walkZ=Number.isFinite(base)?base:z;b.lift=max(0,z-s.walkZ);
    b.action='Fall';
  }
  function climb(s,g,dt,dx=0,dy=0){
    const c=g.climber;
    if(!patch.mesh||!patch.patch.has(c.g.j)){release(s,g.z);return}
    if(c.to&&!patch.patch.has(c.to.j))c.to=null;
    const n=sample(c.g,patch.mesh).n;
    const hit=c.step(patch.mesh,dt,dx,dy,{right:[-n[2],0,n[0]],up:[0,1,0]});
    const p=hit.p.map((v,i)=>v+((hit.other?.[i]??v)-v)*hit.k);
    const [nx,ny,nz]=hit.n;
    const dir=Math.atan2(patch.S,patch.C)+Math.atan2(-nx,-nz);
    const x=p[0]+nx*.43,y=p[2]+nz*.43;
    const z=p[1]-1.96;
    const floor=terrain(s.lon,s.lat);
    if(dy<0&&z<=floor){release(s,floor);return}
    if(ny>.7||dy>0&&c.blocked){
      const q=world(patch,p[0]-nx*.55,p[2]-nz*.55);
      const step=surface({...s,body:{lift:0},walkZ:p[1]+.65},q,floor);
      if(step?.grippable&&abs(step.height-p[1])<1.4){
        Object.assign(s,q);s.walkZ=step.height;s.body.ledge=null;s.body.action='Idle';return;
      }
    }
    bind(s,patch,dt,z-g.z);
    Object.assign(s,world(patch,x,y));s.walkZ=g.z=z;
    g.dir=s.travel=s.body.direction=dir;g.id=c.g.j;
    g.phase=(c.count+c.phase)*Math.PI;g.progress=.09+.065*cos(g.phase);
    g.gap=1.96+.1*sin(g.phase);
  }
  function control(s,input,dt){
    if(input.strength||input.jump||input.dodge||input.dive)delete s.perch;
    const b=s.body,g=b.ledge;
    if(!patch||b.swimming||b.ragdoll||b.releaseTime>0||g&&!g.giant)return false;
    const [x,y]=local(patch,s),z=s.walkZ+b.lift;
    if(g){
      const box=patch.patch.get(g.id);
      if(!box||!input.arms||input.jump||input.dodge||input.dive){
        release(s,g.z,input.jump);return true;
      }
      if(g.climber){
        climb(s,g,dt,input.x||0,input.y||0);return true;
      }
      const dy=clamp(input.y,-1,1)*dt*4.6;
      g.z+=dy;g.phase+=dy*3.7;g.gap=2.16+.15*sin(g.phase);
      g.progress=.09+.065*cos(g.phase);
      const foot=terrain(s.lon,s.lat);
      if(g.z<=foot&&dy<0){release(s,foot);return true}
      if(g.z>=box.hi-.1){
        const q=point(s,sin(g.dir)*.86,cos(g.dir)*.86);
        const next=surface({...s,body:{lift:0},walkZ:box.hi},q,foot);
        if(next&&next.height>box.hi+.76){
          const [u,v]=local(patch,q);
          for(const n of patch.patch.values())if(n.hi===next.height&&overlap(n,u,v,.22)){g.id=n.id;break}
        }else{
          Object.assign(s,q);s.walkZ=box.hi;b.ledge=null;b.lift=b.vy=0;b.action='Idle';
        }
      }
      return true;
    }
    if(!input.arms||!input.strength||(!input.jump&&b.lift<.1))return false;
    if(patch.mesh){
      const dir=input.direction-Math.atan2(patch.S,patch.C),dx=sin(dir),dy=cos(dir);
      const grip=support(patch.mesh,[x+dx*.54,z+1.96,y+dy*.54],[-dx,0,-dy],[x,z+1.24,y],1.45);
      if(!grip)return false;
      const hit=sample(grip,patch.mesh);
      if(abs(hit.n[1])>.75||hypot(hit.p[0]-x,hit.p[2]-y)>1.1)return false;
      const climber=new Climber();climber.attach(grip);
      b.ledge={giant:true,id:grip.j,climber,z,reach:.43,gap:1.96,phase:0,progress:0,offset:0};
      b.lift=b.vy=b.buffer=b.stepOffset=b.stepVelocity=b.speed=0;b.action='Fall';
      climb(s,b.ledge,0);return true;
    }
    let best,wall;
    for(const n of patch.patch.values()){
      if(n.hi<z+.78||n.lo>z+2.3||!overlap(n,x,y,.97))continue;
      const d=side(n,x,y),dir=Math.atan2(patch.S,patch.C)+(d.axis?0:Math.PI/2)+(d.sign>0?Math.PI:0);
      if(cos(dir-input.direction)<.35||best&&best.gap>=d.gap)continue;
      best={...d,dir};wall=n;
    }
    if(!wall)return false;
    b.ledge={...best,giant:true,id:wall.id,z,reach:.47,gap:2.16,phase:0,progress:0,offset:0};
    b.action='Fall';b.direction=s.travel=best.dir;s.walkZ=z;
    b.lift=b.vy=b.buffer=b.stepOffset=b.stepVelocity=b.speed=0;
    return true;
  }
  function update(s,next,dt){
    const prev=patch,b=s.body;
    if(s.supportFrame&&(!next||s.supportFrame.id!==next.id||b.lift||b.ragdoll||standing==null&&!b.ledge?.giant))delete s.supportFrame;
    patch=next;
    if(!patch||(prev&&prev.id!==patch.id)||s.dead){
      if(standing!=null&&!s.scout&&!s.deck&&!s.free&&!s.dead&&!b.lift&&!b.ledge&&Number.isFinite(s.walkZ)){
        const ground=terrain(s.lon,s.lat);
        if(Number.isFinite(ground)&&ground<s.walkZ-.8)release(s,s.walkZ);
      }
      standing=null;
      if(b.ledge?.giant)release(s,b.ledge.z);
      return;
    }
    const g=b.ledge?.giant?b.ledge:null;
    let [x,y]=local(patch,s),z=s.walkZ+b.lift;
    const carried=standing!=null&&!b.lift&&!b.vy&&!b.ledge;
    const id=g?.id??standing,n=patch.patch.get(id),o=prev?.patch.get(id);
    standing=null;
    if(g?.climber){climb(s,g,0);return}
    if(g&&!n){release(s,g.z);return}
    if(n&&o&&(g||!b.lift&&!b.vy&&!b.ragdoll)){
      const yaw=Math.atan2(patch.S*prev.C-patch.C*prev.S,patch.C*prev.C+patch.S*prev.S);
      if(Number.isFinite(s.heading))s.heading+=yaw;
      if(!g&&Number.isFinite(s.travel))s.travel+=yaw;
      const [u,v]=local(prev,s);
      x=u+(n.left+n.right-o.left-o.right)*.5;
      y=v+(n.back+n.front-o.back-o.front)*.5;
      if(g){
        if(g.axis)y=n[g.key]+.42*g.sign;else x=n[g.key]+.42*g.sign;
        const dz=(n.hi+n.lo-o.hi-o.lo)*.5;
        g.z+=dz;bind(s,patch,dt,dz);
        g.dir=Math.atan2(patch.S,patch.C)+(g.axis?0:Math.PI/2)+(g.sign>0?Math.PI:0);
        s.travel=b.direction=g.dir;s.walkZ=g.z;
        Object.assign(s,world(patch,x,y));return;
      }
      if(n.vertices&&o.vertices){
        const old=column(o,u,v);
        if(old?.ref&&abs(z-old.hi)<1.1){
          const {p}=sample(old.ref,patch.mesh);
          bind(s,patch,dt,p[1]-z);z=s.walkZ=p[1];x=p[0];y=p[2];
          Object.assign(s,world(patch,x,y));
        }else [x,y]=local(patch,s);
      }else if(abs(z-o.hi)<1.1&&overlap(n,x,y,.23)){
        bind(s,patch,dt,n.hi-o.hi);z=s.walkZ=n.hi;Object.assign(s,world(patch,x,y));
      }
      else [x,y]=local(patch,s);
    }
    if(g||b.ledge||b.swimming)return;
    let closing=0,hit=false,top=-Infinity;
    for(const candidate of patch.patch.values()){
      const box=section(candidate,x,y,.23);
      if(!box||box.lo>=z+2.32||box.hi<z-.32)continue;
      if(box.hi<=z+.72){
        if(!b.lift&&box.hi>top){standing=box.id;top=box.hi}
        continue;
      }
      const old=prev?.patch.get(box.id);
      if(old)closing=max(closing,(old.lo-box.lo)/max(dt,.001));
      hit=true;
    }
    if(!hit){
      if(standing!=null)s.walkZ=top;
      else if(carried){
        const ground=terrain(s.lon,s.lat);
        if(Number.isFinite(ground)&&ground<z-.8)release(s,z);
      }
      return;
    }
    standing=null;
    // Find the outside of the *union* of neighbouring voxels. Pushing out
    // of each box independently can trap a capsule between adjacent paws.
    let escape;
    for(const [i,key] of faces.entries()){
      const sign=i%2?1:-1;
      let u=x,v=y;
      for(let pass=0;pass<12;pass++){
        let moved=false;
        for(const box of patch.patch.values()){
          const cut=section(box,u,v,.23);
          if(!cut||cut.hi<=z+.72||cut.lo>=z+2.32)continue;
          if(i<2)u=box[key]+.25*sign;else v=box[key]+.25*sign;
          moved=true;
        }
        if(!moved)break;
      }
      const d=hypot(u-x,v-y);
      if(escape&&escape.cost<=d)continue;
      const q=world(patch,u,v),h=terrain(q.lon,q.lat);
      if(!Number.isFinite(h))continue;
      const cost=d+max(0,h-z-1.1)*6;
      if(!escape||cost<escape.cost)escape={cost,d,q,h};
    }
    if(!escape)return;
    const {q,d,h}=escape,[dx,dy]=offset(s,q);
    const length=max(.001,d),power=min(24,max(closing,length/max(.001,dt)));
    Object.assign(s,q);
    if(h<z-.8){s.walkZ=h;b.lift=z-h}
    if(!patch.bonded&&power>11.5)knockdown(b,[dx/length*power,dy/length*power,2],0,s.travel);
  }
  return {mount,update,surface,control,closest,get count(){return patch?.patch.size??0}};
}
