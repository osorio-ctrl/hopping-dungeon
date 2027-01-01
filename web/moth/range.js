import {recallStep} from './recall.js';
import {plan,followRoute} from './routes.js';
import {immersionStep} from './habitat.js';
import {jumpFraction,jumpRise,jumpDuration,rabbitCruise} from './locomotion.js';
// The giants live in kilometre-scale territories, independently of the
// 168 m wildlife cells. Only plain records are written to the wildlife DB.
import {delta,distance,shift,M,season} from '../fauna/ecology.js';
import {seed,wrap,clamp} from '../world.js';
import {rabbit,coats} from './rabbit.js';
import {moth,varieties} from './model.js';

const tau=2*Math.PI,span=15000;
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const approach=(x,y,k,dt)=>x+(y-x)*(1-Math.exp(-k*dt));
const arc=x=>Math.atan2(Math.sin(x),Math.cos(x));
const forward=(p,angle,d)=>shift(p,Math.sin(angle)*d,Math.cos(angle)*d);
const mature=a=>a.age>=(a.rabbit?1800:1200);
export function size(a){
  const f=smooth(a.age/(a.rabbit?1800:1200));
  return (a.rabbit?rabbit:moth).metresPerUnit*a.genes*(.39+.61*f);
}
export function regions(p){
  const j=Math.floor(p.lat*M/span),out=[];
  for(let y=j-1;y<=j+1;y++){
    const lat=(y+.5)*span/M;
    if(Math.abs(lat)>73)continue;
    const n=Math.round(360*M*Math.cos(lat*Math.PI/180)/span);
    const i=Math.floor((wrap(p.lon)+180)*n/360);
    for(let x=i-1;x<=i+1;x++){
      const u=(x+n)%n,q={lon:(u+.5)*360/n-180,lat,key:'prey1/'+y+'/'+u,x:u,y};
      if(distance(p,q)<20500)out.push(q);
    }
  }
  return out.sort((a,b)=>distance(p,a)-distance(p,b));
}
export const territory=p=>({...p,animals:[],serial:0,attempt:0,food:1,nectar:1});
export function create(c,p,rabbit,sex,r,age){
  const heading=r*tau;
  return {lon:p.lon,lat:p.lat,id:c.key+'#'+c.serial++,rabbit,sex,age,genes:.86+.28*r,
    variant:Math.floor(r*(rabbit?coats:varieties).length),heading,course:heading,
    clock:7*r,phase:0,speed:0,mode:rabbit?'walk':'fly',time:0,
    hunger:.18+r*.46,fatigue:.18+.49*(1-r),cool:0,leap:0,turn:0,air:rabbit?0:1};
}
// Bilinear terrain support, matching the wild-prey vertex shader.
export function surveyHeight(survey,x,y){
  const i=clamp(4+4*x/survey.r,0,7.999),j=clamp(4+4*y/survey.r,0,7.999);
  const d=(i|0)+(j|0)*9,g=survey.grid,m=i%1,n=j%1;
  const h=(1-n)*(g[d]*(1-m)+g[d+1]*m)+n*(g[d+9]*(1-m)+g[d+10]*m);
  const fine=survey.fine;
  if(!fine)return h;
  const u=(x-fine.dx)/fine.step,v=(y-fine.dy)/fine.step,edge=Math.max(Math.abs(u),Math.abs(v));
  if(edge>=3)return h;
  const a=u+3,b=v+3,k=(a|0)+7*(b|0),p=a%1,q=b%1,F=fine.grid;
  const local=(1-q)*(F[k]*(1-p)+F[k+1]*p)+q*(F[k+7]*(1-p)+F[k+8]*p);
  return h+(local-h)*smooth(3-edge);
}
// Survey a square in east/north space. The same samples drive the feet,
// take-off envelope and terrain correction in the vertex shader.
export function survey(a,land,heading=a.heading,lead=0){
  const r=(a.rabbit?36:88)*size(a),step=r/4,grid=new Float32Array(81);
  let center,low=Infinity,high=-Infinity,wet=false,rough=0,canopy=-Infinity;
  for(let j=0;j<9;j++)for(let i=0;i<9;i++){
    const x=(i-4)*step,y=(j-4)*step,k=j*9+i;
    const g=land(shift(a,x,y));
    if(!g||!Number.isFinite(g.h))return;
    grid[k]=g.h;
    if(k===40)center=g;
    const side=x*Math.cos(heading)-y*Math.sin(heading);
    const front=x*Math.sin(heading)+y*Math.cos(heading);
    if(a.rabbit&&(Math.abs(side)>r*.65||Math.abs(front)>r*.98))continue;
    high=Math.max(high,g.h);low=Math.min(low,g.h);wet||=g.wet;
    canopy=Math.max(canopy,g.top??g.h);
    if(i)rough=Math.max(rough,Math.abs(g.h-grid[k-1]));
    if(j)rough=Math.max(rough,Math.abs(g.h-grid[k-9]));
  }
  const safe=!wet&&low>1&&rough<step*(a.rabbit?.58:.41)&&high-low<r*(a.rabbit?.72:.31);
  let ahead=canopy;
  if(lead)for(const t of [.33,.66,1])for(const side of [-.88,0,.88]){
    const g=land(forward(forward(a,heading,lead*t),heading+Math.PI/2,r*side));
    if(!g)return;
    ahead=Math.max(ahead,g.top??g.h);
  }
  // Fit a tangent under the torso. A steady incline is walkable even when
  // the absolute difference between the nose and tail is large.
  const east=(grid[42]-grid[38])/r,north=(grid[58]-grid[22])/r;
  const dry=!wet&&low>1,stable=dry&&rough<step*(a.rabbit?1.13:.78)&&high-low<r*(a.rabbit?1.45:.76);
  return {grid,r,water:center.wet,lake:center.lake,depth:center.depth,high,low,canopy,safe,stable,dry,east,north,ahead,h:grid[40],lon:a.lon,lat:a.lat};
}
// Sample the actual visible mesh near the walker, including voxel ledges.
export function refine(s,player,ground){
  const {dx,dy,d}=delta(s,player);
  if(d>s.r+85)return;
  const grid=new Float32Array(51),step=18;
  for(let i=0;i<49;i++){
    const p=shift(player,(i%7-3)*step,((i/7|0)-3)*step);
    const h=ground(p.lon,p.lat);
    if(!Number.isFinite(h))return;
    grid[i]=h;
  }
  s.fine={grid,step,dx,dy};
}
const mountedCruise=36;
const radius=a=>size(a)*(a.rabbit?35:89);
// Same takeoff and landing fractions as the bestiary's procedural pose.
export function bodyBase(a){
  if(!a.rabbit||!a.leap)return a.z;
  return a.z+size(a)*jumpRise*jumpFraction(a.leap);
}
function overlap(a,p,others,extra=0){
  for(const b of others){
    if(b===a||b.id===a.id)continue;
    const near=radius(a)+radius(b)+extra;
    if(distance(p,b)<near&&!(a.z>bodyBase(b)+size(b)*(b.rabbit?55:50)+radius(a)||
        b.z>bodyBase(a)+size(a)*(a.rabbit?55:50)+radius(b)))return b;
  }
}
function populate(c,a,s,others){
  if(!s||!s.stable||overlap(a,a,others,120))return false;
  a.z=a.rabbit?s.h:s.h+size(a)*13;
  a.refuge={lon:a.lon,lat:a.lat};
  if(!a.rabbit&&a.air)a.z=Math.max(s.canopy,s.ahead)+320+175*a.genes;
  c.animals.push(a);
  return true;
}
// Budget candidate searches across frames. Try valleys further out when
// the seed lies on a ridge. Never replace a failed candidate over water.
export function seedNext(c,observer,land,food,others){
  const i=c.attempt++,r=seed(c.x,c.y,3*i+5),q=forward(c,tau*r,1000+seed(c.x,c.y,3*i+6)*5500);
  if(distance(observer,q)<1450)return;
  const g=land(q);
  if(!g){c.attempt--;return}
  if(g.wet||!food(q,g.h))return;
  const rabbits=c.animals.filter(a=>a.rabbit).length,moths=c.animals.length-rabbits;
  const isRabbit=rabbits<3&&(moths>=4||rabbits<=moths);
  const n=isRabbit?rabbits:moths;
  if(n>=(isRabbit?3:4))return;
  const a=create(c,q,isRabbit,n%2,seed(c.x,c.y,3*i+7),n===2?680:2400);
  if(!isRabbit&&n===1){a.mode='groom';a.air=0}
  if(isRabbit&&n===1)a.mode='graze';
  if(populate(c,a,survey(a,land),others))return a;
}
function enter(a,mode){
  if(a.mode!==mode){
    a.mode=mode;a.time=0;
    if(mode==='sleep'&&a.rabbit)a.speed=0;
  }
}
function breed(c,a,others,land){
  if(a.pregnant>0||a.pregnant==null)return;
  const r=seed(c.serial,c.x,c.y);
  const b=create(c,a,a.rabbit,Number(r>.5),r,0);
  b.genes=clamp((a.genes+a.sire)*.5+(r-.5)*.1,.86,1.14);
  b.air=0;b.mode='sleep';b.hunger=.1;
  for(let i=0;i<8;i++){
    Object.assign(b,forward(a,a.heading+i*tau/8,radius(a)+radius(b)+150));
    if(populate(c,b,survey(b,land),others)){
      delete a.pregnant;a.cool=450;if(others!==c.animals)others.push(b);return;
    }
  }
  a.pregnant=10;
}
function available(a){
  return mature(a)&&a.cool<=0&&a.pregnant==null&&a.hunger<.62&&a.fatigue<.76;
}
// Cache forage sites between decisions. Use the same biome and elevation
// test for grazing sites, nectar patches and spawning.
function feedingSite(a,ctx,v){
  if(v.patch&&distance(a,v.patch)>55&&a.clock<v.patchUntil)return v.patch;
  const phase=a.heading+a.variant;
  for(const d of [420,950,1850])for(let i=0;i<8;i++){
    const p=forward(a,phase+i*tau/8,d),g=ctx.land(p);
    if(g&&!g.wet&&ctx.food(p,g.h)){
      v.patchUntil=a.clock+75;
      return v.patch=p;
    }
  }
  return a.refuge;
}

