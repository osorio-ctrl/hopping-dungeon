import {creatureLoot} from '../items/yields.js';
import {notice} from './attention.js';
import {preyMobility} from './contact.js';
import {preyStrike,attackStep} from './attacks.js';
import {damage,contact,mend,mobility,bodyFrame,worldCell} from '../combat/injury.js';
import {families,nurse,wave,beach,growth} from './nursery.js';
import {flocks,approachSite} from './airspace.js';
import {moveBird} from './landing.js';
import {inRange,canSpawn,spawnHeight,waterBand} from './ranges.js';
import {social,groupSize,baseSpeed,colonyFood,dietMatch,podPlans,drift} from './behaviour.js';
import {swimTarget} from '../anywater/depth.js';
import {clamp,seed,wrap} from '../world.js';
import {catalog, fungi, species} from './species.js';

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
  if(s.habit)return s.habit!=='duck'&&s.habitats.includes(zone)&&inRange(s,p);
  if(s.water)return aquatic.has(zone)&&zone!=='lake'&&!s.landOnly&&inRange(s,p);
  return s.habitats.includes(zone)||s.habitats.includes('land')&&!aquatic.has(zone)&&!['ice','tundra'].includes(zone);
}
export function season(utc,lat){
  return (new Date(utc).getUTCMonth()+(lat<0?6:0))%12+1;
}
export function migration(s,month,lat){
  if(!s.migration)return 0;
  const spring=s.migration==='current'?[3,4,5]:[4,5,6];
  if(spring.includes(month))return lat<0?-1:1;
  if([9,10,11].includes(month))return lat<0?1:-1;
  return 0;
}
const ageDays=s=>s.body==='bird'?Math.max(32,s.gestation*3):s.body==='penguin'?150:s.small?12:s.body==='fish'?270:s.size>4?1500:s.size<.65?130:635;
export function maturity(a,utc){
  return clamp((utc-a.born)/(ageDays(species[a.kind])*day),0,1);
}
export function animal(s,id,pos,utc,r,sex,child=false){
  const born=child?utc:utc-day*ageDays(s)*(1+r*2.8);
  return {...pos,id,kind:s.id,sex,born,home:{...pos},heading:tau*r,phase:r*6.28,energy:child?.82:.51+.45*r,
    hp:1,action:'reposo',speed:0,alt:s.body==='bird'?0:s.water?-.25-r*1.4:0,
    turn:0,choice:0,cooldown:0,target:null,variation:r};
}
export function seedCell(cell,env,h,depth,lake,utc){
  const {i,j,key}=cell;
  let n=0;
  const random=()=>seed(i,j,5179+n++);
  const zone=habitat(env,h,cell,lake,depth),water=aquatic.has(zone);
  const available=(water?catalog:fungi).filter(s=>suitable(s,zone,env.realm,cell)&&(!s.water||canSpawn(s,cell,{water,depth,lake})));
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
      if(s.water){
        const g={water,depth,lake};
        if(!canSpawn(s,p,g))continue;
        a.alt=spawnHeight(s,g,a.variation);
      }
      if(s.id==='clownfish')a.home={...center};
      a.herd=herd;a.heading=heading+.34*(random()-.5);
      a.birthCell=key;
      record.animals.push(a);
    }
  };
  if(water){
    group(s=>s.diet!=='hunt');
    group(s=>s.diet!=='hunt',.72);
    group(s=>s.diet==='hunt',.47);
  }else group(s=>s.body==='fungus',.7);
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
  for(const a of c.animals){
    if(a.kind==='emperor-chick'&&!a.dead&&utc-a.born>150*day)a.kind='emperor';
    if(a.hatch&&a.dead&&(a.corpseAge>20||utc-a.dead>day)){a.mass=0;continue}
    const s=species[a.kind];
    if(a.dead){
      const mass=a.mass;
      a.mass*=Math.exp(-days*(s.water?.24:.14));
      c.fertility=Math.min(1,c.fertility+(mass-a.mass)*.08);
    }else if(a.due&&!a.nesting&&s.body!=='bird'&&s.body!=='turtle'&&utc>=a.due&&c.animals.length<145&&(s.body!=='penguin'||a.alt===0)){
      const id=c.key+'#'+c.serial++,r=seed(c.serial,a.born/day|0,74);
      const baby=animal(s.id==='emperor'?species['emperor-chick']:s,id,{lon:a.lon,lat:a.lat},utc,r,r>.5?1:0,true);
      baby.alt=a.alt;baby.depthReady=true;baby.entry=a.entry;
      baby.mother=a.id;baby.father=a.mate;baby.herd=a.herd;baby.birthCell=c.key;
      c.animals.push(baby);
      a.cooldown=utc+day*Math.max(2,s.gestation*.45);a.due=0;a.mate=null;
    }
  }
  c.animals=c.animals.filter(a=>!a.dead||a.mass>.005);
}
export function die(a,utc){
  if(a.dead)return;
  const frame=bodyFrame(a);
  if(frame)creatureLoot(a,species[a.kind],worldCell(frame,frame.grid.heart));
  a.dead=utc||1;a.hp=0;a.corpseAge=0;a.action='restos';a.speed=0;a.mass=clamp(species[a.kind].size**2*.48,.025,9);a.due=0;
}
function canHunt(s,b){
  const t=species[b.kind];
  return t!==s&&s.water&&t.water&&!!dietMatch(s,t);
}

