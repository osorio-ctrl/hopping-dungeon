import {social,groupSize,baseSpeed,colonyFood,dietMatch,podPlans,drift} from './behaviour.js';
import {swimTarget} from '../anywater/depth.js';
import {clamp,seed,wrap} from '../world.js';
import {catalog,species} from './species.js';

export const M=111195,day=86400000,span=168;
const tau=2*Math.PI,rad=Math.PI/180;
const cosLat=y=>Math.max(.001,Math.cos(y*rad));
const columns=j=>Math.round(360*M*cosLat((j+.5)*span/M)/span);
export function cellAt(lon,lat,j=Math.floor(lat*M/span),offset=0){
  const n=columns(j),i=(Math.floor((wrap(lon)+180)*n/360)+offset+n)%n;
  return {i,j,key:j+'/'+i,lon:(i+.5)*360/n-180,lat:(j+.5)*span/M};
}
export function vicinity(p){
  const center=cellAt(p.lon,p.lat),result=[];
  for(let j=center.j-2;j<=center.j+2;j++)for(let i=-2;i<=2;i++){
    const cell=cellAt(p.lon,p.lat,j,i);
    if(Math.abs(cell.lat)<90)result.push(cell);
  }
  return result.sort((a,b)=>distance(a,p)-distance(b,p));
}
export function shift(p,x,y){
  return {lon:wrap(p.lon+x/(M*cosLat(p.lat))),lat:clamp(p.lat+y/M,-89.99999,89.99999)};
}
export function delta(a,b){
  const dx=wrap(b.lon-a.lon)*M*cosLat(a.lat),dy=(b.lat-a.lat)*M;
  return {dx,dy,d:Math.sqrt(dx*dx+dy*dy)};
}
export const distance=(a,b)=>delta(a,b).d;
export function habitat(env,h,p,lake=false,depth=0){
  const lat=Math.abs(p.lat),{biome,realm}=env;
  if(lake)return 'lake';
  if(h<.2){
    if(lat>55)return 'polar';
    if(lat<29&&depth<250)return 'reef';
    return depth<120?'coast':'ocean';
  }
  if(lat>72||biome===11&&lat>66&&h>800)return 'ice';
  if(realm==='P'&&p.lon>65&&p.lon<107&&h>2900)return 'plateau';
  if(h>Math.max(950,2350-lat*17)||biome===10)return 'alpine';
  if(biome===13)return 'desert';
  if(biome===11)return 'tundra';
  if(biome===6)return 'taiga';
  if([1,2,14].includes(biome))return 'jungle';
  if([7,9].includes(biome))return 'savanna';
  if(biome===12)return 'scrub';
  if(biome===8||env.cover>6&&env.cover<13)return 'meadow';
  return 'woods';
}
const aquatic=new Set(['lake','polar','coast','ocean','reef']);
export function suitable(s,zone,realm,p){
  if(!s.realm.includes('*')&&!s.realm.includes(realm))return false;
  if((s.id==='walrus'||s.id==='narwhal')&&p.lat<57)return false;
  if(s.id==='leafy-seadragon'&&(p.lat> -31||p.lat< -44||p.lon<112||p.lon>151))return false;
  if(s.id==='seahorse'&&(p.lon> -33||p.lon< -100||p.lat>46||p.lat< -20))return false;
  if(s.id==='sea-nettle'&&(p.lon> -100||p.lon< -165||p.lat<18||p.lat>59))return false;
  if(s.id==='sea-star'&&(p.lat<35||p.lon< -85||p.lon>46))return false;
  if(s.id==='cuttlefish'&&(p.lon< -25||p.lon>40||p.lat<10||p.lat>63))return false;
  if(s.id==='longfin-squid'&&(p.lon> -40||p.lon< -100||p.lat<5||p.lat>50))return false;
  if(s.id==='clownfish'&&(p.lon<76||p.lon>160))return false;
  if(s.id==='yellowfin-tuna'&&Math.abs(p.lat)>41)return false;
  if(s.id==='manatee'&&(Math.abs(p.lat)>32||p.lon< -100||p.lon> -33))return false;
  if(s.id==='wandering-albatross'&&p.lat>-30||s.id==='beluga-whale'&&p.lat<50||
     s.id==='griffon-vulture'&&p.lon>92||s.id==='chamois'&&(p.lon<-6||p.lon>53)||
     s.id==='polar-bear'&&p.lat<55||s.id==='atlantic-cod'&&p.lat<35||
     s.id==='atlantic-salmon'&&p.lat<25||s.id==='marmot'&&Math.abs(p.lat)<29)return false;
  return s.habitats.includes(zone)||s.habitats.includes('land')&&!aquatic.has(zone)&&!['ice','tundra'].includes(zone);
}
export function season(utc,lat){
  return (new Date(utc).getUTCMonth()+(lat<0?6:0))%12+1;
}
export function migration(s,month,lat){
  if(!s.migration)return 0;
  if(s.migration==='rain')return [3,4,5].includes(month)?1:[9,10,11].includes(month)?-1:0;
  const spring=s.migration==='current'?[3,4,5]:[4,5,6];
  if(spring.includes(month))return lat<0?-1:1;
  if([9,10,11].includes(month))return lat<0?1:-1;
  return 0;
}
const ageDays=s=>s.small?12:s.body==='fish'?270:s.air?390:s.size>4?1500:s.size<.65?130:635;
export function maturity(a,utc){
  return clamp((utc-a.born)/(ageDays(species[a.kind])*day),0,1);
}
export function animal(s,id,pos,utc,r,sex,child=false){
  const born=child?utc:utc-day*ageDays(s)*(1+r*2.8);
  return {...pos,id,kind:s.id,sex,born,home:{...pos},heading:tau*r,phase:r*6.28,energy:child?.82:.51+.45*r,
    hp:1,action:'reposo',speed:0,alt:s.air?(s.body==='fly'?.4:10+r*26):s.water?-.25-r*1.4:0,
    turn:0,choice:0,cooldown:0,target:null,variation:r};
}
export function seedCell(cell,env,h,depth,lake,utc){
  const {i,j,key}=cell;
  let n=0;
  const random=()=>seed(i,j,5179+n++);
  const zone=habitat(env,h,cell,lake,depth),water=aquatic.has(zone);
  const available=catalog.filter(s=>suitable(s,zone,env.realm,cell)&&(!s.water||depth>s.size*.6));
  const record={key,zone,realm:env.realm,at:utc,serial:0,animals:[],detritus:[],food:.55+.42*random(),fertility:.45};
  const group=(filter,prob=1)=>{
    if(random()>prob)return;
    const options=available.filter(s=>filter(s)&&!record.animals.some(a=>a.kind===s.id));
    if(!options.length)return;
    const s=options[Math.floor(random()*options.length)];
    const center=shift(cell,(random()-.5)*span*.76,(random()-.5)*span*.76);
    const count=groupSize(s,random,Math.max(1,Math.round(s.group*(.44+.34*random()))));
    const spread=social[s.id]?Math.max(.36,s.size*Math.sqrt(count)*1.9):s.small?.6:s.body==='fish'?3:s.size>4?25:10;
    const heading=random()*tau,herd=key+':'+s.id;
    for(let k=0;k<count;k++){
      const p=shift(center,(random()-.5)*spread,(random()-.5)*spread);
      const a=animal(s,key+'#'+record.serial++,p,utc,random(),k%2);
      if(s.id==='clownfish')a.home={...center};
      a.herd=herd;a.heading=heading+.34*(random()-.5);
      a.birthCell=key;
      record.animals.push(a);
    }
  };
  const large=s=>!s.air&&!s.small;
  group(s=>large(s)&&['graze','plankton','mixed'].includes(s.diet));
  group(s=>large(s)&&['graze','plankton'].includes(s.diet),water?.72:.45);
  group(s=>large(s)&&['mixed','insects'].includes(s.diet),.51);
  group(s=>large(s)&&s.diet==='hunt',water?.47:.19);
  group(s=>s.air&&!s.small,water?.46:.65);
  group(s=>s.diet==='carrion',.2);
  group(s=>s.diet==='nectar',.42);
  group(s=>s.diet==='rot',.7);
  group(s=>s.diet==='decay',.8);
  if(!water&&random()<.68)record.detritus.push({...shift(cell,random()*80-40,random()*80-40),mass:.42,source:'hojarasca'});
  return record;
}

