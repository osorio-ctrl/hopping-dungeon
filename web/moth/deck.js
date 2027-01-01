// A rigid deck frame moves with the whale. Feed the same stride, cliff
// solver and six foot IK chains as on Earth with distances in that frame.
import {M} from '../fauna/ecology.js';
import {size,survey,refine} from './range.js';
import {stride} from './travel.js';

const {sin,cos,atan2,hypot,abs,min,max}=Math;
const position=(x,z)=>({lon:x/M,lat:-z/M});
const distance=p=>[p.lon*M,-p.lat*M];
const ground=(chart,x,z)=>{
 const g=(chart.groundAt??chart.sample)(x,z);
 return Number.isFinite(g.level)&&g.level>g.height?g.level:g.height;
};
export function walkMoth(chart,q,body,input,dt){
 const m=q.mount;
 if(!m?.riding||m.a.rabbit)return;
 if(q.inside&&!q.v7||q.wall||q.flank||body.ragdoll||body.lift||q.submerged||input.dive||body.ledge){
  delete m.stride;return;
 }
 const current=(chart.groundAt??chart.sample)(q.x,q.z);
 if(current.opening||current.level>current.height||!Number.isFinite(current.height)){
  delete m.stride;return;
 }
 const k=size(m.a),r=13*k;
 const a=m.stride??={...position(q.x,q.z),heading:q.travel,altitude:q.y+r,turn:0,pitch:0,bank:0,speed:0};
 const dir=input.direction??a.heading;
 const strength=Math.min(1,input.strength||0);
 const delta=atan2(sin(dir-a.heading),cos(dir-a.heading));
 if(!a.cliff)a.heading+=delta*(1-Math.exp(-dt*8))*strength;
 const axis={x:0,y:strength*(a.cliff?cos(delta):max(0,cos(delta)))*(input.mobility??1),boost:input.run};
 const sample=p=>ground(chart,...distance(p));
 const start=q.y;
 // Reuse the lip sweep in both directions. Never step onto the dry
 // surface underneath an opening or skip across a missing chart cell.
 for(let left=dt;left>1e-7;){
  const h=min(left,1/60);left-=h;
  const old={...a,cliff:a.cliff&&{...a.cliff}};
  stride(a,h,axis,k,sample);
  const [x,z]=distance(a);
  const g=(chart.groundAt??chart.sample)(x,z);
  const lot=chart.town?.sample(x,z,q.y,g);
  if(!Number.isFinite(g.height)||lot?.blocked||lot?.town&&!Number.isFinite(lot.height)){
   m.stride=old;old.speed=0;break;
  }
  if(g.opening||g.level>g.height){
   delete m.stride;
   if(x===q.x&&z===q.z)return;
   q.x=x;q.z=z;q.y=g.level;return true;
  }
  q.x=x;q.z=z;
  q.y=a.cliff?a.altitude-r:max(g.height,a.altitude-r);
  q.travel=a.heading;q.onTown=!!lot?.town;
 }
 body.speed=abs(m.stride.speed);body.action=body.speed>.1?'Walk':'Idle';
 return body.speed>.01||abs(q.y-start)>.001;
}

// The pose worker must never rebase planted feet by the whale's global
// mileage. Only the draw matrix and global animal record use WGS84.
const scans=new WeakMap();
export function deckPose(m,chart,swimming=false){
 const k=size(m.a),a={...m.a,...position(m.x,m.z),z:m.y+13*k,cliff:m.stride?.cliff??null,
   mountedPitch:m.stride?.pitch||0,mountedBank:0,air:swimming?1:0};
 const last=scans.get(m);
 if(last&&last.chart===chart&&last.swimming===swimming&&a.clock-last.clock<.09&&
   abs(last.x-m.x)+abs(last.z-m.z)<.5&&abs(last.y-m.y)<.25)return {a,s:last.s};
 const height=(lon,lat)=>{
  const y=chart&&!swimming?ground(chart,lon*M,-lat*M):m.y;
  return Number.isFinite(y)?y:m.y;
 };
 const s=survey(a,p=>({h:height(p.lon,p.lat)}));
 refine(s,a,height);
 scans.set(m,{chart,swimming,x:m.x,y:m.y,z:m.z,clock:a.clock,s});
 return {a,s};
}
