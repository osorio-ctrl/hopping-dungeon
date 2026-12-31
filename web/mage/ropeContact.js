import {clamp} from '../world.js';
import {point} from '../magic/coordinates.js';
import {species} from '../fauna/species.js';
import {strike} from '../fauna/physics.js';
const {hypot,min,max,abs,sin,cos,exp,atan2}=Math;

// Project onto the span, then refine against the moving nodes, never
// scanning the whole line for each animal. Vertical drops use the height
// swept since the previous frame rather than an overlap at a single time.
export function nearLine(line,p,r){
 const {nodes:n,count:N}=line,j=N*3;
 const dx=n[j]-n[0],dy=n[j+1]-n[1],l=dx*dx+dy*dy;
 const x=p[0]-n[0],y=p[1]-n[1];
 if(l<.04||!Number.isFinite(x+y+p[2]))return;
 const t=clamp((x*dx+y*dy)/l,0,1);
 if((x-dx*t)**2+(y-dy*t)**2>(r+2.5)**2)return;
 // The transverse field is perpendicular to the chord. Moving along the
 // chord changes the projected node index monotonically, even in a gust.
 const centre=t*N,w=min(28,Math.ceil(r*N/Math.sqrt(l))+1);
 let best=r*r,hit;
 for(let i=max(0,Math.floor(centre)-w);i<min(N,centre+w);i++){
   const k=i*3,u=n[k+3]-n[k],v=n[k+4]-n[k+1],a=p[0]-n[k],b=p[1]-n[k+1];
   const f=clamp((a*u+b*v)/max(1e-10,u*u+v*v),0,1);
   const d=(a-f*u)**2+(b-f*v)**2;
   if(d>=best)continue;
   best=d;hit={t:(i+f)/N,z:n[k+2]+f*(n[k+5]-n[k+2])};
 }
 return hit;
}
export function intercept(line,p,prev,b,dt){
 if(b.swimming||b.ledge||b.ragdoll||b.releaseTime>0||b.vy>.12)return;
 const v=b.speed||0,dx=sin(b.direction||0)*v,dy=cos(b.direction||0)*v;
 const from=prev||p;
 if(hypot(p[0]-from[0],p[1]-from[1],p[2]-from[2])>max(4,dt*(abs(b.vy)+v+6)))return;
 const steps=min(12,max(1,Math.ceil(hypot(p[0]-from[0],p[1]-from[1])/.17)));
 for(let i=1;i<=steps;i++){
   const f=i/steps,q=p.map((x,k)=>from[k]+(x-from[k])*f);
   const h=nearLine(line,q,.35);
   if(!h||from[2]<h.z-.28||q[2]>h.z+.19||q[2]<h.z-.3&&from[2]<h.z)continue;
   const {dir}=line.gait(h.t,0),flat=hypot(dir[0],dir[1]);
   if(flat<.12)continue;
   const u=dir[0]/flat,w=dir[1]/flat;
   const tangent=dx*dir[0]+dy*dir[1]+b.vy*dir[2];
   const sign=(v>.05?dx*u+dy*w:cos(atan2(u,w)-(b.direction||0)))<0?-1:1;
   // Outward travel at the end of a span belongs to normal locomotion.
   if((h.t<.002&&tangent<0||h.t>.998&&tangent>0)&&b.vy>-.5)continue;
   line.kick(h.t,tangent*dir[2]-b.vy,dx*w-dy*u,67,true);
   return {t:h.t,sign,speed:sign*tangent,vertical:b.vy,phase:0,spin:0,yaw:0,
     pose:'balance',choice:0,drop:0,lean:0,tilt:0};
 }
}

