import {beach} from './nursery.js';
import {canSpawn,spawnHeight} from './ranges.js';
import {reefNames} from './soft.js';
import {social,groupSize} from './behaviour.js';
import {animal,habitat,shift,span,suitable,distance} from './ecology.js';
import {species,catalog} from './species.js';
import {seed} from '../world.js';

// All mobile wildlife comes from the same authored roster as the viewer.
function chooseGroup(p,env,g,depth,r,opening=false,nearby=null){
  if(!g.water||g.lake)return;
  const zone=habitat(env,g.h,p,false,depth);
  const possible=catalog.filter(s=>suitable(s,zone,env.realm,p)&&canSpawn(s,p,g)&&
    (!opening||!s.bottom&&s.body!=='angler'&&s.body!=='bird')&&
    (g.depth??depth)>s.size*.6&&(opening?s.size<=4.5:s.size<5||depth>90));
  const fresh=nearby?possible.filter(s=>!nearby.has(s.id)):possible;
  const options=fresh.length?fresh:possible;
  return options[Math.floor(r()*options.length)];
}
function place(c,s,p,utc,r,heading,g,alt){
  const id=c.key+'#'+c.serial++;
  const a=animal(s,id,p,utc,r(),c.serial%2);
  a.birthCell=c.key;a.heading=heading;a.z=g.h;
  a.energy=.71+r()*.25;
  a.alt=spawnHeight(s,g,a.variation,alt);a.depthReady=true;
  c.animals.push(a);
  return a;
}

