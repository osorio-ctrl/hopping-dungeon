import {offset,point} from '../magic/coordinates.js';
import {species,displaySize} from './species.js';
const {sin,cos,abs,atan2,hypot,min,max,exp,PI}=Math;
const arc=x=>atan2(sin(x),cos(x));
const bound=(v,r)=>min(r,max(-r,v));

// Snapshot leaders before anyone moves, so formation error is independent
// of cell order. Slots are tied to identity, not camera distance.
export function flocks(rows){
  const groups=new Map(),orders=new Map();
  for(const {a} of rows){
    const s=species[a.kind];
    if(!a.herd||a.dead||a.ragdoll||s.body!=='bird'||s.grounded||s.group<2)continue;
    const key=a.kind+'/'+a.herd;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(a);
  }
  for(const birds of groups.values()){
    if(birds.length<2)continue;
    birds.sort((a,b)=>a.id<b.id?-1:1);
    const lead=birds[0],s=species[lead.kind],h=lead.heading;
    const space=max(1.05,displaySize(s)*1.18);
    for(let i=1;i<birds.length;i++){
      const a=birds[i],rank=Math.ceil(i/2),side=i%2?1:-1;
      const lateral=rank*side*space,back=rank*space*(s.id==='kelp-gull'?.92:.58);
      const [x,y]=offset(a,lead);
      const along=x*sin(h)+y*cos(h)-back,across=x*cos(h)-y*sin(h)+lateral;
      orders.set(a,{heading:h+atan2(across,max(1,s.pace*.65)+along),
        speed:min(1.38,max(.7,1+along/(s.pace*2.3))),alt:lead.alt,
        resting:lead.dry||lead.afloat,far:hypot(x,y)>space*(rank+4)});
    }
  }
  return orders;
}

// Plant batches expose the actual voxel roof and flower centres in model space.
function findSite(a,s,plants){
  const nectar=s.habit==='hover',bark=s.habit==='tap';
  let best,score=Infinity;
  for(const p of plants){
    if(!p.id||p.id===a.lastSite||p.batch?.gone?.has(p.i))continue;
    const top=nectar?p.flower:bark?p.tree&&p.height>1.5: p.canopy;
    if(!top)continue;
    const [dx,dy]=offset(a,p),r=hypot(dx,dy),yaw=atan2(dx,dy);
    const angle=abs(arc(yaw-a.heading));
    if(!nectar&&r<1.5||r>24)continue;
    const b=bark?[0,0,.39,0,0,0]:top;
    const h=p.angle||0,size=p.height;
    const reach=bark?p.radius+s.size*.34:nectar?.13:0;
    const pos=point(p,(b[0]*cos(h)-b[1]*sin(h))*size-sin(yaw)*reach,
      (b[0]*sin(h)+b[1]*cos(h))*size-cos(yaw)*reach);
    const z=p.z+(b[2]+.5*b[5])*size;
    const cost=r+angle*(nectar?.45:4)+abs(z-a.alt-a.z)*.9;
    if(cost<score){score=cost;best={...pos,z,id:p.id,bark,nectar,face:yaw}}
  }
  return best;
}

export function approachSite(a,s,g,dt,plants,action,look=null){
  if(s.habit==='hover')a.searchFlowers=!!plants;
  if(!g||(!a.site?.nest&&(!plants||s.grounded||s.surface!==false))||action==='huida'||a.attack||a.panic>0){
    if(a.site){a.site=null;a.perched=false;a.restTime=0}
    return;
  }
  a.siteWait=max(0,(a.siteWait||0)-dt);
  if(!a.site&&!a.siteWait&&(s.habit==='hover'||s.habit==='tap'||a.airTime>5+7*a.variation)){
    a.z=g.h;
    a.site=findSite(a,s,plants(a,24));
    if(!a.site)a.lastSite=null;
    a.siteWait=1.25;
  }
  const p=a.site;
  if(!p)return;
  const [x,y]=offset(a,p),r=hypot(x,y);
  p.age=(p.age||0)+dt;
  if(p.age>16||r>32||p.z<g.h-.1||!p.nest&&p.age>=(p.check||0)&&
    !Array.from(plants(p,3)).some(o=>o.id===p.id&&!o.batch?.gone?.has(o.i))){
    a.site=null;a.perched=false;a.siteWait=.65;a.restTime=0;return;
  }
  if(p.age>=(p.check||0))p.check=p.age+.65;
  const dz=p.z-g.h-a.alt,drift=r>.04?atan2(x,y):p.face;
  const error=arc((p.rest!=null&&look!=null?look:drift)-a.heading);
  a.turn+=(bound(error*1.6,1)-a.turn)*(1-exp(-dt*6));
  a.heading+=bound(error,(p.nectar?4.8:2.4)*dt);
  a.afloat=false;a.airTime=0;a.restTime=0;
  const reach=p.nectar?.09:.16;
  if(p.rest!=null||r<reach&&abs(dz)<.17){
    p.rest=(p.rest??(p.nectar?1.3:p.bark?5:4+4*a.variation))-dt;
    a.perched=a.dry=!p.nectar;a.speed=a.airspeed=0;a.turn*=exp(-dt*8);
    a.heading+=arc((look??p.face)-a.heading)*(1-exp(-dt*(look==null?5:2)));
    a.pitch*=exp(-dt*6);a.alt=p.z-g.h;a.flight=p.nectar?'flap':'folded';
    a.action=p.nectar?'libando':p.bark?'tamborileo':'posado en la copa';
    a.biting=p.nectar||p.bark&&sin(p.age*5)>-.28;
    if(p.nectar||p.bark)a.energy=min(1,a.energy+.065*dt);
    if(p.rest<=0){
      a.lastSite=p.id;a.site=null;a.perched=false;a.siteWait=p.nectar?.16:2;
      a.recover=2.5;
    }
    return [x,y];
  }
  a.perched=a.dry=false;a.flight='flap';a.action=p.nectar?'hacia una flor':'aproximación';
  const cruise=min(s.pace,max(p.nectar?.26:.58,r*1.25));
  const speed=min(cruise,max(.42,r/max(.1,abs(dz))*s.pace*.36));
  const step=min(r,dt*speed),up=bound(dz,p.nectar?dt*3.2:step*.72);
  a.alt=max(.03,a.alt+up);a.pitch+=(bound(atan2(up,max(step,.01)),.58)-a.pitch)*(1-exp(-dt*6));
  const h=p.nectar?drift:a.heading;
  a.speed=a.airspeed=speed;
  return [sin(h)*step,cos(h)*step];
}
