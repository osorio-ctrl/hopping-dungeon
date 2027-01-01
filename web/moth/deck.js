// The dorsal chart is already in metres. Follow its half-metre voxels
// directly, keeping the survey for the six feet in the animal's frame.
import {M} from '../fauna/ecology.js';
import {size,survey,refine} from './range.js';

const {sin,cos,atan2,hypot,abs,min,max}=Math;
const position=(x,z)=>({lon:x/M,lat:-z/M});
function tread(chart,x,z,y,leaveDock=false){
 const g=(chart.groundAt??chart.sample)(x,z);
 let h=chart.town?.sample(x,z,y,g)??g;
 // A slope can put the head into a bridge after the initial foot probe.
 // Validate the resolved height before committing the step.
 if(chart.town?.sample&&Number.isFinite(h.height)&&h.height!==y)
   h=chart.town.sample(x,z,h.height,g)??g;
 if(h.blocked||h.opening||!Number.isFinite(h.height)||h.level>h.height)return;
 if(!leaveDock&&chart.landing&&abs(x-chart.landing.x)<7&&abs(z-chart.landing.z)<6)return;
 return h;
}
const slide=[0,.52,-.52,1,-1,1.36,-1.36];
export function walkMoth(chart,q,body,input,dt){
 const m=q.mount;
 if(!m?.riding||m.a.rabbit)return;
 if(q.inside&&!q.v7||q.wall||q.flank||body.ragdoll||body.lift||q.submerged||input.dive||body.ledge){
   delete m.stride;return;
 }
 const k=size(m.a),r=13*k;
 const a=m.stride??={heading:q.travel,turn:0,pitch:0,bank:0,speed:0};
 const dir=input.direction??a.heading;
 const strength=min(1,input.strength||0)*(input.mobility??1);
 const speed=strength*(input.run?10:6)*k;
 let travelled=0;
 for(let left=dt;left>1e-8;){
   const t=min(left,1/60,.32/max(1,speed,a.speed));left-=t;
   a.speed+=(speed-a.speed)*(1-Math.exp(-t*(strength?10:19)));
   if(a.speed<.025)a.speed=0;
   const length=a.speed*t;
   if(a.cliff){
     // Only an actual step at the next voxel can start a vertical run.
     // A reverse command backs down the same face without a position snap.
     const w=a.cliff,axis=strength?cos(dir-w.dir):0;
     // A crosswise command must not strand the rider on the face.
     if(strength&&abs(axis)<.32&&abs(q.y-w.start)<.4){a.cliff=null;continue}
     const target=axis<0?w.start:w.end;
     const dy=Math.sign(target-q.y)*min(abs(target-q.y),(strength?max(.32,abs(axis)):0)*length);
     q.y+=dy;travelled+=abs(dy);
     a.pitch+=(w.sign*1.18-a.pitch)*(1-Math.exp(-t*8));
     if(abs(q.y-target)<1e-6){
       if(target===w.end){q.x=w.x;q.z=w.z;q.onTown=w.town}
       a.cliff=null;
     }
     continue;
   }
   const delta=atan2(sin(dir-a.heading),cos(dir-a.heading));
   if(strength)a.heading+=delta*(1-Math.exp(-t*10));
   const angle=strength?dir:a.lastDir??a.heading;
   const current=tread(chart,q.x,q.z,q.y);
   const dock=chart.landing;
   const exit=dock&&abs(q.x-dock.x)<7&&abs(q.z-dock.z)<6;
   if(current){q.y=current.height;q.onTown=!!current.town}
   if(!length)continue;
   let moved=false;
   for(const offset of slide){
     const yaw=angle+offset*(a.side||1),step=length*cos(offset);
     const x=q.x+sin(yaw)*step,z=q.z-cos(yaw)*step;
     const g=tread(chart,x,z,q.y,exit);
     if(!g)continue;
     const rise=g.height-q.y;
     if(abs(rise)>2){
       if(g.town||q.onTown||g.skin!==current?.skin||abs(rise)>140)continue;
       a.cliff={...position(x,z),x,z,dir:yaw,start:q.y,end:g.height,sign:Math.sign(rise),
         high:max(q.y,g.height),low:min(q.y,g.height),town:!!g.town};
       a.heading=yaw;
     }else{
       q.x=x;q.z=z;q.y=g.height;q.onTown=!!g.town;
       travelled+=step;
     }
     if(offset)a.side=Math.sign(offset)*(a.side||1);
     a.lastDir=yaw;moved=true;break;
   }
   if(!moved){a.speed=0;break}
 }
 if(!a.cliff){
   const d=4*k,dx=sin(a.heading)*d,dz=-cos(a.heading)*d;
   const front=tread(chart,q.x+dx,q.z+dz,q.y)?.height??q.y;
   const back=tread(chart,q.x-dx,q.z-dz,q.y)?.height??q.y;
   const pitch=max(-.65,min(.65,atan2(front-back,2*d)));
   a.pitch+=(pitch-a.pitch)*(1-Math.exp(-dt*7));
 }
 Object.assign(a,position(q.x,q.z),{altitude:q.y+r});
 q.travel=a.heading;q.lake=undefined;q.dive=q.sink=0;
 body.speed=dt?travelled/dt:0;body.action=body.speed>.1?'Walk':'Idle';
 return travelled>.0001;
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
  const y=chart&&!swimming?tread(chart,lon*M,-lat*M,m.y)?.height:m.y;
  return Number.isFinite(y)?y:m.y;
 };
 const s=survey(a,p=>({h:height(p.lon,p.lat)}));
 refine(s,a,height);
 scans.set(m,{chart,swimming,x:m.x,y:m.y,z:m.z,clock:a.clock,s});
 return {a,s};
}