// A haul-out occupies a gently sloping Arctic shoreline. The members are
// ordinary persisted actors. Only a subset is skinned each frame.
export function haulout(c,cell,ground,utc,r){
  if(cell.lat<60||cell.lat>82)return;
  let centre,entry;
  outer:for(const x of [0,-42,42])for(const y of [0,-42,42]){
    const p=shift(cell,x,y),g=ground(p);
    if(!g||g.lake||g.water||g.h>2.4)continue;
    for(const [dx,dy] of [[24,0],[-24,0],[0,24],[0,-24]]){
      const wet=ground(shift(p,dx,dy));
      if(wet?.water&&!wet.lake){centre=p;entry=shift(p,dx,dy);break outer;}
    }
  }
  if(!centre)return;
  const heading=2*Math.PI*r();
  const sn=Math.sin(heading),cs=Math.cos(heading);
  for(let i=-10;i<=10;i++)for(let j=-9;j<=9;j++){
    if(i*i+j*j>102)continue;
    // Stagger the resting animals along the local herd axis, breaking
    // up straight rows without creating isolated individuals offshore.
    const across=4.35*(i+.5*(j&1)+.36*(r()-.5)+.48*Math.sin(.63*j));
    const along=7.25*(j+.18*(r()-.5)+.32*Math.sin(.71*i));
    const p=shift(centre,cs*across+sn*along,-sn*across+cs*along);
    const g=ground(p);
    if(!g||g.water||!canSpawn(species.walrus,p,g)||g.h>3.2||c.animals.length>=320)continue;
    const a=place(c,species.walrus,p,utc,r,heading+(r()-.5)*.62+(r()<.26?Math.PI:0),g,0);
    a.herd=c.key+':haulout';a.haulout=true;a.entry=entry;a.action='descanso en colonia';
  }
}
// One upgrade for existing saves, including cells which used to be almost
// empty. Never replace an existing individual or refill a hunted group.
export function populate(c,cell,lookup,ground,depth,utc){
  if(!c.coastalSurvey){
    c.coastalSurvey=1;
    let n=0;
    const random=()=>seed(cell.i,cell.j,28687+n++);
    if((!c.residents||c.animals.length)&&random()<.12)haulout(c,cell,ground,utc,random);
  }
  // Survey existing cells once. Leave depleted cells empty and keep
  // persisted individuals, IDs and the normal on-screen population budget.
  if(!c.marineSurvey){
    c.marineSurvey=1;
    if(!c.residents||c.animals.length){
      const rand=seed(cell.i,cell.j,91433);
      const site=shift(cell,0,0),g=ground(site);
      if(g?.water&&!g.lake){
        const env=lookup(site.lon,site.lat),zone=habitat(env,g.h,site,false,g.depth);
        const choices=['blue-whale','sperm-whale','narwhal','walrus','manatee']
          .map(id=>species[id]).filter(s=>suitable(s,zone,env.realm,site)&&canSpawn(s,site,g)&&g.depth>s.size&&
            (s.id!=='walrus'||g.depth<75)&&(!s.id.endsWith('-whale')||g.depth>70));
        if(choices.length&&rand<.13){
          let n=0;
          const r=()=>seed(cell.i,cell.j,1994+n++);
          const s=choices[Math.floor(r()*choices.length)];
          const count=groupSize(s,r,1),heading=r()*Math.PI*2;
          for(let k=0;k<count;k++){
            const p=shift(site,k*s.size*1.6,Math.sin(k)*s.size*1.3),floor=ground(p);
            if(!floor?.water||!canSpawn(s,p,floor))continue;
            const a=place(c,s,p,utc,r,heading,floor,null);
            a.herd=c.key+':marine';
          }
        }
      }
    }
  }
  // Existing surveyed ocean saves won't run the resident seeder again.
  // Add one local group only once, and preserve depopulated cells.
  const beforeReef=c.animals.length;
  if(!c.reefSurvey){
    c.reefSurvey=1;
    if(c.residents&&c.animals.length){
      const g=ground(cell);
      if(g?.water&&!g.lake){
        const env=lookup(cell.lon,cell.lat),zone=habitat(env,g.h,cell,false,depth);
        const choices=Object.keys(reefNames).map(id=>species[id]).filter(s=>
          suitable(s,zone,env.realm,cell)&&canSpawn(s,cell,g)&&!c.animals.some(a=>a.kind===s.id));
        let n=0;
        const r=()=>seed(cell.i,cell.j,58037+n++);
        if(choices.length){
          const s=choices[Math.floor(r()*choices.length)],count=groupSize(s,r,s.group);
          const heading=r()*Math.PI*2;
          for(let i=0;i<count;i++){
            const p=shift(cell,(i-count/2)*s.size*1.7,r()*s.size),floor=ground(p);
            if(!floor?.water||!canSpawn(s,p,floor)||floor.depth<s.size*.6)continue;
            const a=place(c,s,p,utc,r,heading,floor,null);
            a.herd=c.key+':reef';
            if(s.id==='clownfish')a.home={lon:cell.lon,lat:cell.lat};
          }
        }
      }
    }
  }
  if(!c.beachSurvey&&Math.abs(cell.lat)<28&&(!c.residents||c.animals.length)){
    c.beachSurvey=1;
    // A low dry bank and a saltwater neighbour are both necessary.
    const land=[],water=[];
    for(let i=0;i<16;i++){
      const p=shift(cell,(i%4-1.5)*36,(Math.floor(i/4)-1.5)*36),g=ground(p);
      if(!g||g.lake)continue;
      if(g.water)water.push(p);else if(g.h<8)land.push(p);
    }
    if(land.length&&water.length){
      const p=land[0],q=water.sort((a,b)=>distance(p,a)-distance(p,b))[0];
      beach(c,p,q,ground,utc);
      if(c.rookery){
        const n=c.rookery.nests[0],r=()=>seed(cell.i,cell.j,2300+c.serial);
        const s=species['kelp-gull'];
        if(canSpawn(s,q,ground(q))){
          for(let i=0;i<s.group;i++){
            const pos=shift(q,(i%2?1:-1)*Math.ceil(i/2)*3,-Math.ceil(i/2)*3);
            const a=place(c,s,pos,utc,r,0,ground(pos)||ground(q));
            Object.assign(a,{herd:c.key+':gulls',alt:3,energy:.56});
          }
        }
        const crab=catalog.find(s=>s.body==='crab'&&canSpawn(s,n,ground(n)));
        if(crab){
          const a=place(c,crab,{lon:n.lon,lat:n.lat},utc,r,0,ground(n));
          a.entry=n.entry;a.energy=.62;
        }
      }
    }
  }
  if(!c.littoralSurvey){
    c.littoralSurvey=1;
    if(!c.residents||c.animals.length){
      let n=0;
      const r=()=>seed(cell.i,cell.j,84645+n++);
      // Sample both sides of the coast. Colonies must have a reachable
      // saltwater neighbour even where a chart pixel overlaps land.
      const coastal=catalog.filter(s=>s.shore&&!s.chick&&s.body!=='bird'&&s.body!=='turtle');
      for(let j=0;j<16;j++){
        const p=shift(cell,((j%4)-1.5)*36,(Math.floor(j/4)-1.5)*36),g=ground(p);
        if(!g||g.lake)continue;
        if(g.water){
          if(!c.residents||c.animals.length!==beforeReef)continue;
          const opts=catalog.filter(s=>s.procedural&&!s.habit&&canSpawn(s,p,g));
          if(opts.length){
            const s=opts[Math.floor(r()*opts.length)];
            place(c,s,p,utc,r,6.28*r(),g).herd=c.key+':survey';
          }
          continue;
        }
        const opts=coastal.filter(s=>canSpawn(s,p,g));
        if(!opts.length)continue;
        const entry=[[22,0],[0,22],[-22,0],[0,-22],[63,0],[-63,0],[0,63],[0,-63]]
          .map(([x,y])=>shift(p,x,y)).find(pos=>{const q=ground(pos);return q?.water&&!q.lake});
        if(!entry)continue;
        const s=opts[Math.floor(r()*opts.length)],count=groupSize(s,r,1),herd=c.key+':colony';
        for(let k=0;k<count;k++){
          const q=k?shift(p,(r()-.5)*11,(r()-.5)*11):p,floor=ground(q);
          if(floor?.water||!canSpawn(s,q,floor))continue;
          const adult=place(c,s,q,utc,r,6.28*r(),floor);
          Object.assign(adult,{entry,herd});
          if(s.body==='penguin'&&k%2===1){
            const mate=c.animals.find(a=>a.herd===herd&&a.kind===s.id&&!a.due&&a!==adult&&!a.cooldown);
            if(mate){mate.due=utc+s.gestation*86400000;mate.mate=adult.id;adult.cooldown=mate.due}
          }
          if(s.id==='emperor'&&k%2===0){
            const pos=shift(q,.95,0),land=ground(pos),chick=species['emperor-chick'];
            if(land&&!land.water&&canSpawn(chick,pos,land)){
              const a=place(c,chick,pos,utc,r,adult.heading,land);
              Object.assign(a,{herd,mother:adult.id,born:utc,action:'guardería'});
            }
          }
        }
        break;
      }
    }
  }
  // One pass for pre-existing populated cells. Do not resurrect depleted ones.
  if(!c.pelagicSurvey){
    c.pelagicSurvey=1;
    if(c.residents&&c.animals.length&&seed(cell.i,cell.j,95070)<.43){
      const g=ground(cell);
      const pool=['giant-siphonophore','vampire-squid','black-browed','giant-petrel','fulmar','wilson']
        .map(id=>species[id]).filter(s=>g?.water&&canSpawn(s,cell,g)&&!c.animals.some(a=>a.kind===s.id));
      let n=0;
      const r=()=>seed(cell.i,cell.j,95071+n++);
      if(pool.length)place(c,pool[Math.floor(r()*pool.length)],shift(cell,0,0),utc,r,6.28*r(),g);
    }
  }
  if((c.birdSurvey||0)<2){
    const upgrade=c.birdSurvey===1;
    let n=0;
    const r=()=>seed(cell.i,cell.j,61562+n++);
    if(upgrade?c.animals.length&&!c.animals.some(a=>species[a.kind]?.family):!c.residents||c.animals.length){
      // One small flock per patch at most. Sample both banks before
      // falling back to dry land. Farms never seed the open ocean.
      const sites=[];
      for(let k=0;k<6;k++){
        const p=shift(cell,(r()-.5)*132,(r()-.5)*132),g=ground(p);
        if(g)sites.push({p,g});
      }
      const bank=sites.some(x=>x.g.water);
      for(const {p,g} of sites.sort((a,b)=>Number(b.g.lake)-Number(a.g.lake))){
        if(g.water&&!g.lake)continue;
        const env=lookup(p.lon,p.lat),zone=habitat(env,g.h,p,g.lake,g.depth);
        const pool=catalog.filter(s=>s.habit&&(!upgrade||s.family)&&!s.extinct&&canSpawn(s,p,g)&&(g.lake||
          (s.habit==='duck'?bank:s.habitats.includes(zone))));
        if(!pool.length)continue;
        if(!bank&&r()>.48)break;
        const s=pool[Math.floor(r()*pool.length)],bearing=r()*6.28;
        for(let k=0;k<s.group&&c.animals.length<145;k++){
          const pos=shift(p,(r()-.5)*6,(r()-.5)*6),floor=ground(pos);
          if(!canSpawn(s,pos,floor))continue;
          const a=place(c,s,pos,utc,r,bearing,floor);
          const settled=s.grounded||a.variation<.62;
          a.herd=c.key+':birds';a.alt=settled?0:1.8+a.variation*3;
          a.dry=settled&&!floor.water;a.afloat=settled&&floor.water;
          a.restTime=settled?4+r()*10:0;
          if(k===1&&!floor.water){
            const mate=c.animals.find(b=>b.kind===s.id&&b.herd===a.herd&&b!==a);
            if(mate&&mate.variation<.36){
              mate.sex=0;a.sex=1;
              mate.due=utc+s.gestation*86400000*(.1+.9*a.variation);
              mate.mate=a.id;a.cooldown=mate.due;
            }
          }
        }
        break;
      }
    }
    c.birdSurvey=2;
  }
  if(c.residents)return;
  c.residents=1;
  const {i,j}=cell;
  let n=0;
  const r=()=>seed(i,j,17329+n++);
  const patch=span/4;
  for(let k=0;k<16;k++){
    if(k%3===1)continue;
    const center=shift(cell,(k%4-1.5+(r()-.5)*.54)*patch,
      (Math.floor(k/4)-1.5+(r()-.5)*.54)*patch);
    const g=ground(center);
    if(!g?.water||g.lake)continue;
    const s=chooseGroup(center,lookup(center.lon,center.lat),g,depth,r);
    if(!s)continue;
    const herd=c.key+':resident:'+k,dir=r()*Math.PI*2;
    const count=groupSize(s,r,s.size>3.5?1:s.water&&s.size<.6?3:2);
    const spread=social[s.id]?Math.max(.24,s.size*2.1):Math.max(5,s.size*3.1);
    for(let m=0;m<count;m++){
      const p=shift(center,(m-(count-1)*.5)*spread*.66,(r()-.5)*spread);
      const floor=ground(p);
      if(!floor?.water||!canSpawn(s,p,floor)||floor.depth<s.size*.6)continue;
      const a=place(c,s,p,utc,r,dir+r()*.45,floor,null);
      if(s.id==='clownfish')a.home={...center};
      a.herd=herd;
    }
  }
}

