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
import {vertex} from './grip.js';
import {point,offset} from '../magic/coordinates.js';
import {knockdown} from '../mage/impact.js';
import {clamp} from '../world.js';

const {sin,cos,abs,min,max,hypot}=Math;
// World-space boxes for the small patch around the walker only. Use both
// animation buffers, the wing/spine warp and the renderer's terrain support.
export function contactPatch(v,a,player,survey){
  const u=v.u,k=u.scaleMetres,yaw=v.spine.yaw,S=sin(yaw),C=cos(yaw);
  const [x,y]=offset(a,player),px=(x*C-y*S)/k,pz=(x*S+y*C)/k;
  const patch=new Map(),margin=9/k,feet=player.walkZ+player.body.lift;
  const state={...u,rabbit:a.rabbit,frames:v.frames,habit:[u.habit.x,u.habit.y,u.habit.z]};
  const sb=sin(u.bank),cb=cos(u.bank);
  const scratch=new Float32Array(16),[ox,oy]=offset(survey,a);
  const height=(x,y)=>surveyHeight(survey,x+ox,y+oy);
  function scan(p,old,base){
    if(!p)return;
    const b=p.data,t=u.tween,l=old?.data??b;
    for(let j=0;j<p.core*16;j+=16){
      const rigid=a.rabbit||b[j+15]===8;
      if(rigid){
        const r=margin+.5*(abs(b[j+3])+abs(b[j+6])+abs(b[j+9]));
        if(abs(px-b[j])>r+abs(l[j]-b[j]))continue;
        const h=margin+.5*(abs(b[j+5])+abs(b[j+8])+abs(b[j+11]));
        if(abs(pz-b[j+2])>h+abs(l[j+2]-b[j+2]))continue;
      }else{
        // Reject distant, already deformed boxes before evaluating corners.
        const [cx,cy,cz]=vertex(b,j,0,state);
        const span=margin+2*(hypot(b[j+3],b[j+4],b[j+5])+hypot(b[j+6],b[j+7],b[j+8])+hypot(b[j+9],b[j+10],b[j+11]));
        if(abs(px-cb*cx+sb*cy)>span||abs(pz-cz)>span)continue;
      }
      for(let n=0;n<12;n++)scratch[n]=l[j+n]+(b[j+n]-l[j+n])*t;
      scratch[15]=b[j+15];
      let left=Infinity,right=-Infinity,back=Infinity,front=-Infinity,lo=Infinity,hi=-Infinity;
      for(let i=0;i<8;i++){
        const [rx,ry,Z]=vertex(scratch,0,i,state),X=rx*cb-ry*sb,Y=ry*cb+rx*sb;
        const dx=(X*C+Z*S)*k,dy=(Z*C-X*S)*k;
        const ground=height(dx,dy),foot=a.rabbit?0:-13;
        const f=clamp((Y-foot)/13,0,1),w=(1-f*f*(3-2*f))*(1-u.flight);
        const tilt=(a.east||0)*dx+(a.north||0)*dy;
        const z=max(ground,a.z+Y*k+(1-w)*tilt+w*(ground-a.z-foot*k));
        left=min(left,X*k);right=max(right,X*k);back=min(back,Z*k);front=max(front,Z*k);
        lo=min(lo,z);hi=max(hi,z);
      }
      if(px*k<left-9||px*k>right+9||pz*k<back-9||pz*k>front+9||hi-lo<.01)continue;
      if(hi<feet-14||lo>feet+18)continue;
      patch.set(j+base,{id:j+base,left,right,back,front,lo,hi});
    }
  }
  scan(v.pose,v.prev,0);scan(v.shell,null,1e7);
  return {patch,lon:a.lon,lat:a.lat,id:a.id,S,C,bonded:a.bonded,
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
  function surface(s,q,floor){
    if(!patch||!Number.isFinite(s.walkZ)||s.dead)return;
    const body=s.body,g=body.ledge;
    if(g?.giant)return {height:g.z,grippable:true};
    const [x,y]=local(patch,q),z=s.walkZ+body.lift;
    let top=floor,ceiling=Infinity,box;
    for(const b of patch.patch.values()){
      if(!overlap(b,x,y,.22))continue;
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
  function control(s,input,dt){
    const b=s.body,g=b.ledge;
    if(!patch||b.swimming||b.ragdoll||b.releaseTime>0||g&&!g.giant)return false;
    const [x,y]=local(patch,s),z=s.walkZ+b.lift;
    if(g){
      const box=patch.patch.get(g.id);
      if(!box||!input.arms||input.jump||input.dodge||input.dive){
        release(s,g.z,input.jump);return true;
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
      standing=null;
      if(b.ledge?.giant)release(s,b.ledge.z);
      return;
    }
    const g=b.ledge?.giant?b.ledge:null;
    let [x,y]=local(patch,s),z=s.walkZ+b.lift;
    const id=g?.id??standing,n=patch.patch.get(id),o=prev?.patch.get(id);
    standing=null;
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
      if(abs(z-o.hi)<1.1&&overlap(n,x,y,.23)){
        bind(s,patch,dt,n.hi-o.hi);z=s.walkZ=n.hi;Object.assign(s,world(patch,x,y));
      }
      else [x,y]=local(patch,s);
    }
    if(g||b.ledge||b.swimming)return;
    let closing=0,hit=false,top=-Infinity;
    for(const box of patch.patch.values()){
      if(!overlap(box,x,y,.23)||box.lo>=z+2.32||box.hi<z-.32)continue;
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
          if(box.hi<=z+.72||box.lo>=z+2.32||!overlap(box,u,v,.23))continue;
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
  return {update,surface,control,closest,get count(){return patch?.patch.size??0}};
}
