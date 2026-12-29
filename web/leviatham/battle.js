import {offset,point} from '../magic/coordinates.js';
import {evade,guarded} from '../fauna/attacks.js';
import {courseVector} from './footing.js';
import {section} from './body.js';
export const arsenal=[
 ['ram','Embestida',1.94,1.1],['whip','Látigo caudal',2.1,1.45],
 ['vortex','Ojo del ciclón',2,5],['surge','Marea ascendente',2.7,4.3],
 ['jet','Rayo abisal',2.1,2.8],['swarm','Boca de ánimas',1.5,6.7],
 ['hunt','Cacería espectral',1.55,6.6],['veil','Manto invisible',1.3,4],
 ['swallow','Fauces venenosas',2.25,3],['cry','Grito de ruptura',1.62,2.2],
 ['ambush','Ascenso abisal',3.9,2.5],['vents','Pilares del océano',1.7,4.2],
 ['storm','Tormenta eléctrica',1.6,5],['rocks','Lluvia de meteoritos',2,5]
];
export const oceanic=id=>['surge','ambush','vents'].includes(id);
const {sin,cos,atan2,PI,min,max,hypot,abs}=Math;
const sat=x=>max(0,min(1,x)),smooth=x=>sat(x)**2*(3-2*sat(x));
const angle=x=>atan2(sin(x),cos(x));
export const local=(p,q)=>[...offset(p,q),q.z-p.z];
export const geo=(p,[x,y,z])=>({...point(p,x,y),z:p.z+z});
const actor=p=>({...point(p,0,0),z:p.walkZ+1.4+(p.body?.lift||0)});
const stem=(p,s,i)=>courseVector(p,[s[i*16+12],s[i*16+13],s[i*16+14]]);
export function lineDistance(q,a,b){
 const v=b.map((x,i)=>x-a[i]),u=q.map((x,i)=>x-a[i]);
 const t=sat(u.reduce((r,x,i)=>r+x*v[i],0)/(v.reduce((r,x)=>r+x*x,0)||1));
 return hypot(...u.map((x,i)=>x-t*v[i]));
}
export function start(id,p,target,preview,water){
 const [,name,wind,duration]=arsenal.find(e=>e[0]===id);
 return {id,name,wind,duration,base:{...p},target,preview,water,time:0,age:-wind,shock:0,
   side:sin(p.beat)>0?1:-1,blasts:[],stones:[],next:0,nextHit:0,grace:0};
}
// The spectator uses an isolated aim point. Live attacks track until the
// last 0.38 s, then keep their committed line even if the player moves.
export function steer(a,p,player,dt){
 a.time+=dt;a.age=a.time-a.wind;
 const {id,base:b,time:t,age:u,duration:d}=a;
 const prep=sat(t/a.wind),fade=1-smooth((u-d)/2.1),charge=smooth(prep)*fade;
 if(!a.preview&&player&&u<-.38)a.target=actor(player);
 const [dx,dy]=offset(b,a.target),h=atan2(dx,dy),r=hypot(dx,dy);
 const A=smooth(prep*1.35);
 const chase=['ram','swallow','ambush','whip'].includes(id);
 const water=a.water;
 const bank=id==='whip'?PI:0;
 let heading=b.heading+angle(h+bank-b.heading)*A;
 let pitch=b.pitch*(1-A),z=b.z;
 let dist=0;
 if(chase){
   const lunge=smooth((u+.91)/1.04);
   dist=A*(r-(id==='whip'?6910:7000))-1920*(A-lunge);
   z+=A*(a.target.z-b.z+160);
   if(id==='ram')dist+=1150*smooth(u/.69);
   if(id==='swallow')dist+=4600*smooth(u/2.1);
   if(id==='ambush'){
     pitch=1.45*smooth(prep*1.7);
     z=b.z+(-11250-b.z)*smooth(prep*2.35)+
       (11250+a.target.z-6330)*smooth((u+1.65)/2.08)+2850*smooth(u/1.82);
     dist=(r-7000*cos(pitch))*A;
   }
 }
 if(id==='vortex'){
   dist=r*A;
   const spin=2*PI*a.side*smooth((t-.32)/(a.wind+d-.32));
   heading+=spin;
   if(water)z+=(310-b.z)*A;
 }
 if(id==='surge'){
   dist=(r-900)*A;pitch+=1.29*A;z+=(1200-b.z)*A;
 }
 if(id==='vents'){
   z+=(880-b.z)*A;dist=Math.max(0,r-5200)*A;
 }
 if(id==='jet'){
   z+=(a.target.z+1150-z)*A;
   dist=(r-8200)*A;
 }
 if(id==='cry')pitch+=.34*charge;
 const dest=point(b,dist*sin(h),dist*cos(h));
 const shift=offset(p,dest);
 Object.assign(p,point(p,shift[0]*fade,shift[1]*fade));
 p.z+=(z-p.z)*fade;p.pitch+=(pitch-p.pitch)*fade;
 p.heading+=angle(heading-p.heading)*fade;
 p.stage=a.name;p.beat+=id==='surge'?6*(u>0?u:0)*fade:0;
 a.charge=charge;a.strength=(id==='jet'||id==='vents'?smooth(u/.085):smooth((u+.36)/.55))*(1-smooth((u-d+.67)/.67));
 a.jaw=['swarm','swallow','ambush','jet','cry'].includes(id)?smooth((prep-.33)*1.7)*(1-smooth((u-d+.7)/.72)):0;
 a.hidden=id==='veil'&&a.strength>.52;
 a.stun=id==='cry'&&u>=0&&u<d;
 a.shock=max(0,a.shock-dt/(a.shock>.05?.45:1));a.grace=max(0,a.grace-dt);
 const snap=id==='whip'?1.19:id==='ram'||id==='swallow'||id==='ambush'?1.4:1;
 const progress=u<0?prep*snap:snap+(2-snap)*sat(u/d);
 a.strike={progress,index:+(id==='whip'),side:a.side,id,charge,
    swing:a.strength-.54*sin(PI*prep),hit:a.strength,load:sin(PI*prep)};
 return u<d+2.1;
}
export function impact(a,where){
 if(a.grace>0)return;
 a.shock=.082;a.grace=.38;a.flashAt=where;
}
// A rotating, entraining column. Advect the centre with the ambient wind,
// then feed the same circulation and pressure to air, actors and the volume.
export function cyclone(a,air,dt){
 const v=a.column??={x:0,y:0,spin:0,core:360,phase:0,lift:0,wet:0};
 const h=min(dt,.12),k=1-Math.exp(-h*3.1);
 const rh=sat((air?.rh??75)/100),turb=sat((air?.turb||0)/100);
 const speed=hypot(air?.u||0,air?.v||0);
 v.x+=(h*(air?.u||0)-v.x*h*.24);
 v.y+=(h*(air?.v||0)-v.y*h*.24);
 v.core+=k*(320+180*turb+min(170,speed*2)-v.core);
 v.spin+=k*(a.side*(39+speed*.19)*a.charge-v.spin);
 v.lift+=k*(abs(v.spin)*.32+(air?.w||0)*.14-v.lift);
 v.wet+=k*(rh-v.wet);
 v.phase+=v.spin*h*19/v.core;
 return v;
}
export function resolve(a,p,s,player,dt,flow,water,hurt,field){
 const {id,time:t,age:u,strength:f}=a;
 const live=!a.preview&&player&&!player.dead&&!player.deck;
 const target=local(p,a.target),q=live?local(p,actor(player)):target;
 const head=stem(p,s,0),tail=stem(p,s,72);
 const mouth=head.slice();
 const jaw=courseVector(p,[s[4],s[5],s[6]]);
 for(let i=0;i<3;i++)mouth[i]-=jaw[i]*218;
 a.mouth=geo(p,mouth);a.tail=geo(p,tail);
 const distance=v=>hypot(...v.map((x,i)=>q[i]-x));
 function warn(left,at,name=a.name,wind=a.wind){
   if(!live||left<=0||player.danger&&left>=player.danger.left)return;
   player.danger={left,wind,bearing:atan2(at[0]-q[0],at[1]-q[1]),move:name};
 }
 function hit(at,power,interval=.52,poison=false){
   if(!live||t<a.nextHit||evade(player))return;
   const h=atan2(at[0]-q[0],at[1]-q[1]);
   if(!poison&&guarded(player,h)){player.parry=.21;return}
   a.nextHit=t+interval;
   hurt(power,[-sin(h)*8,-cos(h)*8,4]);
 }
 if(!['veil','hunt','swarm','rocks','storm'].includes(id))warn(-u,id==='whip'?tail:head);
 if(u>=0&&!a.fired){
   a.fired=true;
   if(['jet','vents','cry','ambush','whip','ram'].includes(id))impact(a,id==='whip'?a.tail:a.mouth);
   if(id==='swarm'||id==='hunt')a.dispatch=true;
 }
 if(id==='whip'||id==='ram'){
   const tip=id==='whip'?tail:head;
   const near=lineDistance(q,a.previous?local(p,a.previous):tip,tip);
   if(u>=0&&u<a.duration&&near<(id==='whip'?1310:960))hit(tip,.65,4);
   a.previous=geo(p,tip);
 }
 if(id==='swallow'||id==='ambush'){
   a.inside=false;
   if(u>=0&&u<a.duration)for(let i=0;i<67;i++){
     const k=i*16,c=stem(p,s,i),v=q.map((x,j)=>x-c[j]);
     const axis=r=>courseVector(p,[s[k+r],s[k+r+1],s[k+r+2]]).reduce((sum,x,j)=>sum+x*v[j],0);
     if(abs(axis(0))>158)continue;
     const [w,h,z]=section(200*i);
     if((axis(8)/w)**2+((axis(4)-z)/h)**2<1.06){
       a.inside=true;hit(c,.105,.58,true);break;
     }
   }
 }
 const beam=[];
 if(id==='jet'&&f>0){
   const length=hypot(...target.map((v,i)=>v-mouth[i]))||1;
   const travel=min(length+1400,max(0,u)*4900);
   beam.push([mouth,mouth.map((v,i)=>v+(target[i]-v)*travel/length)]);
 }
 if(id==='vents'&&f>0)for(let i=-2;i<=2;i++){
   const x=target[0]+i*665,y=target[1]+240*sin(i*1.6);
   beam.push([[x,y,-p.z],[x,y,min(4900*u,4750+900*cos(i+u*2))-p.z]]);
 }
 a.beams=beam;
 for(const [b,e] of beam){
   if(!live||u<0||lineDistance(q,b,e)>135)continue;
   // In a live simulation the front can be slowed, diverted or exhausted.
   // Only a parcel reaching the target can deliver momentum.
   const x=-q[0]*sin(p.heading)-q[1]*cos(p.heading);
   const z=-q[0]*cos(p.heading)+q[1]*sin(p.heading);
   if(!flow.parts||flow.parts.some(v=>{
     if(v.stream!=='pressure')return false;
     const dx=v.x-x,dy=v.y-p.z-q[2],dz=v.z-z;
     const speed2=v.u*v.u+v.v*v.v+v.w*v.w;
     const lag=min(.08,max(0,(dx*v.u+dy*v.v+dz*v.w)/(speed2||1)));
     return hypot(dx-lag*v.u,dy-lag*v.v,dz-lag*v.w)<135;
   }))hit(b,.4);
 }
 if(id==='vortex')cyclone(a,player?.air,dt);
 if((id==='storm'||id==='vortex')&&!a.preview&&field?.squall){
   const focus=id==='storm'?a.target:p;
   Object.assign(field.squall,{lon:focus.lon,lat:focus.lat,strength:a.charge,vortex:id==='vortex',column:a.column});
 }
 if(id==='vortex'&&f>.15&&live){
   const r=hypot(q[0],q[1])||1;
   if(r<4300){
     const speed=f*min(19,r*.026)*dt/r,spin=a.column.spin/43;
     Object.assign(player,point(player,(-q[0]-spin*q[1])*speed,(q[0]*spin-q[1])*speed));
     if(r<1300)hit([0,0,0],.22);
   }
 }
 const wet=id==='jet'||a.water&&['surge','vortex','vents'].includes(id);
 flow.force=wet&&f>0?{id,f,beam,heading:p.heading,z:p.z,beat:p.beat,wet:a.water,age:u}:null;
 if(wet&&a.water&&live&&u>=0&&f>.08&&t>=(a.wake||0)){
   a.wake=t+.11;
   const across=[cos(p.heading),-sin(p.heading)];
   if(id==='jet'&&beam.length&&lineDistance(q,...beam[0])<330&&abs(player.walkZ)<48){
     const v=target[0]-mouth[0],w=target[1]-mouth[1],l=hypot(v,w)||1;
     across[0]=w/l;across[1]=-v/l;
     water.waves?.divide?.(a.mouth,geo(p,beam[0][1]),f);
     if(!water.waves?.divide)for(const side of [-1,1])for(let i=-2;i<=2;i++){
       const dx=across[0]*side,dy=across[1]*side;
       water.disturb(point(player,dx*1.8-dy*i,dy*1.8+dx*i),4*f,dx*21,dy*21,7);
     }
   }else if(id!=='jet'&&abs(player.walkZ)<35)water.disturb(player,6*f,7,2,id==='vortex'?-8:16);
 }
 if(id==='surge'&&f>.3&&live&&player.body?.swimming&&abs(player.walkZ)<65){
   const x=-q[0]*sin(p.heading)-q[1]*cos(p.heading);
   const z=-q[0]*cos(p.heading)+q[1]*sin(p.heading);
   if(!flow.parts||flow.parts.some(v=>v.stream==='tidal'&&v.y<660&&hypot(v.x-x,v.z-z)<345))
     hit([0,0,0],.24);
 }
 if((id==='storm'||id==='rocks')&&u>=-.92&&u<a.duration-1&&u>=a.next-.92){
   const n=a.stones.length,rad=n%3?(live?5+2*n:420+140*n):0;
   const focus=live?actor(player):a.target;
   const at=geo(focus,[sin(n*2.4)*rad,cos(n*2.4)*rad,0]);
   if(live)at.z=field?.impactSurface?.(at)?.z??at.z;
   a.stones.push({time:t,at,seed:n});
   a.next+=.72;
 }
 for(const b of a.stones){
   const at=local(p,b.at),elapsed=t-b.time;
   b.left=.92-elapsed;
   if(distance(at)<210)warn(b.left,at,a.name,.92);
   if(b.left<=0&&!b.done){
     b.done=true;
     if(distance(at)<(id==='storm'?4:8))hit(at,.49);
     impact(a,b.at);
     if(live)field?.bossImpact?.(b.at,id,b.seed*2.4);
     a.blasts.push({...b.at,life:.8,r:live?(id==='rocks'?12:6):id==='rocks'?240:95});
   }
 }
 for(const b of a.blasts)b.life-=dt;
 a.blasts=a.blasts.filter(b=>b.life>0);
}