// Only during the initial loading screen. This group becomes part of the
// same saved ecology as every other animal. Walking never calls this routine.
export function openingGroup(c,player,lookup,ground,utc,score){
  if(c.arrival)return;
  const g=ground(player);
  if(!g)return;
  let n=7904;
  const r=()=>seed(c.serial,Math.floor(player.lat*1e5),++n);
  const env=lookup(player.lon,player.lat);
  const nearby=new Set(c.animals.filter(a=>distance(a,player)<19).map(a=>a.kind));
  const s=chooseGroup(player,env,g,g.depth??400,r,true,nearby);
  if(!s)return;
  const heading=player.heading,cs=Math.cos(heading),sn=Math.sin(heading);
  const count=groupSize(s,r,2),chosen=[];
  for(const side of [-1,1]){
    const candidates=[];
    for(const ahead of s.size>2.5?[8,13,19,26,35]:[4,8,13,19,26,35]){
      const across=side*(ahead===4?4.45:ahead===8?3.35:4.35+ahead*.18);
      const p=shift(player,sn*ahead+cs*across,cs*ahead-sn*across);
      const floor=ground(p);
      if(!floor?.water||!canSpawn(s,p,floor)||floor.depth<s.size*.6)continue;
      const mark=score(p,floor,s);
      if(Number.isFinite(mark))candidates.push({p,floor,mark});
    }
    candidates.sort((a,b)=>b.mark-a.mark);
    for(const {p,floor} of candidates){
      if(chosen.some(a=>distance(a,p)<Math.max(4,s.size*2)))continue;
      if(c.animals.some(a=>!a.dead&&!species[a.kind].small&&distance(a,p)<s.size*1.6))continue;
      const a=place(c,s,p,utc,r,heading+side*(chosen.length%2?.36:1.1),floor,s.water?-(player.body?.depth||.12):null);
      a.herd=c.key+':arrival';a.action='explorar';
      if(s.body==='whale')a.dive=1.3-a.variation*5;
      a.target=shift(p,Math.sin(a.heading)*4,Math.cos(a.heading)*4);
      a.wait=7;
      chosen.push(a);
      if(chosen.length>=count){c.arrival=true;return;}
      if(side===-1&&chosen.length>=count/2)break;
    }
  }
  if(chosen.length)c.arrival=true;
}