// Cell resources and lifetimes follow the sky clock, not the rendering rate.
// Away from the observer we integrate elapsed biological time only.
export function advanceCell(c,utc){
  const days=Math.max(0,(utc-c.at)/day);
  c.at=utc;
  if(!days)return;
  c.food=Math.min(1,c.food+days*(.028+.095*c.fertility));
  c.fertility*=Math.exp(-days*.008);
  for(const rem of c.detritus){
    const old=rem.mass;
    rem.mass*=Math.exp(-days*.18);
    c.fertility=Math.min(1,c.fertility+(old-rem.mass)*.24);
  }
  c.detritus=c.detritus.filter(r=>r.mass>.008);
  const founders=[];
  for(const a of c.animals){
    const s=species[a.kind];
    if(!a.dead&&s.body!=='fungus'&&utc-a.born>day*ageDays(s)*(6+13*a.variation))die(a,utc);
    if(a.dead){
      // Succession starts on the remains themselves. Fruiting bodies grow
      // from spores after damp organic material has begun to break down.
      if(!a.colonized&&!s.water&&!s.small&&utc-a.dead>=day&&utc-a.dead<day*16&&
          !['ice','desert','tundra'].includes(c.zone)&&c.animals.length<135){
        a.colonized=true;
        for(const kind of ['common-housefly','brown-mushroom']){
          const r=seed(c.serial,a.dead/day|0,73),id=c.key+'#'+c.serial++;
          const child=animal(species[kind],id,shift(a,.15+r*.2,.06),utc,r,r>.5?1:0,true);
          child.alt=0;child.birthCell=c.key;founders.push(child);
        }
      }
      const mass=a.mass;
      a.mass*=Math.exp(-days*(s.water?.24:.14));
      c.fertility=Math.min(1,c.fertility+(mass-a.mass)*.08);
    }else if(a.due&&utc>=a.due&&c.animals.length<145){
      const id=c.key+'#'+c.serial++,r=seed(c.serial,a.born/day|0,74);
      const baby=animal(s,id,shift(a,s.size*.36,0),utc,r,r>.5?1:0,true);
      baby.mother=a.id;baby.father=a.mate;baby.herd=a.herd;baby.birthCell=c.key;
      c.animals.push(baby);
      a.cooldown=utc+day*Math.max(2,s.gestation*.45);a.due=0;a.mate=null;
    }
  }
  c.animals=c.animals.filter(a=>!a.dead||a.mass>.005);
  c.animals.push(...founders);
}
export function die(a,utc){
  if(a.dead)return;
  a.dead=utc||1;a.hp=0;a.corpseAge=0;a.action='restos';a.speed=0;a.mass=clamp(species[a.kind].size**2*.48,.025,9);a.due=0;
}
function canHunt(s,b){
  const t=species[b.kind];
  if(t===s||t.body==='fungus'||s.water!==t.water&&!(s.air&&t.water&&b.alt>-.9))return false;
  if(s.water){
    const allowed=dietMatch(s,t);
    if(allowed!==undefined)return allowed;
  }
  if(s.diet==='insects')return t.body==='bug'||t.body==='fly';
  if(s.diet==='mixed')return t.size<s.size*.35&&t.diet!=='hunt';
  if(s.diet!=='hunt')return false;
  return t.size<s.size*(s.id==='gray-wolf'?1.4:1.06)&&(!t.air||s.air||b.alt<.5)&&t.size>s.size*.012;
}
const angleDiff=d=>Math.atan2(Math.sin(d),Math.cos(d));
function toward(a,b){const {dx,dy}=delta(a,b);return Math.atan2(dx,dy);}
function choose(a,n){return seed(a.born/day|0,a.variation*1e6|0,a.choice*11+n);}
function feed(a,c,target,dt){
  const amount=Math.min(target.mass,(.008+species[a.kind].size*.021)*dt);
  target.mass-=amount;
  a.energy=Math.min(1,a.energy+amount*1.9);
  c.fertility=Math.min(1,c.fertility+amount*.29);
}