// Mouth summons are temporary actors. The hunt borrows the actual escort
// until its normal burst/regrowth transition, never a street resident.
export function pursuit(group,burst,hurt){
 let order,volley=[];
 return function step(b,player,dt){
   if(b!==order){
     for(const a of volley)if(!a.missile.clone){
       delete a.missile;a.mode='return';a.target=null;
     }
     volley=[];order=b;
   }
   if(!b)return [];
   if(b.dispatch){
     b.dispatch=false;
     const mouth=b.id==='swarm',clone=mouth||b.preview;
     const choices=group.filter(a=>!a.resident&&a.hp>0&&Number.isFinite(a.lon+a.lat+a.z)&&a.mode!=='forming');
     for(const [i,v] of choices.slice(0,mouth?10:6).entries()){
       const a=clone?{...v,id:'echo-'+v.id,soft:null,coast:null,flexState:null,wound:null,
         size:min(320,max(b.preview?285:22,v.size*1.8)),hp:1}:v;
       if(mouth)Object.assign(a,b.mouth);
       a.attack=null;a.target=null;a.mode='chase';a.biting=true;
       a.missile={clone,left:3.12+i*.31,seed:i*2.4};
       volley.push(a);
     }
   }
   const live=!b.preview&&player&&!player.dead&&!player.deck;
   volley=volley.filter(a=>{
     const m=a.missile;
     if(!a.hp){delete a.missile;return false}
     const focus=live?actor(player):b.target;
     if(m.left>.4||!m.aim)m.aim=focus;
     const [x,y,z]=local(a,m.aim),h=hypot(x,y)||1,r=hypot(x,y,z);
     const w=min(1,dt/max(dt||.001,m.left-.22)),phase=m.seed+b.time*3;
     const arc=min(1300,r*.35)*sin(phase)*dt;
     Object.assign(a,geo(a,[w*x+arc*y/h,w*y-arc*x/h,w*z+arc*.57]));
     a.heading=atan2(x,y);a.pitch=atan2(z,h);a.phase+=dt*3;
     m.left-=dt;
     const v=local(focus,a),d=hypot(...v),bearing=atan2(v[0],v[1]);
     if(live&&m.left>0&&m.left<.8&&(!player.danger||player.danger.left>m.left))
       player.danger={left:m.left,wind:.8,bearing,move:b.name};
     if(m.left>0)return true;
     impact(b,{lon:a.lon,lat:a.lat,z:a.z});
     b.blasts.push({lon:a.lon,lat:a.lat,z:a.z,life:.8,r:b.preview?490:18});
     if(live&&d<12&&!evade(player)&&!guarded(player,bearing)&&b.time>=b.nextHit){
       b.nextHit=b.time+.48;hurt(.16,[-sin(bearing)*4,-cos(bearing)*4,2]);
     }
     delete a.missile;a.biting=false;
     if(!m.clone)burst(a);
     return false;
   });
   return volley.filter(a=>a.missile.clone);
 };
}