// Filter legacy actors before lookup, AI, rendering or re-saving. Keep
// serials and empty cells intact so a removed ID is never recycled.
export function migrateCell(c){
  const retired=new Set(c.animals.filter(a=>!Object.hasOwn(species,a.kind)).map(a=>a.id));
  c.animals=c.animals.filter(a=>!retired.has(a.id));
  for(const a of c.animals){
    if(retired.has(a.huntId)){a.huntId=null;a.biting=false;a.action='explorar';}
    if(a.benthic)delete a.benthic;
  }
  delete c.deepSurvey;
  return c;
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
export function simulate(records,observer,utc,step,ground,player=observer,batch=null,windAt=observer.windAt,trunks=[],plants=null){
  const active=[],bins=new Map(),cells=new Map(),byId=new Map();
  let capacity=64;
  for(const c of records)for(const a of c.animals)if(a.hatch)capacity--;
  for(const c of records){
    cells.set(c.key,c);advanceCell(c,utc);
    capacity-=wave(c,observer,utc,step,animal,capacity);
    for(const a of c.animals){
      const {dx,dy,d}=delta(observer,a);
      const k=Math.floor(dx/48)+Math.floor(dy/48)*65536;
      const row={a,c,k,d,x:dx,y:dy};
      if(!bins.has(k))bins.set(k,[]);
      bins.get(k).push(row);byId.set(a.id,a);active.push(row);
    }
  }
  const family=families(records,active,byId,observer,utc,step,ground,animal,plants);
  const formation=flocks(active);
  const plans=podPlans(active,bins,(a,b)=>canHunt(species[a.kind],b));
  const transfers=[];
  for(const row of active){
    const {a,c,k,x,y}=row,s=species[a.kind];
    if(a.wound)mend(a,step);
    if(a.stiffUntil>performance.now()||a.mealStatus?.id===12){a.huntPlayer=false;continue}
    a.huntPlayer=false;
    if(a.dead||a.ragdoll){
      const dest=cells.get(cellAt(a.lon,a.lat).key);
      if(dest&&dest!==c)transfers.push([c,dest,a]);
      continue;
    }
    a.bodyScale=growth(a,utc);
    if(a.den)continue;
    if(a.hatch&&row.d>94){a.dispersed=true;continue}
    // Stagger far-away agents. Their elapsed time is carried into the
    // next update, while close interactions always run at the full rate.
    const period=s.body==='bird'||batch==null||row.d<90?1:row.d<230?3:8;
    const dt=Math.min(1.3,step+(a.deferred||0));
    if(period>1&&(batch+(a.variation*997|0))%period){a.deferred=dt;continue;}
    a.deferred=0;
    if(a.attack&&!a.attack.hostile)attackStep(a,dt);
    a.biting=false;a.huntId=null;
    const plan=plans.get(a.id);
    const walrus=s.id==='walrus',shore=walrus||s.shore?ground(a):null;
    const care=family.get(a);
    if(s.body==='turtle'&&a.due&&utc>=a.due&&shore&&!c.rookery){
      if(shore.water){
        for(let i=0;i<8;i++){
          const p=shift(a,25*Math.sin(i*.7854),25*Math.cos(i*.7854)),g=ground(p);
          if(g&&!g.water&&g.h<8){beach(c,p,a,ground,utc,1);break}
        }
      }else if(a.entry)beach(c,a,a.entry,ground,utc,1);
      if(c.rookery){a.due=0;a.cooldown=utc+day*120}
    }
    if(care?.home&&shore&&nurse(a,s,care,shore,dt))continue;
    if(a.tending){a.tending=false;a.perched=false}
    if(a.nestling&&!care){a.nestling=false;a.perched=false}
    if(walrus&&shore?.water&&!shore.lake&&!a.haulout)a.entry={lon:a.lon,lat:a.lat};
    if(s.body==='bird')a.drift=(a.drift??a.phase)+dt;
    else if(s.water)drift(a,dt,utc);
    const juvenile=maturity(a,utc)<1;
    const month=season(utc,a.lat),migrationDir=migration(s,month,a.lat);
    const rut=!s.rut||month===s.rut||month===s.rut%12+1;
    const night=((utc/3600000+a.lon/15)%24+24)%24;
    a.nightHunt=s.id==='hammerhead-shark'&&(night<6||night>18);
    a.energy-=dt*(.00095+.00042*(s.body==='bird'?(a.airspeed||0)/s.pace:a.speed/Math.max(.1,s.size)));
    a.energy=Math.max(0,a.energy);
    let hatchling,hatchRange=16;
    let prey,mate,danger,food,friend,nearest=42,mateD=39,threat=32,meal=47,buddy=26;
    let avoidX=0,avoidY=0;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const near=bins.get(k+i+j*65536);
      if(!near)continue;
      for(const other of near){
        const b=other.a;
        if(b===a||b.den?.covered)continue;
        const dx=x-other.x,dy=y-other.y,l=Math.sqrt(dx*dx+dy*dy);
        if(b.hatch&&!b.dead&&l<hatchRange&&(s.id==='kelp-gull'||s.body==='crab'&&l<5||
           (s.id==='great-white-shark'||s.id==='hammerhead-shark')&&!b.dry)){
          hatchling=b;hatchRange=l;
        }
        if(s.body==='bird'&&b.kind!==a.kind&&b.alt<-.55)continue;
        if(l>48||s.water&&Math.abs(a.alt-b.alt)>9)continue;
        const t=species[b.kind];
        if(b.dead){
          if(!['sea-star','clownfish','walrus'].includes(s.id)&&b.mass>.005&&l<meal&&s.water===t.water&&(s.family?s.scavenger:s.diet==='hunt'&&!['slug','snake','penguin','angler'].includes(s.body)||s.body==='crab')){
            meal=l;food=b;
          }
          continue;
        }
        if(b.ragdoll)continue;
        if(t===s){
          if(l<mateD&&a.sex!==b.sex&&!s.chick&&(s.body!=='penguin'||!shore?.water&&b.alt===0)&&rut&&!juvenile&&maturity(b,utc)>=1&&!a.due&&!b.due&&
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
    if(s.diet==='rot'){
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
    const colony=s.body==='siphon',vampire=s.body==='vampire';
    const passive=colony||vampire||s.body==='star'||s.body==='jelly'||s.body==='slug'&&s.id!=='dancer';
    const radius=clamp(s.size*.55,.04,4),pace=s.pace??baseSpeed[s.id]??clamp(s.size*1.25,.38,4);
    let arrival=Infinity,action='explorar',heading=a.heading,v=pace,alt=0;
    const mother=juvenile&&byId.get(a.mother);
    const hunting=!juvenile&&!player.dead&&player.body?.swimming&&!player.free&&!player.map&&
      ['orca','great-white-shark','hammerhead-shark'].includes(s.id)&&distance(a,player)<16&&
      (a.energy<.57||a.panic>0||distance(a,player)<s.size*1.25);
    const encounter=(!passive||vampire)&&notice(a,s,player,dt,ground);
    const flee=encounter?.kind==='huida';
    const reach=b=>Math.max(radius*1.15,(s.size+(species[b.kind]?.size??0))*.52+.095);
    const approach=(b,l,stop,fast=1)=>{
      if(l>stop){
        heading=toward(a,b);
        // Brake before contact and turn in place when a nearby target passes
        // behind. A fixed cruise speed would send fast swimmers around a corpse.
        arrival=Math.min((l-stop*.68)/dt,3*l)*Math.max(0,Math.cos(heading-a.heading));
        v=pace*fast;
      }else v=arrival=0;
    };
    if(a.hatch){
      const run=a.hatch;run.time+=dt;
      if(shore?.water)run.swam=(run.swam||0)+dt;
      action=shore?.water?'nadar mar adentro':'hacia el mar';
      heading=(shore?.water?run.heading:toward(a,run.entry))+.14*Math.sin(run.time*3+a.phase);
      v=(.74+a.variation*.38)*(shore?.water?1.2:.78);
      if(run.swam>6||run.time>40){
        if(shore?.water&&a.variation<.012){delete a.hatch;a.home={lon:a.lon,lat:a.lat}}
        else {
          run.fade=(run.fade??1)-dt*.66;
          if(run.fade<=0)a.dispersed=true;
        }
      }
    }else if(care){
      const target=care.away||care.home;
      heading=toward(a,target);v=pace;
      action=care.away?'buscar alimento':'volver al nido';
      if(s.body==='penguin'&&shore?.water&&care.away){
        action='pesca';a.biting=true;a.energy=Math.min(1,a.energy+dt*.055);
      }
    }else if(hatchling&&a.energy<.94&&!a.attack&&!(a.panic>0)){
      action='caza';heading=toward(a,hatchling);v=pace*2;
      prey=hatchling;a.huntId=prey.id;
      if(hatchRange<Math.max(.28,s.size*.57)&&Math.abs(a.alt-prey.alt)<Math.max(.58,s.size*.55)){
        a.biting=true;die(prey,utc);a.energy=Math.min(1,a.energy+.11);
      }
    }else if(s.chick){
      action='guardería';v=0;
      const adult=byId.get(a.mother);
      if(adult&&!adult.dead&&adult.alt===0&&distance(a,adult)<12){
        approach(adult,distance(a,adult),1.2);
        if(!v&&a.energy<.7&&adult.energy>.42){
          a.biting=true;a.energy+=dt*.07;adult.energy-=dt*.025;action='recibir alimento';
        }
      }else if(c.food>.01&&a.energy<.6){a.energy+=dt*.02;c.food-=dt*.002}
    }else if(passive){
      action=s.bottom?'reptación':'deriva';
      if(colony||vampire||s.body==='jelly'||s.id==='blue-dragon'){
        heading=Math.atan2(a.flowX,a.flowY);v=pace*Math.hypot(a.flowX,a.flowY);
      }else heading+=.45*Math.sin(a.drift*.23);
      if(a.energy<.66&&c.food>.01){
        action='alimentación';
        if(s.bottom)v=0;
        a.energy=Math.min(1,a.energy+.012*dt);c.food=Math.max(0,c.food-.001*dt);
      }
      if(colony){
        const pulse=Math.sin(a.drift*.43+a.phase)>.65;
        v=pace*(pulse?1.45:.24)*(.5+Math.hypot(a.flowX,a.flowY));
        if(action==='deriva')action=pulse?'propulsión':'pesca en deriva';
      }
      if(vampire){
        if(flee||a.panic>0||danger){action='defensa';v=pace*1.9;a.panic=Math.max(0,(a.panic||0)-dt);}
        else if(action==='deriva')action='nieve marina';
      }
    }else if(a.attack?.hostile||a.retaliate>0&&!player.dead&&distance(a,player)<9){
      action='defensa';heading=toward(a,player);v=a.attack?.hostile?0:pace*1.4;
      if(a.attack?.hostile)a.speed=0;
    }else if(hunting){
      action='caza';a.huntPlayer=true;
      const d=distance(a,player);
      approach(player,d,s.size*.94,1.5);
      heading=toward(a,player);
      a.biting=d<s.size*1.25;
    }else if(a.panic>0){
      a.panic-=dt;action='huida';heading=a.escape;v=pace*2.8;
    }else if(flee||danger){
      action='huida';heading=flee?encounter.bearing:toward(a,danger)+Math.PI;
      v=pace*2.1;
    }else if(mother&&!mother.dead&&distance(a,mother)>radius*3+1){
      action='seguir madre';approach(mother,distance(a,mother),radius*2,1.42);
    }else if(walrus&&shore&&!shore.water&&a.entry&&a.energy<.58){
      action='volver al agua';heading=toward(a,a.entry);v=pace*2.4;
    }else if(a.haulout&&a.energy>=.58&&distance(a,a.home)<4&&!shore?.water){
      action='descanso en colonia';v=0;
    }else if(s.body==='crab'&&a.entry&&shore&&a.energy>.4&&
             (shore.water?Math.sin(a.drift*.062+a.phase)<-.12:Math.sin(a.drift*.062+a.phase)>.12)){
      // Visit each side of the tide line for a while before turning back.
      action=shore.water?'volver a la playa':'buscar la orilla';
      heading=toward(a,shore.water?a.home:a.entry);v=pace*1.45;
    }else if(s.id==='coconut-crab'&&night>6&&night<18&&a.energy>.32){
      action='refugio';v=0;
    }else if(s.nocturnal&&night>6&&night<18&&!shore?.water&&a.energy>.29){
      action='reposo diurno';v=0;
    }else if(food&&!plan&&a.energy<.67){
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
        a.chew=Math.max(0,(a.chew||0)-dt);
        if(!a.chew&&!a.attack?.hostile){
          const target={lon:prey.lon,lat:prey.lat,z:(prey.z||0)+prey.alt,r:Math.max(.035,(species[prey.kind]?.size||.2)*.33)};
          const mouth=preyStrike(a,s,prey,target);
          const power=clamp(.32+.13*s.size/species[prey.kind].size,.38,1.15);
          if(mouth&&damage(prey,contact(prey,mouth),power,[Math.sin(heading)*3,Math.cos(heading)*3,1])){
            die(prey,utc);feed(a,c,prey,dt);
          }
          if(mouth)a.chew=.53;
        }
      }
    }else if(s.body==='penguin'&&shore&&!shore.water&&a.entry&&a.energy<.6){
      action='volver al agua';heading=toward(a,a.entry);v=.55;
    }else if(mate&&a.energy>.6){
      action='cortejo';approach(mate,mateD,reach(mate));
      if(!v&&a.sex===0&&Math.abs(a.alt-mate.alt)<1){
        a.court=(a.courting===mate.id?a.court:0)+dt;a.courting=mate.id;
        if(a.court>3){
          a.due=utc+s.gestation*day;a.mate=mate.id;a.court=0;
          mate.cooldown=utc+day*Math.max(1,s.gestation*.18);a.energy-=.15;mate.energy-=.09;
        }
      }
    }else if(a.energy<.58&&c.food>.01&&(s.diet!=='hunt'||colonyFood.has(s.id)||s.procedural||a.energy<.32)){
      // A cell's food reserve also represents small unmodelled prey.
      action='alimentación';
      v=s.id==='blue-whale'?pace*1.18:pace*.42;
      if(!walrus&&s.id!=='manatee'&&s.body!=='turtle'&&(s.body!=='bird'||s.habit==='hover'&&a.action==='libando'||a.alt<.23&&(a.afloat||a.dry&&s.habit!=='scoop'||a.recover>0||s.id==='wilson'))){
        a.energy=Math.min(1,a.energy+.033*dt);
        c.food=Math.max(0,c.food-.0034*dt);
      }
    }else if(migrationDir){
      action='migración';heading=(migrationDir>0?0:Math.PI)+.38*Math.sin(a.lat*5+a.lon);
      v=pace*1.15;a.home={lon:a.lon,lat:a.lat};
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
      }
      heading=toward(a,a.target);
      if(friend&&buddy>Math.max(5,s.size*3))heading+=angleDiff(toward(a,friend)-heading)*.23;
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
    const attending=encounter&&!flee&&!care&&!plan&&!a.attack&&a.energy>.34&&
      (action==='explorar'||action.startsWith('migraci')||action.startsWith('alimentaci')&&a.energy>.5);
    if(attending){
      action=encounter.kind;heading=encounter.bearing;a.biting=false;
      if(action==='acercarse')approach(player,encounter.d,encounter.stop,.68);
      else v=0;
    }
    if(action!=='cortejo')a.court=0;
    // A migrating group holds formation. Follow the closest group's course
    // and maintain personal space without orbiting a fixed waypoint.
    if(friend&&action==='migración')heading+=angleDiff(toward(a,friend)-heading)*clamp((buddy-s.size*3)/42,0,.28);
    if(friend&&['explorar','migración'].includes(action)){
      const school=social[s.id]&&social[s.id][1]>1;
      heading+=angleDiff(friend.heading-heading)*(school?.72:.38);
      if(school)heading+=angleDiff(toward(a,friend)-heading)*clamp((buddy-s.size*2.6)/Math.max(1,s.size*4),0,.68);
    }
    if(s.body==='bird'){
      const air=windAt?.(x,y)??observer.air;
      let goal=Math.atan2(Math.sin(heading)+avoidX,Math.cos(heading)+avoidY);
      const home=row.d>250?Math.atan2(-x,-y):null;
      const order=formation.get(a);
      const follow=!attending&&!care&&order&&action!=='huida'&&action!=='caza'&&!a.attack;
      if(follow){
        goal=order.heading;
        if(order.far&&!s.grounded){a.restTime=0;action='reagruparse'}
      }
      a.wingman=follow?order:null;
      if(care?.home){
        a.site={...care.home,nest:true,face:goal};
        a.siteWait=0;
      }
      if(care?.away){a.site=null;a.perched=false;a.restTime=0;a.siteWait=2}
      const site=approachSite(a,s,shore,dt,row.d<78?plants:null,action,attending?heading:null);
      const chase=action==='caza'&&hatchling&&s.id==='kelp-gull';
      const [east,north]=site??moveBird(a,s,dt,air,goal,chase?'picado':action,shore,care||chase?goal:home);
      if(chase){a.alt=Math.max(.09,a.alt-dt*s.pace*.48);a.action='picado'}
      const next=shift(a,east*mobility(a),north*mobility(a)),dest=cells.get(cellAt(next.lon,next.lat).key);
      const groundNext=ground(next);
      if(!site&&(a.dry||a.afloat)){
        const crosses=groundNext&&groundNext.water!==shore.water;
        if(!groundNext||crosses&&(!s.surface||!canSpawn(s,next,groundNext))||
           !groundNext.water&&Math.abs(groundNext.h-shore.h)>.36){
          a.turn=a.variation>.5?1:-1;a.heading+=a.turn*dt*1.4;a.speed=0;a.wait=0;
          if(!s.grounded)a.restTime=0;
          continue;
        }
        a.dry=!groundNext.water;a.afloat=!a.dry;
      }
      if(groundNext){
        // Preserve absolute altitude over descending voxel steps.
        if((shore&&!a.dry&&!a.afloat)||site)a.alt=Math.max(.01,a.alt+(shore?.h??groundNext.h)-groundNext.h);
        a.z=groundNext.h;
      }
      Object.assign(a,next);
      // Stay with the last loaded cell until a neighbour becomes available.
      if(dest&&dest!==c)transfers.push([c,dest,a]);
      continue;
    }
    let dry=false;
    if(s.water){
      const floor=shore??ground(a),depth=floor?.depth??12;
      alt=swimTarget(a,s,depth,dt);
      if(action==='carroñeo'&&Number.isFinite(food?.alt))alt=clamp(food.alt,-depth+.05,-.05);
      if(prey&&action==='caza')alt=clamp(prey.alt,-depth+.25,-.15);
      if(s.id==='great-white-shark'&&action==='caza'&&nearest>8)alt=Math.max(-depth+.25,prey.alt-4);
      if(a.huntPlayer)alt=clamp(1.15-(player.body.depth||0),-depth+.25,-.15);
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
      if(floor&&floor.water){
        const [lo,hi]=waterBand(s,floor),wave=.5-.5*Math.cos(a.dive);
        if(colony||vampire){
          const mid=lo+(hi-lo)*(.2+.54*a.variation);
          alt=-mid+Math.min((hi-lo)*.16,colony?4:1.2)*Math.sin(a.drift*.1+a.phase);
        }else if(s.bottom){
          const rise=s.id==='dancer'&&action==='huida';
          alt=rise?-depth+Math.min(depth*.65,.85):-depth;
          if(!rise)a.alt=alt;
          if(rise)v=.28;
          if(action==='explorar'&&s.body==='crab'){
            if(s.id==='med-spider'&&Math.sin(.19*a.drift)>0){action='camuflaje';v=0}
            else if(s.id.endsWith('-king')&&friend&&buddy>4){action='reunirse';heading=toward(a,friend)}
            else if(Math.sin(.61*a.drift)>.66){action='reposo';v=0}
            else action='marcha lateral';
          }
        }else if(s.id==='blue-dragon'){alt=-.012}
        else if(s.body==='angler'){
          if(action==='explorar'){action='acecho';v=pace*.1;alt=a.alt+.014*Math.sin(a.drift)}
          if(action==='caza'&&nearest<.54){v=.65;a.biting=true;}
        }else if(s.body==='penguin'||s.body==='snake'||s.body==='turtle'){
          if(action!=='caza'&&action!=='carroñeo')alt=-Math.max(s.size*.09,hi*clamp((wave-.21)/.79,0,1)**(s.body==='snake'?5:1.4));
          if(s.body==='turtle'&&action==='alimentación'){
            alt=-depth+.32;
            if(Math.abs(a.alt-alt)>.5)action='descenso';
            else{v=.08;a.energy=Math.min(1,a.energy+.03*dt);c.food=Math.max(0,c.food-.003*dt)}
          }
          if(action==='explorar'&&wave<.21)action='respirar';
          if(s.body==='snake'&&wave<.24&&action==='respirar'){
            heading=Math.atan2(a.flowX,a.flowY);v=pace*.28;
          }
          if(s.body==='penguin'&&a.entry&&(a.due&&utc>=a.due||a.energy>.84&&distance(a,a.home)>12)&&action==='explorar'){
            heading=toward(a,a.home);action='volver a la colonia';
          }
        }
        if(!s.bottom)alt=clamp(alt,-hi,-lo);
      }
      dry=(walrus||s.shore)&&floor&&!floor.water;
      if(s.body==='crab')a.dry=!!dry;
      if(dry){
        alt=a.alt=0;
        if(s.body!=='crab')v=Math.min(1.24,v*.35);
        if(!walrus){
          v=Math.min(s.chick?.18:s.body==='crab'?.24:.54,v);
          if(action==='explorar')action=s.id==='rockhopper'?'saltos':s.chick?'guardería':'marcha';
        }else if(action==='explorar')action='saltos';
        if(action!=='volver al agua'&&distance(a,a.home)>26){heading=toward(a,a.home);v=1.08;arrival=Infinity}
      }
      if(a.hatch){
        v=(.74+a.variation*.38)*(dry?.78:1.2);
        action=dry?'hacia el mar':'nadar mar adentro';
        alt=dry?0:-Math.min(.15,depth*.75);
        a.dry=!!dry;
      }
      if(care&&s.body==='penguin'){
        heading=toward(a,care.away||care.home);
        v=dry?.66:pace;
        if(!dry)alt=care.home?-.08:-Math.min(depth*.6,3);
        if(care.home&&dry&&distance(a,care.home)<.9)v=.37;
      }
      if(!a.depthReady){
        if(!a.herd?.endsWith(':arrival'))a.alt=alt;
        a.depthReady=true;
      }
      if(!dry&&!s.bottom)a.alt=Math.max(a.alt,-depth+.02);
    }
    const rate=clamp(s.size*1.5,1,7)*mobility(a);
    const dz=clamp(alt-a.alt,-dt*rate,dt*rate);
    a.alt+=dz;
    if(s.water)a.pitch=dry||s.bottom||passive||s.id==='seahorse'||s.id==='leafy-seadragon'?0:clamp(dz/Math.max(.01,dt*(a.speed+.8)),-.48,.48);
    if(a.mealStatus?.id===13||a.mealStatus?.id===14){
      a.huntPlayer=false;a.attack=null;a.retaliate=0;
      const rival=a.mealStatus.rival;
      heading=rival?toward(a,rival):a.heading+Math.sin(3*a.mealStatus.remaining);
      v=rival?pace*1.7:pace*.19;
    }
    if(a.attack?.hostile){v=0;a.speed=0}
    if(v>0&&arrival===Infinity&&action!=='volver al agua')heading=Math.atan2(Math.sin(heading)+avoidX,Math.cos(heading)+avoidY);
    if(a.block>0&&!passive&&v>0){heading=a.detour;a.block-=dt;v=pace*.48;}
    a.turn=clamp(angleDiff(heading-a.heading),-1,1);
    a.heading+=clamp(angleDiff(heading-a.heading),-dt*2.6,dt*2.6);
    v*=mobility(a);
    a.speed+=clamp(v-a.speed,-dt*pace*4,dt*pace*3);
    a.speed=Math.min(a.speed,arrival);
    a.action=action;
    const travel=a.speed*dt*preyMobility(a);
    if(travel<.0001)continue;
    let next=shift(a,Math.sin(a.heading)*travel,Math.cos(a.heading)*travel);
    let dest=cells.get(cellAt(next.lon,next.lat).key);
    let sample=ground(next);
    // Spawn bands describe where a population starts, not walls at the tide line.
    const traversable=(g,p)=>g&&!g.lake&&(a.hatch||s.body==='penguin'&&care?
      g.water||g.h<14:s.body==='crab'?
      g.water||g.h>=0&&g.h<45&&Math.abs(g.h-(a.z??0))<travel*1.45+(shore?.water?1.35:.65):
      g.water?
      !s.landOnly&&(!s.procedural||canSpawn(s,p,g)):
      (walrus&&g.h<3.5||s.shore&&canSpawn(s,p,g))&&Math.abs(g.h-(a.z??0))<travel*1.45+.65);
    if(!dest||!traversable(sample,next)){
      // Probe both sides of an obstacle instead of repeating a fixed turn.
      const side=a.variation>.5?1:-1;
      dest=null;a.wait=0;
      for(const angle of [.58,-.58,1.23,-1.23,1.86,-1.86,2.56,-2.56,Math.PI]){
        const dir=a.heading+angle*side;
        const probe=shift(a,Math.sin(dir)*travel,Math.cos(dir)*travel);
        const cell=cells.get(cellAt(probe.lon,probe.lat).key);
        if(!cell)continue;
        const g=ground(probe);
        if(!traversable(g,probe))continue;
        a.detour=dir;a.heading=dir;a.block=.85;dest=cell;sample=g;next=probe;break;
      }
      if(!dest){a.speed=0;continue;}
    }
    if(sample){
      if(s.body==='crab'){
        a.dry=!sample.water;
        if(shore&&shore.water!==sample.water){
          const start={lon:a.lon,lat:a.lat};
          if(sample.water){a.home=start;a.entry={...next}}
          else {a.entry=start;a.home={...next}}
        }
      }
      a.z=sample.h;
      if(s.bottom&&(action!=='huida'||s.body==='crab')&&sample.water)a.alt=-sample.depth;
      if((walrus||s.shore)&&!sample.water){a.alt=0;a.pitch=0;}
    }
    a.lon=next.lon;a.lat=next.lat;
    if(dest!==c)transfers.push([c,dest,a]);
  }
  for(const c of records){
    if(c.animals.some(a=>a.dispersed))c.animals=c.animals.filter(a=>!a.dispersed);
  }
  for(const [from,to,a] of transfers){
    if(a.dispersed)continue;
    from.animals.splice(from.animals.indexOf(a),1);to.animals.push(a);
  }
}
