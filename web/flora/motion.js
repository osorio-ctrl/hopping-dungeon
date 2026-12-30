import {offset,point} from '../magic/coordinates.js';
import {shove} from '../rocks/dynamics.js';

const {min,max,hypot,abs,ceil,floor}=Math;
const clamp01=x=>max(0,min(1,x));

// A short swept vertical capsule per body or limb. Retain geographic positions
// so moving the observer or rebasing a render tile never generates velocity.
export function contactPaths(){
  let previous=new Map();
  return (observer,state,pose,animals,stones,logs,dt,pet=[],arrows=[])=>{
    const paths=[],next=new Map();
    function add(id,q,z,r,h,push=false){
      if(!Number.isFinite(q?.lon+q?.lat+z+r+h)||r<=0)return;
      const [x,y]=offset(observer,q);
      if(x*x+y*y>42*42)return;
      const last=previous.get(id);
      next.set(id,{lon:q.lon,lat:q.lat,z});
      let [dx,dy]=last?offset(last,q):[0,0],dz=last?z-last.z:0;
      if(dt<=0||dt>.2||hypot(dx,dy,dz)>min(5,dt*52+.32))dx=dy=dz=0;
      const d=hypot(dx,dy),speed=min(16,d/max(.001,dt));
      paths.push({q,x,y,z,r,h,dx,dy,dz,d,speed,push});
    }
    if(!state.dead&&!state.deck&&!state.map&&pose){
      for(const i of [9,21,14,26]){
        const p=pose.joints?.[i],foot=i===9||i===21;
        if(!p||state.wound?.lost?.[({9:'legR',21:'legL',14:'armR',26:'armL'})[i]])continue;
        add('joint'+i,point(state,p[0],p[1]),pose.height+p[2]-(foot?.34:.1),foot?.21:.12,foot?.64:.22);
      }
      add('body',state,pose.height+.62,.32,1.3);
    }
    if(state.scout)add('scout',state.scout,state.scout.altitude-.33,.37,.7,true);
    if(state.scout||state.companion)pet.forEach((q,i)=>{
      if(i)add('wing'+i,q,q.z-.1,.14,.2);
      else if(!state.scout)add('scout',q,q.z-.27,.29,.58,true);
    });
    for(const arrow of arrows)if(arrow.origin&&!arrow.stuck){
      const [x,y,z]=arrow.p;
      add(arrow,point(arrow.origin,x,y),arrow.origin.z+z-.04,.045,.08);
    }
    for(const a of animals)if(a.contact&&!a.den&&a.fade>.01){
      const {height,size,z}=a.contact;
      add(a,a,z,min(3,max(.045,size*.24)),height,true);
      a.contact.wings?.forEach(([x,y,dz],i)=>{
        a.tipIds??=[];
        add(a.tipIds[i]??={},point(a,x,y),z+dz-.07,min(.22,size*.1),.14);
      });
    }
    for(const b of logs){
      if(b.decay||b.still>.65)continue;
      const n=min(36,max(2,ceil(hypot(...b.a.map((v,i)=>v-b.b[i]))/max(.35,b.r*1.6))));
      b.touchIds??=[];
      for(let j=0;j<=n;j++){
        const at=i=>b.a[i]+(b.b[i]-b.a[i])*j/n;
        add(b.touchIds[j]??={},point(b,at(0),at(1)),at(2)-b.r,b.r,2*b.r,true);
      }
    }
    for(const b of stones)if(b.moved&&b.sleep<=.45&&b.r>0)add(b,b,b.z,b.r,b.r*2);
    previous=next;
    return paths;
  };
}

// Nearest point of travel, with vertical overlap at the same instant.
// Drag follows travel, pressure pushes the stem away from the contact.
export function touch(p,x,y,z,h,r=0){
  const t=p.d>1e-5?clamp01(((p.x-x)*p.dx+(p.y-y)*p.dy)/(p.d*p.d)):0;
  const bottom=p.z-t*p.dz;
  if(bottom>z+h||bottom+p.h<z)return;
  const dx=x-p.x+t*p.dx,dy=y-p.y+t*p.dy,d=hypot(dx,dy),span=r+p.r;
  if(d>=span)return;
  const drag=min(.82,p.speed*.23),side=(1-.7*drag)/max(.025,d),k=drag/max(.001,p.d);
  const w=Math.sqrt(1-d/span)*clamp01((z+h-bottom)/min(.22,h));
  return {x:(side*dx+k*p.dx)*w,y:(side*dy+k*p.dy)*w,w,t};
}

export function displace(map,key,hit){
  let s=map.get(key);
  if(!s)map.set(key,s={x:0,y:0,u:0,v:0});
  if(!s.hit||hit.w>s.hit.w)s.hit=hit;
  return s;
}

// Exact critically damped oscillator under a piecewise constant load.
export function relax(s,dt,rate){
  const target=s.hit,omega=target?rate:rate*.38;
  const decay=Math.exp(-omega*dt);
  const x=s.x-(target?.x||0),y=s.y-(target?.y||0);
  const u=s.u+omega*x,v=s.v+omega*y;
  s.x+=(x+u*dt)*decay-x;s.y+=(y+v*dt)*decay-y;
  s.u=(s.u-omega*u*dt)*decay;s.v=(s.v-omega*v*dt)*decay;
  s.hit=null;
  return !!target||abs(s.x)+abs(s.y)+abs(s.u/omega)+abs(s.v/omega)>.003;
}

export function movePebbles(paths,observer,stones){
  const moving=paths.filter(p=>p.push&&p.speed>.06);
  if(!moving.length)return 0;
  let count=0;
  for(const b of stones){
    if(!(b.r>0&&b.r<1.35)||abs(b.lat-observer.lat)*111195>45)continue;
    const [x,y]=offset(observer,b);
    for(const p of moving){
      if(b.r>p.r*1.6||abs(p.x-x)>p.r+b.r+abs(p.dx)||abs(p.y-y)>p.r+b.r+abs(p.dy))continue;
      const hit=touch(p,x,y,b.z,2*b.r,b.r);
      if(!hit)continue;
      const nx=x-p.x+hit.t*p.dx,ny=y-p.y+hit.t*p.dy;
      if(nx*p.dx+ny*p.dy< -1e-6)continue;
      const m=max(.001,hypot(hit.x,hit.y)),u=hit.x/m,v=hit.y/m;
      const impulse=min(6,(p.speed*.92-b.u*u-b.v*v)/(1+(b.r/p.r)**3));
      if(impulse>.035){shove(b,u*impulse,v*impulse,impulse*.13);count++;break}
    }
  }
  return count;
}