// A passing body transfers only the velocity normal to the cable.
// One impulse on entry, then wait for separation before another one.
export function crossings(){
 let last=new Map(),next=new Map();
 function begin(){const old=last;last=next;next=old;next.clear()}
 function pass(line,id,p,r,height,kg,dt){
   const old=last.get(id);
   let h=nearLine(line,p,r+.13);
   const touched=!!h&&h.z>=p[2]-.07&&h.z<=p[2]+height;
   next.set(id,{p,touched});
   if(!old||old.touched||dt<=0)return;
   const v=p.map((x,i)=>(x-old.p[i])/dt);
   const speed=hypot(...v);
   if(speed>75||speed<.03)return;
   if(!touched){
     const n=min(12,Math.ceil(speed*dt/(r+.1)));
     if(n===1)return;
     h=null;
     for(let j=1;j<n;j++){
       const q=old.p.map((x,i)=>x+v[i]*(j*dt/n));
       const hit=nearLine(line,q,r+.13);
       if(hit&&hit.z>=q[2]-.07&&hit.z<=q[2]+height){h=hit;break}
     }
     if(!h)return;
   }
   const {dir}=line.gait(h.t,0),norm=max(.02,hypot(dir[0],dir[1]));
   const cross=(v[0]*dir[1]-v[1]*dir[0])/norm;
   line.kick(h.t,max(-9,min(15,-v[2]+abs(cross)*.22)),cross,kg);
 }
 return {begin,pass};
}

// The animal keeps its AI, wingbeats and turning. Integrate a damped
// external pull on top of that motion instead of replacing its velocity.
export function tug(link,dir,extension,dt,time,floorAt){
 const a=link.target.actor,s=species[a?.kind];
 if(!s||a.dead||s.body==='fungus'||a.stiffUntil>performance.now())return;
 const f=link.tension,water=s.body==='fish',bird=s.body==='bird'&&!s.grounded;
 const weight=max(.12,s.size*(a.bodyScale||1)),gain=min(1,1.75/weight);
 const [x,y,z]=dir,phase=time*(3.6+1.3*gain)+(a.phase||0);
 if(f>.04){
   a.panic=max(a.panic||0,.6);a.escape=atan2(x,y)+.65*sin(phase);
   if(bird){a.perched=a.afloat=a.dry=false;a.restTime=0;a.site=null}
 }
 // A fish can leave the water, in which case use the same collision
 // solver that handles a beached animal and its recovery.
 if(water&&!a.dorsal&&f>.08&&!a.ragdoll&&a.alt>-.6&&z<0){
   a.towed=true;strike(a,0,0,0,0,Date.now());
 }
 const struggle=f*gain*(.65+.35*sin(phase*1.8));
 const drift=link.drift??=[0,0,0];
 const pull=gain*(12*f+min(23,max(0,extension)*3));
 const lateral=struggle*3.5*cos(phase);
 const want=[-x*pull+y*lateral,-y*pull-x*lateral,-z*pull+(bird?2:1)*struggle];
 for(let i=0;i<3;i++)drift[i]+=(want[i]-drift[i])*(1-exp(-dt*7));
 if(a.ragdoll){
   const r=a.ragdoll;
   if(water)r.beached=true;
   for(const [i,k] of ['u','v','w'].entries())r[k]+=(drift[i]-r[k])*(1-exp(-dt*9));
   return;
 }
 if(hypot(...drift)<.005)return;
 const dx=drift[0]*dt,dy=drift[1]*dt;
 const next=a.dorsal?{x:a.x+dx,y:-a.z+dy}:point(a,dx,dy);
 const h=floorAt(next);
 if(!Number.isFinite(h))return;
 if(a.dorsal){
   if(water){a.towed=a.released=true}
   a.x=next.x;a.z=-next.y;Object.assign(a,point({lon:0,lat:0},a.x,-a.z));
   a.alt=max(h-a.g.h,a.alt+drift[2]*dt);
   a.heading+=sin((a.escape??a.heading)-a.heading)*dt*2*f;
 }else{
   const base=Number.isFinite(a.z)?a.z:h;
   Object.assign(a,next);
   if(bird){a.alt=max(.14,base+a.alt+drift[2]*dt-h);a.z=h}
   else if(water)a.alt+=drift[2]*dt;
   else if(!s.water)a.alt=max(0,(a.alt||0)+dt*(drift[2]-3));
 }
}