// Neighbourhoods are spatially indexed. An animal can cross a cell boundary
// without changing identity, losing its partner, or teleporting back home.
export function simulate(records,observer,utc,step,ground,player=observer,batch=null){
  const active=[],bins=new Map(),cells=new Map(),byId=new Map();
  for(const c of records){
    cells.set(c.key,c);advanceCell(c,utc);
    for(const a of c.animals){
      const {dx,dy,d}=delta(observer,a);
      const k=Math.floor(dx/48)+Math.floor(dy/48)*65536;
      const row={a,c,k,d,x:dx,y:dy};
      if(!bins.has(k))bins.set(k,[]);
      bins.get(k).push(row);byId.set(a.id,a);active.push(row);
    }
  }
  const plans=podPlans(active,bins,(a,b)=>canHunt(species[a.kind],b));
  const transfers=[];
  for(const row of active){
    const {a,c,k,x,y}=row,s=species[a.kind];
    if(a.dead||a.ragdoll){
      const dest=cells.get(cellAt(a.lon,a.lat).key);
      if(dest&&dest!==c)transfers.push([c,dest,a]);
      continue;
    }
    // Stagger far-away agents. Their elapsed time is carried into the
    // next update, while close interactions always run at the full rate.
    const period=batch==null||row.d<90?1:row.d<230?3:8;
    const dt=Math.min(1.3,step+(a.deferred||0));
    if(period>1&&(batch+(a.variation*997|0))%period){a.deferred=dt;continue;}
    a.deferred=0;
    a.biting=false;a.huntId=null;
    const plan=plans.get(a.id);
    const walrus=s.id==='walrus',shore=walrus?ground(a):null;
    if(walrus&&shore?.water&&!shore.lake&&!a.haulout)a.entry={lon:a.lon,lat:a.lat};
    if(s.water)drift(a,dt,utc);
    const juvenile=maturity(a,utc)<1;
    const month=season(utc,a.lat),migrationDir=migration(s,month,a.lat);
    const rut=!s.rut||month===s.rut||month===s.rut%12+1;
    const night=((utc/3600000+a.lon/15)%24+24)%24;
    a.nightHunt=s.id==='hammerhead-shark'&&(night<6||night>18);
    const nocturnal=['brown-rat','brown-cockroach','european-badger','wild-boar','red-fox'].includes(s.id);
    const resting=nocturnal?(night>8&&night<18):(night<5||night>21);
    a.energy-=dt*(.00095+.00042*a.speed/Math.max(.1,s.size))*(resting?.6:1);
    if(a.energy<=0)a.hp-=dt*.014;
    if(a.hp<=0){die(a,utc);continue;}
    let prey,mate,danger,food,friend,nearest=42,mateD=39,threat=32,meal=47,buddy=26;
    let avoidX=0,avoidY=0;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const near=bins.get(k+i+j*65536);
      if(!near)continue;
      for(const other of near){
        const b=other.a;
        if(b===a)continue;
        const dx=x-other.x,dy=y-other.y,l=Math.sqrt(dx*dx+dy*dy);
        if(l>48||s.water&&Math.abs(a.alt-b.alt)>9)continue;
        const t=species[b.kind];
        if(b.dead){
          if((!s.water||!['sea-star','clownfish','walrus'].includes(s.id))&&b.mass>.005&&l<meal&&(s.water===t.water||s.air)&&['rot','mixed','decay','carrion','hunt'].includes(s.diet)){
            meal=l;food=b;
          }
          continue;
        }
        if(b.ragdoll)continue;
        if(t===s){
          if(l<mateD&&a.sex!==b.sex&&rut&&!juvenile&&maturity(b,utc)>=1&&!a.due&&!b.due&&
             a.cooldown<utc&&b.cooldown<utc&&a.energy>.48&&b.energy>.48&&a.mother!==b.id&&b.mother!==a.id&&
             (!a.mother||a.mother!==b.mother)){mate=b;mateD=l;}
          if(l<buddy&&b.herd===a.herd&&s.id!=='great-white-shark'&&!a.nightHunt){friend=b;buddy=l;}
          const gap=clamp(s.size*(a.haulout?1.03:1.43),.025,12);
          if(l<gap&&l>.001){avoidX+=dx/l*(1-l/gap);avoidY+=dy/l*(1-l/gap);}
        }else{
          if(l<threat&&canHunt(t,a)&&b.energy<.63){threat=l;danger=b;}
          if(l<nearest&&(!s.water||l<Math.max(2.4,s.size*14))&&canHunt(s,b)){nearest=l;prey=b;}
        }
      }
    }
    if(s.diet==='rot'||s.diet==='decay'||s.id==='brown-rat'){
      for(const b of c.detritus){
        const l=distance(a,b);
        if(b.mass>0&&l<meal){food=b;meal=l;}
      }
    }
    if(s.body==='fungus'){
      a.action='descomposición';
      if(utc-a.born>day*50&&!food){die(a,utc);continue;}
      if(food&&meal<2.5)feed(a,c,food,dt);
      else a.energy=Math.min(1,a.energy+dt*.0012);
      continue;
    }
    if(plan&&!plan.prey.dead){prey=plan.prey;nearest=distance(a,prey);}
    const passive=s.body==='star'||s.body==='jelly';
    const radius=clamp(s.size*.55,.04,4),pace=s.body==='fly'?1.5:s.small?.14:s.air?7:s.water?baseSpeed[s.id]??clamp(s.size*1.25,.38,4):clamp(s.size*.76,.36,1.9);
    const fear=s.air?6:s.small?1.1:s.water?4:s.diet==='hunt'?5:player.body?.speed>3?13:player.body?.speed>.1?8:3.8;
    let arrival=Infinity,action='explorar',heading=a.heading,v=pace,alt=s.air?(s.body==='fly'?.65:14+15*a.variation):0;
    const mother=juvenile&&byId.get(a.mother);
    const flee=distance(a,player)<fear&&Math.abs((a.alt||0)+(player.body?.depth||0))<8;
    const reach=b=>Math.max(radius*1.15,(s.size+(species[b.kind]?.size??0))*.52+.095);
    const approach=(b,l,stop,fast=1)=>{
      if(l>stop){
        heading=toward(a,b);
        // Brake before contact and turn in place when a nearby target passes
        // behind. A fixed cruise speed would send fast birds around a corpse.
        arrival=Math.min((l-stop*.68)/dt,3*l)*Math.max(0,Math.cos(heading-a.heading));
        v=pace*fast;
      }else v=arrival=0;
      if(s.air)alt=Math.min(alt,Math.max(0,l-stop)*.48+Math.max(0,b.alt||0));
    };
    if(passive){
      action=s.body==='star'?'reptación':'deriva';
      if(s.body==='jelly'){
        heading=Math.atan2(a.flowX,a.flowY);v=pace*Math.hypot(a.flowX,a.flowY);
      }else heading+=.45*Math.sin(a.drift*.23);
      if(a.energy<.66&&c.food>.01){
        action='alimentación';
        if(s.body==='star')v=0;
        a.energy=Math.min(1,a.energy+.012*dt);c.food=Math.max(0,c.food-.001*dt);
      }
    }else if(a.panic>0){
      a.panic-=dt;action='huida';heading=a.escape;v=pace*2.8;if(s.air)alt+=4;
    }else if(flee||danger){
      action='huida';heading=flee?toward(player,a):toward(a,danger)+Math.PI;
      v=pace*(s.air?1.7:s.water?2.1:3.35);alt+=s.air?4:0;
    }else if(mother&&!mother.dead&&distance(a,mother)>radius*3+1){
      action='seguir madre';approach(mother,distance(a,mother),radius*2,1.42);
    }else if(walrus&&shore&&!shore.water&&a.entry&&a.energy<.58){
      action='volver al agua';heading=toward(a,a.entry);v=pace*2.4;
    }else if(a.haulout&&a.energy>=.58&&distance(a,a.home)<4&&!shore?.water){
      action='descanso en colonia';v=0;
    }else if(food&&!plan&&(s.diet==='decay'||s.diet==='carrion'||a.energy<.67)){
      action='carroñeo';approach(food,meal,reach(food));
      if(!v&&(s.water?Math.abs(a.alt-food.alt)<reach(food):a.alt<.65)){
        feed(a,c,food,dt);a.biting=true;
      }
    }else if(prey&&(a.energy<.59||plan)&&!juvenile&&!prey.dead){
      action='caza';a.huntId=prey.id;
      const flank=plan?.side&&nearest>reach(prey)*1.7;
      if(flank){
        const offset=plan.side*Math.min(nearest*.43,s.size*(1+.38*plan.rank));
        const point=shift(prey,Math.cos(prey.heading)*offset+Math.sin(prey.heading)*s.size*.4,
          -Math.sin(prey.heading)*offset+Math.cos(prey.heading)*s.size*.4);
        approach(point,distance(a,point),.05,2.75);
      }else approach(prey,nearest,reach(prey),s.id==='great-white-shark'&&nearest>10?1.3:3.6);
      const withinDepth=Math.abs(a.alt-prey.alt)<(s.water?reach(prey):1.5+radius);
      a.biting=nearest<reach(prey)*1.36&&withinDepth;
      if(!flank&&!v&&withinDepth){
        prey.hp-=dt*.9;
        if(prey.hp<=0){die(prey,utc);feed(a,c,prey,dt);a.biting=true;}
      }
    }else if(mate&&(!s.water||a.energy>.6)){
      action='cortejo';approach(mate,mateD,reach(mate));
      if(!v&&a.sex===0&&Math.abs(a.alt-mate.alt)<1){
        a.court=(a.courting===mate.id?a.court:0)+dt;a.courting=mate.id;
        if(a.court>3){
          a.due=utc+s.gestation*day;a.mate=mate.id;a.court=0;
          mate.cooldown=utc+day*Math.max(1,s.gestation*.18);a.energy-=.15;mate.energy-=.09;
        }
      }
    }else if(a.energy<.58&&c.food>.01&&(['graze','mixed','nectar','plankton'].includes(s.diet)||colonyFood.has(s.id))){
      action=s.diet==='nectar'?'polinización':'alimentación';
      v=s.id==='blue-whale'?pace*1.18:s.water?pace*.42:0;alt=s.body==='fly'?.3:0;
      if(!walrus&&s.id!=='manatee'){
        a.energy=Math.min(1,a.energy+.033*dt);
        c.food=clamp(c.food+(s.diet==='nectar'?.002:-.0034)*dt,0,1);
      }
      if(!s.water&&!s.small&&c.detritus.length<6&&(!a.dung||utc>a.dung)){
        c.detritus.push({lon:a.lon,lat:a.lat,mass:.21,source:'estiércol'});a.dung=utc+day;
      }
    }else if(migrationDir){
      action='migración';heading=(migrationDir>0?0:Math.PI)+.38*Math.sin(a.lat*5+a.lon);
      if(s.migration==='slope'){
        let best=-Infinity;
        for(let i=0;i<6;i++){
          const dir=tau*i/6,p=shift(a,Math.sin(dir)*13,Math.cos(dir)*13);
          const z=ground(p);
          const score=z?.h*(month<=6?1:-1);
          if(z&&!z.water&&score>best){best=score;heading=dir;}
        }
      }
      v=pace*1.15;a.home={lon:a.lon,lat:a.lat};
    }else if(resting&&!s.water&&!s.air&&a.variation<.68){
      action='reposo';v=0;alt=0;
    }else{
      a.wait=(a.wait||0)-dt;
      const remaining=a.target?distance(a,a.target):0;
      a.stalled=remaining>=a.remaining-.01&&a.speed>.05?(a.stalled||0)+dt:0;
      a.remaining=remaining;
      if(!a.target||a.wait<0||remaining<Math.max(radius+.4,pace*.72)||a.stalled>1.35){
        a.stalled=0;
        a.choice++;a.wait=5+13*choose(a,1);
        const bearing=a.heading+3.6*(choose(a,2)-.5),range=(7+choose(a,3)*13)*pace;
        a.target=shift(a,Math.sin(bearing)*range,Math.cos(bearing)*range);
        if(!s.air&&!s.water&&distance(a,a.home)>68)a.target=a.home;
        a.pause=choose(a,4)<.27&&!s.water&&!s.air;
      }
      heading=toward(a,a.target);
      if(friend&&buddy>Math.max(5,s.size*3))heading+=angleDiff(toward(a,friend)-heading)*.23;
      if(a.pause){v=0;action='reposo';}
    }
    if(action==='explorar'){
      if(s.id==='clownfish'||s.id==='common-octopus'||s.id==='seahorse'){
        const limit=s.id==='clownfish'?.72:s.id==='seahorse'?.45:4;
        if(distance(a,a.home)>limit){heading=toward(a,a.home);action='volver al refugio';}
        else if(s.id==='seahorse'&&Math.sin(a.drift*.35)>.1){v=0;action='sujeción';}
        else if(s.id==='common-octopus'&&night>7&&night<18){v=0;action='reposo';}
      }
      if(s.id==='leafy-seadragon'){
        heading=Math.atan2(a.flowX,a.flowY);v=pace*(.24+.54*Math.abs(Math.sin(a.drift*.7)));
        action='camuflaje';
      }
    }
    if(a.haulout&&a.energy>=.58&&(shore?.water||distance(a,a.home)>=4)&&action==='explorar'){
      heading=toward(a,a.home);action='volver a la colonia';
    }
    if(action!=='cortejo')a.court=0;
    // A migrating flock holds formation. Follow the closest group's course
    // and maintain personal space without orbiting a fixed waypoint.
    if(friend&&action==='migración')heading+=angleDiff(toward(a,friend)-heading)*clamp((buddy-s.size*3)/42,0,.28);
    if(friend&&['explorar','migración'].includes(action)&&(s.water||s.air)){
      const school=social[s.id]&&social[s.id][1]>1;
      heading+=angleDiff(friend.heading-heading)*(school?.72:.38);
      if(school)heading+=angleDiff(toward(a,friend)-heading)*clamp((buddy-s.size*2.6)/Math.max(1,s.size*4),0,.68);
    }
    // Land to rest or feed. Keep moving while turning or descending.
    if(s.air&&!s.small&&a.alt>.25){
      if(!v)alt=0;
      v=Math.max(v,pace*.43);arrival=Math.max(arrival,pace*.43);
    }
    // A washed-over walker can paddle towards its last dry home. A dry
    // walker still treats the waterline as a barrier.
    const afloat=!s.water&&!s.air&&row.d<90&&ground(a)?.water;
    if(afloat){
      action='a flote';v=pace*.59;heading=toward(a,a.home);arrival=Infinity;
      a.block=0;a.wait=0;
    }

    let dry=false;
    if(s.water){
      const floor=shore??ground(a),depth=floor?.depth??12;
      alt=swimTarget(a,s,depth,dt);
      if(action==='carroñeo'&&Number.isFinite(food?.alt))alt=clamp(food.alt,-depth+.05,-.05);
      if(prey&&action==='caza'&&s.body!=='shore'&&s.body!=='lobster')alt=clamp(prey.alt,-depth+.25,-.15);
      if(s.id==='great-white-shark'&&action==='caza'&&nearest>8)alt=Math.max(-depth+.25,prey.alt-4);
      if(s.id==='hammerhead-shark'&&a.nightHunt&&action==='explorar')v*=1.24;
      if(action==='alimentación'&&(walrus||s.id==='manatee')){
        alt=-Math.max(.15,depth-s.size*.2);
        if(!floor?.water||Math.abs(alt-a.alt)>.85){
          action='descenso';
        }else{
          v=pace*.14;
          a.energy=Math.min(1,a.energy+.033*dt);c.food=Math.max(0,c.food-.0034*dt);
        }
      }
      if(s.body==='star')a.alt=alt;
      if(s.id==='common-octopus'&&action!=='huida')alt=-Math.max(.05,depth-.21);
      if(s.id==='seahorse'&&action==='sujeción'&&a.depthReady)alt=a.alt;
      dry=walrus&&floor&&!floor.water;
      if(dry){
        alt=a.alt=0;v=Math.min(1.24,v*.35);
        if(action==='explorar')action='saltos';
        if(action!=='volver al agua'&&distance(a,a.home)>26){heading=toward(a,a.home);v=1.08;arrival=Infinity}
      }
      if(s.body==='shore'&&floor&&!floor.water)alt=0;
      if(s.body==='shore'||s.body==='lobster')a.alt=alt;
      if(!a.depthReady){
        if(!a.herd?.endsWith(':arrival'))a.alt=alt;
        a.depthReady=true;
      }
      if(!dry)a.alt=Math.max(a.alt,-depth+.08);
      if(s.body==='lobster'||s.body==='shore')v*=.43;
    }
    const rate=s.air?5:s.water?clamp(s.size*1.5,1,7):1.5;
    const dz=clamp(alt-a.alt,-dt*rate,dt*rate);
    a.alt+=dz;
    if(s.water)a.pitch=passive||s.id==='seahorse'||s.id==='leafy-seadragon'?0:clamp(dz/Math.max(.01,dt*(a.speed+.8)),-.48,.48);
    if(v>0&&arrival===Infinity&&action!=='volver al agua')heading=Math.atan2(Math.sin(heading)+avoidX,Math.cos(heading)+avoidY);
    if(a.block>0&&!passive&&v>0){heading=a.detour;a.block-=dt;v=pace*.48;}
    a.turn=clamp(angleDiff(heading-a.heading),-1,1);
    a.heading+=clamp(angleDiff(heading-a.heading),-dt*2.6,dt*2.6);
    a.speed+=clamp(v-a.speed,-dt*pace*4,dt*pace*3);
    a.speed=Math.min(a.speed,arrival);
    a.action=action;
    const travel=a.speed*dt;
    if(travel<.0001)continue;
    let next=shift(a,Math.sin(a.heading)*travel,Math.cos(a.heading)*travel);
    let dest=cells.get(cellAt(next.lon,next.lat).key);
    let sample=s.air?null:ground(next);
    // A tile may have refined by metres since the last step or save.
    // Compare both feet on the same mesh before declaring a cliff.
    let cliff=false;
    if(sample&&!s.water&&Number.isFinite(a.z)&&Math.abs(sample.h-a.z)>travel*1.45+.49){
      const here=ground(a);
      if(here)a.z=here.h;
      cliff=Math.abs(sample.h-a.z)>travel*1.45+.49;
    }
    const traversable=g=>g&&(walrus?!g.lake&&(g.water||g.h<3.5&&Math.abs(g.h-(a.z??0))<travel*1.45+.65):
      afloat||(s.body==='shore'?(g.water||g.h<2.3&&!g.lake):g.water===s.water));
    if(!dest||!s.air&&(!traversable(sample)||cliff)){
      // Probe both sides of an obstacle instead of repeating a fixed turn.
      const side=a.variation>.5?1:-1,here=s.air?null:ground(a);
      dest=null;a.wait=0;
      for(const angle of [.58,-.58,1.23,-1.23,1.86,-1.86,2.56,-2.56,Math.PI]){
        const dir=a.heading+angle*side;
        const probe=shift(a,Math.sin(dir)*travel,Math.cos(dir)*travel);
        const cell=cells.get(cellAt(probe.lon,probe.lat).key);
        if(!cell)continue;
        const g=s.air?null:ground(probe);
        if(!s.air&&(!traversable(g)||!s.water&&here&&Math.abs(g.h-here.h)>travel*1.45+.49))continue;
        a.detour=dir;a.heading=dir;a.block=.85;dest=cell;sample=g;next=probe;break;
      }
      if(!dest){a.speed=0;continue;}
    }
    if(sample){
      a.z=sample.h;
      if(walrus&&!sample.water){a.alt=0;a.pitch=0;}
    }
    a.lon=next.lon;a.lat=next.lat;
    if(dest!==c)transfers.push([c,dest,a]);
  }
  for(const [from,to,a] of transfers){
    from.animals.splice(from.animals.indexOf(a),1);to.animals.push(a);
  }
}