function decide(c,a,ctx,s,v){
  const {land,food,others,utc}=ctx;
  const month=season(utc,c.lat),winter=month<=2||month>=10;
  const day=((utc/3600000+a.lon/15)%24+24)%24;
  const sun=ctx.sun,lat=a.lat*Math.PI/180,lon=a.lon*Math.PI/180;
  const night=sun?Math.cos(lat)*(sun.x*Math.cos(lon)+sun.y*Math.sin(lon))+sun.z*Math.sin(lat)<-.035:day<6||day>=19;
  const sleepy=a.rabbit&&night;
  const restable=a.rabbit?s.dry:s.stable;
  const eating=a.rabbit?'graze':'nectar',stock=a.rabbit?'food':'nectar';
  const forage=restable&&food(a,s.h)&&c[stock]>.06;
  const walking=a.rabbit?'walk':'fly';
  if(a.leap)return;
  if(a.snack>0){enter(a,'graze');return}
  const gift=a.rabbit&&restable&&ctx.carrots?.food(a);
  if(gift){
    a.intent='carrot';
    if(distance(a,gift)<size(a)*31+5){
      const b=delta(a,gift);
      a.course=Math.atan2(b.dx,b.dy);
      if(Math.abs(arc(a.course-a.heading))>.14){
        enter(a,'idle');a.speed=0;v.think=.1;return;
      }
      ctx.carrots.consume(gift,a,ctx.player);
      enter(a,'graze');a.time=0;a.turn=0;a.hunger=0;a.mealIn=72;
      c.food=Math.min(1,c.food+.17);a.speed=0;
      a.bonded=a.following=true;a.snack=6.3;
      ctx.adopt?.(a);
    }else{
      enter(a,'walk');plan(a,ctx,v,gift,radius(a));
    }
    return;
  }
  if((a.stroking>0||a.waitNear>0&&!a.bonded)&&!gift){enter(a,'sleep');return}
  if(ctx.player?.supportFrame?.id===a.id){
    a.intent='rest';enter(a,a.rabbit?'idle':a.air>.1?'fly':'walk');return;
  }
  // A dismissed giant can occupy the entire landing area of the next
  // companion. Leave it by the normal route solver; never teleport it.
  if(a.yieldTo&&ctx.player){
    const incoming=a.clock<a.yieldTo.until&&others.find(b=>b.id===a.yieldTo.id&&b.following&&!b.dead);
    const room=incoming&&radius(a)+radius(incoming)+110+size(incoming)*(incoming.rabbit?30:24)+25;
    const d=delta(ctx.player,a);
    if(!a.following&&incoming&&d.d<room){
      a.intent='yield';enter(a,walking);
      plan(a,ctx,v,forward(ctx.player,Math.atan2(d.dx,d.dy),room+120),radius(a));
      return;
    }
    if(a.intent==='yield'&&incoming&&!a.following&&restable){a.intent='rest';enter(a,'sleep')}
    delete a.yieldTo;
  }
  if(a.following&&ctx.player){
    const target=ctx.player,d=distance(a,target);
    // Stop before the feet sweep through the player. Hysteresis keeps
    // a resting pet from standing up at every small camera adjustment.
    const stop=size(a)*(a.rabbit?30:24)+5;
    if(d<stop+(a.mode==='sleep'?19:0)){
      a.intent='rest';enter(a,'sleep');a.speed=0;
    }else{
      a.intent='follow';enter(a,walking);
      plan(a,ctx,v,target,radius(a));
    }
    return;
  }
  if(a.pregnant!=null&&a.pregnant<=0&&s.stable&&a.air<.05)breed(c,a,others,land);
  const canPair=available(a)&&c.animals.length+c.animals.filter(b=>b.pregnant!=null).length<11;
  let mate,nearest=Infinity;
  if(canPair)for(const b of c.animals){
    if(b.rabbit!==a.rabbit||b.sex===a.sex||!available(b)||b.swimming||b.mode==='sleep')continue;
    const d=distance(a,b);
    if(d<nearest){nearest=d;mate=b}
  }
  const tired=sleepy&&a.hunger<.92||a.fatigue>((a.rabbit||night)?.86:.74);
  const hungry=a.hunger>.53||a.rabbit&&a.mealIn<=0;
  const home=distance(a,a.refuge);
  const close=mate&&nearest<radius(a)+radius(mate)+140&&
    (!a.rabbit||[.25,.5,.75].every(t=>{
      const d=delta(a,mate),g=land(shift(a,d.dx*t,d.dy*t));
      return g&&!g.wet;
    }));
  if(close&&a.sex===0&&!tired&&!hungry&&restable&&Math.abs(a.z-mate.z)<radius(a)+radius(mate)){
    a.pregnant=a.rabbit?155:98;a.sire=mate.genes;mate.cool=360;
  }
  if(!a.rabbit&&!s.stable&&a.mode!=='migrate')enter(a,'fly');
  if(tired&&home<radius(a)&&restable&&a.mode!==eating){a.intent='home';enter(a,'sleep');return}
  if(a.mode==='sleep'&&restable&&a.time<35&&a.fatigue>.09&&a.hunger<.92)return;
  if(a.mode===eating&&forage&&(a.time<8||a.hunger>.06&&a.time<19))return;
  if(a.mode==='groom'&&a.time<(a.rabbit?5.6:8.7))return;
  if(a.mode==='scratch'&&a.time<4.8)return;
  if(restable&&(a.fatigue>.98||a.pregnant<=0&&s.stable)){
    enter(a,'sleep');return;
  }
  if(forage&&hungry){
    a.intent='food';v.patch=null;
    enter(a,eating);a.mealIn=37+16*a.genes;return;
  }
  if(!a.rabbit&&s.stable&&!tired&&!hungry&&!mate){
    // Descent time is not ground time. Explore on foot after each stop.
    if(a.mode==='walk'&&a.time<14+5*a.genes)return;
    if(a.mode!=='walk'&&((a.mode!=='fly'&&a.mode!=='migrate'&&a.air<.06)||a.landIn<=0)){
      enter(a,'walk');a.landIn=(night?42:25)+12*a.genes;return;
    }
  }
  if(!tired&&!hungry&&!mate&&a.time>32&&Math.sin(a.clock*.31)>.65&&s.safe){
    enter(a,a.rabbit&&Math.sin(a.clock*.73)>0?'scratch':'groom');return;
  }
  if(v.unreachable){
    v.unreachable=false;v.patch=null;v.roam=null;v.detourUntil=a.clock+12;
  }
  let target;
  if(tired&&!(a.clock<v.detourUntil)){
    a.intent='home';target=a.refuge;
  }else if(hungry&&c[stock]>.06&&!(a.clock<v.detourUntil)){
    a.intent='food';target=feedingSite(a,ctx,v);
  }else if(mate&&!(a.clock<v.detourUntil)){
    a.intent='mate';target=mate;
    if(close&&restable){enter(a,'groom');return}
  }else{
    // Replace reached destinations, never integrate a perpetual yaw bias.
    if(!v.roam||distance(a,v.roam)<radius(a)+80){
      const bearing=(winter?Math.PI:0)+(c.lat<0?Math.PI:0);
      const r=seed(c.x,a.variant,Math.floor(a.clock));
      const seasonGoal=forward(c,bearing+a.genes-.95,a.rabbit?4100:5950);
      v.roam=distance(a,seasonGoal)>2700&&!(a.clock<v.detourUntil)?seasonGoal:
        forward(a,r*tau,950+r*1500);
    }
    a.intent='explore';target=v.roam;
  }
  enter(a,distance(a,target)>1800?'migrate':walking);
  plan(a,ctx,v,target,radius(a));
  if(a.avoid>0)return;
  if(a.rabbit&&s.dry&&distance(a,target)>radius(a)+120&&a.speed>9&&a.time>3&&a.jumpWait<=0&&Math.abs(a.turn)<.24){
    const landing=forward(a,a.heading,jumpDuration*rabbitCruise);
    if(!survey({...a,...landing},land)?.stable||overlap(a,landing,others)||ctx.blocked?.(a,landing,radius(a))||
      !pathClear(a,landing,radius(a),s,land))return;
    a.course=a.heading;a.leap=.001;a.jumpWait=12+6*a.genes;
  }
}
function pathClear(a,p,reach,s,land,heading=a.heading){
  const span=reach*.44;
  for(const side of [0,-.48,.48]){
    const base=forward(p,heading+Math.PI/2,reach*side);
    let h=s.h;
    for(let i=0;i<=2;i++){
      const g=land(forward(base,heading,span*i));
      if(!g||!Number.isFinite(g.h)||g.wet||Math.abs(g.h-h)>(i?span*.97:reach*.84)||
          g.top-g.h>reach*.16)return false;
      h=g.h;
    }
  }
  return true;
}
function detour(a,reach,s,land){
  const sign=a.genes<1?-1:1;
  for(const bend of [.52,-.52,1,-1,1.6,-1.6,2.25,-2.25]){
    const h=a.heading+sign*bend;
    if(pathClear(a,forward(a,h,reach*.2),reach,s,land,h))return h;
  }
  return a.heading+sign*2.6;
}
// The player's flying mount is authoritative, not a wild AI agent. A
// missing DEM tile must never freeze its render transform or delete it.
export function syncPilotedMoth(a,pilot,dt=0){
  a.clock+=dt;a.time+=dt;
  Object.assign(a,{lon:pilot.lon,lat:pilot.lat,z:pilot.altitude,heading:pilot.heading,course:pilot.heading,
    turn:pilot.turn||0,vz:pilot.vertical||0,speed:pilot.speed,mode:pilot.walking?'walk':'fly'});
  a.mountedPitch=pilot.pitch||0;a.mountedBank=pilot.bank||0;
  a.cliff=pilot.cliff?{...pilot.cliff}:null;
  a.swimming=false;a.east=a.north=0;
  // A rising slope can consume all clearance during powered flight.
  // Keep the wings deployed until an actual landing.
  a.air=pilot.walking?0:Math.max(pilot.flightFraction??1,pilot.landing?0:Math.min(1,(pilot.speed||0)/80));
  a.phase+=dt*a.speed/(16*size(a));
}
export function mountSurvey(a,pilot){
  const h=a.rabbit?a.z:Number.isFinite(pilot.floor)?pilot.floor-13*size(a):a.z-13*size(a);
  // For a piloted moth this is only a shader/pose fallback; the flight
  // solver still refuses to move into terrain it cannot legally sample.
  return survey(a,()=>({h,top:h,wet:false}));
}
export function step(c,a,ctx,dt){
  if(a.stiffUntil>performance.now())return;
  const {land,others,blocked}=ctx;
  const v=ctx.cache.get(a)??{next:0,think:0};
  ctx.cache.set(a,v);
  // Older saves made mid-flight could store the local weather in place of wing extension.
  if(!a.rabbit&&!Number.isFinite(a.air))a.air=a.mode==='fly'||a.mode==='migrate'?1:0;
  const k=size(a),wasAir=a.air;
  const pilot=ctx.pilot,manual=pilot?.giant===a,manualMoth=manual&&!a.rabbit;
  if(!a.rabbit&&recallStep(a,ctx,v,k,dt,survey,mountSurvey))return;
  if(manualMoth)syncPilotedMoth(a,pilot,dt);
  a.refuge??={lon:a.lon,lat:a.lat};
  v.next-=dt;v.think-=dt;
  if(v.next<=0){
    v.next=.14+.05*(a.genes-.86);
    const s=survey(a,land,a.heading,a.rabbit||manual?0:Math.max(380,a.speed*6));
    if(!s){
      if(manualMoth){v.s=v.s??mountSurvey(a,pilot);return}
      v.missing=(v.missing||0)+v.next;if(v.missing>1)v.s=null;return
    }
    v.missing=0;
    if(s.water)s.depth??=ctx.depth?.(a,!!s.lake)??Math.max(0,-s.h);
    if(ctx.pilot?.giant===a&&!a.rabbit&&ctx.ground&&ctx.pilot.walking)refine(s,a,ctx.ground);
    else if(ctx.player&&ctx.ground&&(a.rabbit||a.air<.7))refine(s,ctx.player,ctx.ground);
    v.s=s;
  }
  const s=v.s??(manualMoth?(v.s=mountSurvey(a,pilot)):null);
  if(!s)return;
  if(ctx.pilot?.giant!==a&&immersionStep(a,s,ctx,k,dt)){v.think=0;v.goal=null;v.search=null;return}
  a.hearts=Math.max(0,(a.hearts||0)-dt);
  if(a.snack>1.9&&a.snack-dt<=1.9)a.hearts=4;
  a.snack=Math.max(0,(a.snack||0)-dt);
  a.waitNear=Math.max(0,(a.waitNear||0)-dt);
  a.stroking=Math.max(0,(a.stroking||0)-dt);
  const target=!manual&&ctx.objective?.(a);
  if(manualMoth)return;
  if(!manual&&a.mountedPitch!=null){delete a.mountedPitch;delete a.mountedBank;delete a.cliff}
  if(manual){
    const input=pilot.input||{},d=Math.hypot(input.x||0,input.y||0);
    a.intent='pilot';enter(a,d>.05||a.leap?'walk':'idle');
    if(d>.05)a.course=(pilot.groundYaw??a.heading)+Math.atan2(input.x,input.y);
    if(input.toggle&&!a.leap&&s.dry){a.leap=.001;input.toggle=false}
    v.think=0;
  }else if(target){
    const {dx,dy,d}=delta(a,target);
    a.intent='focus';v.think=0;
    if(a.avoid<=0)a.course=Math.atan2(dx,dy);
    enter(a,a.rabbit?(a.leap||d>target.clearance+radius(a)?'walk':'idle'):'fly');
  }else if(v.think<=0){decide(c,a,ctx,s,v);v.think=.6}
  a.age+=dt;a.clock+=dt;a.cool-=dt;
  const flying=!a.rabbit&&(a.mode==='fly'||a.mode==='migrate');
  if(a.rabbit||flying||a.air<.05)a.time+=dt;
  if(flying)a.landIn=(a.landIn??(10+a.clock%9))-dt;
  if(a.rabbit)a.mealIn=(a.mealIn??(14+a.clock%13))-dt;
  if(a.pregnant!=null)a.pregnant-=dt;
  a.jumpWait=(a.jumpWait||0)-dt;a.avoid=(a.avoid||0)-dt;
  const travel=['walk','fly','migrate'].includes(a.mode);
  if(travel&&!manual&&!target)followRoute(a,ctx,v,radius(a));
  const stock=a.rabbit?'food':'nectar';
  const eating=(a.mode==='graze'||a.mode==='nectar')&&s.dry&&a.air<.05&&c[stock]>.05;
  if(eating)c[stock]=Math.max(0,c[stock]-dt*.004);
  a.hunger=clamp(a.hunger+dt*(eating?-.05:travel?.004:.002),0,1);
  a.fatigue=clamp(a.fatigue+dt*(a.mode==='sleep'&&a.air<.05?-.036:travel?.005:.0008),0,1);
  // Only turn the neck toward a passer-by. Locomotion retains its course.
  const player=ctx.player?.supportFrame?.id===a.id?null:ctx.player;
  let glance=0;
  if(!target&&player&&!a.leap&&a.mode!=='sleep'&&a.mode!=='groom'&&a.mode!=='graze'&&a.mode!=='nectar'){
    const b=delta(a,player),angle=arc(Math.atan2(b.dx,b.dy)-a.heading);
    const focus=smooth(.66+Math.sin(.69*a.clock+a.variant)*1.6);
    if(Math.abs(angle)<2.48)glance=clamp(angle,-.54,.54)*focus*smooth((k*120+360-Math.hypot(b.d,a.z-player.walkZ))/320);
  }
  a.glance=approach(a.glance||0,glance,3,dt);
  const angle=arc(a.course-a.heading);
  const turn=a.leap?0:clamp(angle*.95,-.44,.44);
  a.turn=approach(a.turn,travel?turn:a.intent==='carrot'&&a.mode==='idle'?clamp(angle*3,-1.3,1.3):0,3,dt);
  a.heading+=a.turn*dt;
  if(a.leap){a.leap+=dt/jumpDuration;if(a.leap>=1)a.leap=0}
  const slope=s.east*Math.sin(a.heading)+s.north*Math.cos(a.heading);
  const airborne=a.rabbit&&a.leap>.19&&a.leap<.78;
  const pace=!manual?rabbitCruise:airborne?58:pilot.input?.boost?48:mountedCruise;
  const cruise=a.rabbit?pace/(1+.8*Math.abs(slope)):flying?(a.mode==='migrate'?82:59):4.2*k;
  let speed=travel?cruise*(a.rabbit?1:Math.sqrt(a.genes))*Math.max(0,Math.cos(angle))*smooth(1-a.avoid/4):0;
  if(airborne)speed=pace;
  if(target&&!a.rabbit)speed*=smooth((distance(a,target)-target.clearance-radius(a))/100);
  if(!target&&a.following&&player&&!manual&&!a.leap){
    const gap=distance(a,player)-k*(a.rabbit?30:24)-5;
    speed*=.22+.78*smooth(gap/(a.rabbit?26:66));
    if(gap<.7&&travel){enter(a,'sleep');a.speed=speed=0}
  }
  a.speed=approach(a.speed,speed*(a.rabbit?1:flying?smooth(a.air):1-smooth(a.air*8)),1.65,dt);
  if(a.rabbit)a.speed=Math.min(58,a.speed);
  const q=forward(a,a.heading,a.speed*dt);
  const calling=flying&&a.intent==='follow'&&a.following&&player&&!target;
  // Do not turn away from an obstacle beyond the point where we land.
  const look=calling?clamp(distance(q,player)-k*24-5,0,cruise*1.8):cruise*1.8;
  const reach=radius(a),test=forward(q,a.heading,look);
  if(!a.rabbit){
    const pad=s.h+13*k;
    let ceiling=Math.max(s.canopy,s.ahead);
    // Keep a flying moth above an animal it overtakes, including when
    // fatigue would otherwise send it down to land on the other animal.
    for(const b of others)if(b!==a&&a.z>b.z){
      const separation=reach+radius(b),d=distance(a,b);
      // The overlap test includes the wings. Gain altitude before its
      // brake probe reaches a companion, not after turning away from it.
      if(calling&&d<separation+look+350&&distance(test,b)<d){
        ceiling=Math.max(ceiling,bodyBase(b)+size(b)*(b.rabbit?55:50)+reach);
      }
      // Once the moth slows to land, only an actual overlap blocks it.
      if(d>=separation+(a.following&&player&&a.speed<1?0:110))continue;
      const top=bodyBase(b)+size(b)*(b.rabbit?53:48);
      ceiling=Math.max(ceiling,top);
      if(!flying)enter(a,'fly');
    }
    const cruiseZ=target?Math.max(ceiling+50,target.z):a.following&&player?Math.max(pad,ceiling+Math.min(255,Math.max(68,distance(a,player)*.43))):
      ceiling+255+70*Math.sin(a.clock*.11);
    const goal=flying||a.mode==='fly'?cruiseZ:pad;
    const rate=clamp((goal-a.z)*.8,-44,65);
    a.vz=approach(a.vz||0,rate,3,dt);
    a.z=Math.max(pad,a.z+dt*a.vz);
    if(!flying&&a.z-pad<.08){a.z=pad;a.vz=0}
    a.air=smooth((a.z-pad)/(35*k));
  }else{
    a.z=approach(a.z,s.h,6,dt);
    a.east=approach(a.east??0,clamp(s.east,-.85,.85),4,dt);
    a.north=approach(a.north??0,clamp(s.north,-.85,.85),4,dt);
  }
  const risk=flying&&a.z<s.ahead+reach*(a.following?.15:.71)&&wasAir>.7;
  if(a.speed<.001)return;
  // A footprint spans hundreds of metres. Cache only terrain probes for
  // this survey; moving obstacles are still checked on every substep.
  const grounded=a.rabbit||!flying&&a.air<.1;
  if(grounded&&(v.checked!==s||Math.abs(a.heading-v.bearing)>.05||v.leaping!==!!a.leap)){
    v.checked=s;v.bearing=a.heading;v.leaping=!!a.leap;
    v.blocked=!pathClear(a,q,reach,s,land);
    v.brake=v.blocked||!pathClear(a,test,reach,s,land);
  }
  if(a.bonded&&player&&player.supportFrame?.id!==a.id&&!manual&&distance(player,q)<k*(a.rabbit?27:19)+4&&distance(player,q)<distance(a,player)){
    a.speed=0;return;
  }
  const unsafe=(p,gap)=>{
    const other=overlap(a,p,others,gap);
    return (other&&distance(p,other)<distance(a,other))||blocked?.(a,p,reach)||
      (grounded&&!airborne&&(gap?v.brake:v.blocked));
  };
  const brake=risk||unsafe(test,25),stop=unsafe(q,0);
  if(brake||stop){
    if(a.avoid<=0&&!risk){
      if(!a.rabbit&&!flying){enter(a,'fly');a.landIn=18}
      a.course=a.rabbit?detour(a,reach,s,land):a.heading+(a.genes<1?-1:1)*2.05;
      a.avoid=4;v.expiry=0;
    }
    a.speed=approach(a.speed,0,stop?9:4,dt);
    if(stop)return;
  }
  Object.assign(a,forward(a,a.heading,a.speed*dt));a.phase+=dt*a.speed/(16*k);
}
export function advance(cells,ctx,dt){
  for(const c of cells){
    c.food=Math.min(1,c.food+dt*.0008);c.nectar=Math.min(1,c.nectar+dt*.001);
    for(const a of c.animals)step(c,a,ctx,dt);
  }
}
