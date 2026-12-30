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
function create(c,p,rabbit,sex,r,age){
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
  let low=Infinity,high=-Infinity,wet=false,rough=0,canopy=-Infinity;
  for(let j=0;j<9;j++)for(let i=0;i<9;i++){
    const x=(i-4)*step,y=(j-4)*step,k=j*9+i;
    const g=land(shift(a,x,y));
    if(!g||!Number.isFinite(g.h))return;
    grid[k]=g.h;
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
  return {grid,r,high,low,canopy,safe,stable,dry,east,north,ahead,h:grid[40],lon:a.lon,lat:a.lat};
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
const radius=a=>size(a)*(a.rabbit?35:89);
// Same takeoff and landing fractions as the bestiary's procedural pose.
export function bodyBase(a){
  if(!a.rabbit||!a.leap)return a.z;
  const u=clamp((a.leap-.19)/.59,0,1);
  return a.z+size(a)*22*4*u*(1-u);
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
  if(a.mode!==mode){a.mode=mode;a.time=0}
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
function decide(c,a,ctx,s){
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
  if(a.pregnant!=null&&a.pregnant<=0&&s.stable&&a.air<.05)breed(c,a,others,land);
  const mate=available(a)&&c.animals.length+c.animals.filter(b=>b.pregnant!=null).length<11
    &&c.animals.find(b=>b.rabbit===a.rabbit&&b.sex!==a.sex&&available(b));
  // Seasonal destination stays fixed in world space, even if the camera moves.
  const bearing=(winter?Math.PI:0)+(c.lat<0?Math.PI:0);
  const goal=forward(c,bearing+a.genes-.95,a.rabbit?4100:5950);
  const target=mate||goal;
  const d=delta(a,target);
  const close=mate&&d.d<radius(a)+radius(mate)+460;
  if(close&&a.sex===0){
    a.pregnant=a.rabbit?155:98;a.sire=mate.genes;mate.cool=360;
  }
  if(forage)a.refuge={lon:a.lon,lat:a.lat};
  if(!a.rabbit&&!s.stable&&a.mode!=='migrate')enter(a,'fly');
  if(sleepy&&restable&&a.hunger<.92&&a.mode!==eating){enter(a,'sleep');return}
  if(a.mode==='sleep'&&restable&&a.time<35&&a.fatigue>.09&&a.hunger<.92)return;
  if(a.mode===eating&&forage&&(a.time<8||a.hunger>.06&&a.time<19))return;
  if(a.mode==='groom'&&a.time<(a.rabbit?5.6:8.7))return;
  if(a.mode==='scratch'&&a.time<4.8)return;
  const fatigueLimit=(a.rabbit||night)?.86:.74;
  if(restable&&(a.fatigue>fatigueLimit||a.pregnant<=0&&s.stable)){
    enter(a,'sleep');return;
  }
  if(forage&&(a.hunger>.53||a.rabbit&&a.mealIn<=0)){
    enter(a,eating);a.mealIn=37+16*a.genes;return;
  }
  if(!a.rabbit&&s.stable){
    // Descent time is not ground time. Explore on foot after each stop.
    if(a.mode==='walk'&&a.time<14+5*a.genes)return;
    if(a.mode!=='walk'&&((a.mode!=='fly'&&a.mode!=='migrate'&&a.air<.06)||a.landIn<=0)){
      enter(a,'walk');a.landIn=(night?42:25)+12*a.genes;return;
    }
  }
  if(a.time>32&&Math.sin(a.clock*.31)>.65&&s.safe){
    enter(a,a.rabbit&&Math.sin(a.clock*.73)>0?'scratch':'groom');return;
  }
  const migrate=!mate&&d.d>1800;
  enter(a,migrate?'migrate':walking);
  if(a.avoid>0)return;
  if(!a.rabbit&&!s.stable&&(a.landIn<=0||a.fatigue>.74||a.hunger>.53||a.pregnant<=0)){
    const home=delta(a,a.refuge);
    if(home.d>40){a.course=Math.atan2(home.dx,home.dy);return}
  }
  if(a.hunger>.53&&!forage){
    for(const angle of [0,.8,-.8,1.6,-1.6,Math.PI]){
      const q=forward(a,a.heading+angle,800),g=land(q);
      if(g&&!g.wet&&food(q,g.h)){a.course=a.heading+angle;return}
    }
  }
  a.course=(mate||migrate?Math.atan2(d.dx,d.dy):a.heading)+.34*Math.sin(a.clock*.13);
  if(a.rabbit&&s.dry&&a.speed>9&&a.time>3&&a.jumpWait<=0&&Math.abs(a.turn)<.24){
    const landing=forward(a,a.heading,165*Math.sqrt(a.genes));
    if(!survey({...a,...landing},land)?.stable||overlap(a,landing,others)||ctx.blocked?.(a,landing,radius(a))||
      !pathClear(a,landing,radius(a),s,land))return;
    a.course=a.heading;a.leap=.001;a.jumpWait=10+6*a.genes;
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
export function step(c,a,ctx,dt){
  const {land,others,blocked}=ctx;
  const v=ctx.cache.get(a)??{next:0,think:0};
  ctx.cache.set(a,v);
  const k=size(a),wasAir=a.air;
  v.next-=dt;v.think-=dt;
  if(v.next<=0){
    v.next=.14+.05*(a.genes-.86);
    const s=survey(a,land,a.heading,a.rabbit?0:Math.max(380,a.speed*6));
    if(!s){v.missing=(v.missing||0)+v.next;if(v.missing>1)v.s=null;return}
    v.missing=0;
    if(ctx.player&&ctx.ground&&(a.rabbit||a.air<.7))refine(s,ctx.player,ctx.ground);
    v.s=s;
    if(v.think<=0){
      decide(c,a,ctx,s);v.think=.6;
    }
  }
  const s=v.s;
  if(!s)return;
  a.age+=dt;a.clock+=dt;a.cool-=dt;
  const flying=!a.rabbit&&(a.mode==='fly'||a.mode==='migrate');
  if(a.rabbit||flying||a.air<.05)a.time+=dt;
  if(flying)a.landIn=(a.landIn??(10+a.clock%9))-dt;
  if(a.rabbit)a.mealIn=(a.mealIn??(14+a.clock%13))-dt;
  if(a.pregnant!=null)a.pregnant-=dt;
  a.jumpWait=(a.jumpWait||0)-dt;a.avoid=(a.avoid||0)-dt;
  const travel=['walk','fly','migrate'].includes(a.mode);
  const stock=a.rabbit?'food':'nectar';
  const eating=(a.mode==='graze'||a.mode==='nectar')&&s.dry&&a.air<.05&&c[stock]>.05;
  if(eating)c[stock]=Math.max(0,c[stock]-dt*.004);
  a.hunger=clamp(a.hunger+dt*(eating?-.05:travel?.004:.002),0,1);
  a.fatigue=clamp(a.fatigue+dt*(a.mode==='sleep'&&a.air<.05?-.036:travel?.005:.0008),0,1);
  // Only turn the neck toward a passer-by. Locomotion retains its course.
  const player=ctx.player;
  let glance=0;
  if(player&&!a.leap&&a.mode!=='sleep'&&a.mode!=='groom'&&a.mode!=='graze'&&a.mode!=='nectar'){
    const b=delta(a,player),angle=arc(Math.atan2(b.dx,b.dy)-a.heading);
    const focus=smooth(.66+Math.sin(.69*a.clock+a.variant)*1.6);
    if(Math.abs(angle)<2.48)glance=clamp(angle,-.54,.54)*focus*smooth((k*120+360-Math.hypot(b.d,a.z-player.walkZ))/320);
  }
  a.glance=approach(a.glance||0,glance,3,dt);
  const turn=clamp(arc(a.course-a.heading)*.95,-.44,.44);
  a.turn=approach(a.turn,travel?turn:0,3,dt);
  a.heading+=a.turn*dt;
  if(a.leap){a.leap+=dt/3.6;if(a.leap>=1)a.leap=0}
  const slope=s.east*Math.sin(a.heading)+s.north*Math.cos(a.heading);
  const cruise=a.rabbit?(a.leap?51:25/(1+.8*Math.abs(slope))):flying?(a.mode==='migrate'?82:59):4.2*k;
  const speed=travel?cruise*Math.sqrt(a.genes)*(1-.62*Math.abs(turn))*smooth(1-a.avoid/4):0;
  a.speed=approach(a.speed,speed*(a.rabbit?1:flying?smooth(a.air):1-smooth(a.air*8)),1.65,dt);
  const q=forward(a,a.heading,a.speed*dt);
  const reach=radius(a),test=forward(q,a.heading,cruise*1.8);
  if(!a.rabbit){
    const pad=s.h+13*k;
    let ceiling=Math.max(s.canopy,s.ahead);
    // Keep a flying moth above an animal it overtakes, including when
    // fatigue would otherwise send it down to land on the other animal.
    for(const b of others)if(b!==a&&a.z>b.z&&distance(a,b)<reach+radius(b)+110){
      const top=bodyBase(b)+size(b)*(b.rabbit?53:48);
      ceiling=Math.max(ceiling,top);
      if(!flying)enter(a,'fly');
    }
    const cruiseZ=ceiling+255+70*Math.sin(a.clock*.11);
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
  const risk=flying&&a.z<s.ahead+reach*.71&&wasAir>.7;
  if(a.speed<.001)return;
  // A footprint spans hundreds of metres. Cache only terrain probes for
  // this survey; moving obstacles are still checked on every substep.
  const grounded=a.rabbit||!flying&&a.air<.1;
  if(grounded&&(v.checked!==s||Math.abs(a.heading-v.bearing)>.05||v.leaping!==!!a.leap)){
    v.checked=s;v.bearing=a.heading;v.leaping=!!a.leap;
    v.blocked=!pathClear(a,q,reach,s,land);
    v.brake=v.blocked||!pathClear(a,test,reach,s,land);
  }
  const unsafe=(p,gap)=>{
    const other=overlap(a,p,others,gap);
    return (other&&distance(p,other)<distance(a,other))||blocked?.(a,p,reach)||
      (grounded&&(gap?v.brake:v.blocked));
  };
  const brake=risk||unsafe(test,25),stop=unsafe(q,0);
  if(brake||stop){
    if(a.avoid<=0&&!risk){
      if(!a.rabbit&&!flying){enter(a,'fly');a.landIn=18}
      a.course=a.rabbit?detour(a,reach,s,land):a.heading+(a.genes<1?-1:1)*2.05;
      a.avoid=4;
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
