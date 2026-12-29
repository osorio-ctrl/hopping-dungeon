import {reefNames} from './soft.js';
import {social,groupSize} from './behaviour.js';
import {animal,habitat,shift,span,suitable,distance} from './ecology.js';
import {species,catalog} from './species.js';
import {seed} from '../world.js';

function chooseGroup(p,env,ground,depth,r,sky=false,opening=false,nearby=null){
  const zone=habitat(env,ground.h,p,ground.lake,depth);
  const possible=catalog.filter(s=>!s.small&&s.air===sky&&suitable(s,zone,env.realm,p));
  if(sky)return possible[Math.floor(r()*possible.length)];
  // Keep the existing predators. Fill the gaps with grazing groups, schools
  // and occasional omnivores, using the local habitat even on mixed coastlines.
  const local=possible.filter(s=>s.water===ground.water);
  if(ground.water){
    if(!opening&&r()<.46){
      const options=local.filter(s=>s.size<5||depth>90);
      if(options.length)return options[Math.floor(r()*options.length)];
    }
    const swimmers=local.filter(s=>s.size>.48&&s.size<=4.5&&
      (s.body==='whale'||s.body==='fin'||s.diet!=='hunt'||s.id==='bluefin-tuna'));
    if(swimmers.length&&(opening||r()<.39)){
      const surfacing=swimmers.find(s=>s.body==='whale');
      if(opening&&surfacing)return surfacing;
      return swimmers[Math.floor(r()*swimmers.length)];
    }
  }
  const peaceful=local.filter(s=>s.diet!=='hunt'&&s.size<7&&s.id!=='brown-rat');
  const large=peaceful.filter(s=>s.size>=(ground.water?.4:1)&&s.diet!=='carrion');
  const pool=large.length&&(opening||r()<.8)?large:peaceful.length?peaceful:local.filter(s=>s.size<5);
  const other=nearby&&pool.filter(s=>!nearby.has(s.id));
  const options=other?.length?other:pool;
  return options[Math.floor(r()*options.length)];
}
function place(c,s,p,utc,r,heading,g,alt){
  const id=c.key+'#'+c.serial++;
  const a=animal(s,id,p,utc,r(),c.serial%2);
  a.birthCell=c.key;a.heading=heading;a.z=g.h;
  a.energy=.71+r()*.25;
  if(alt!=null)a.alt=alt;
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
    if(!g||g.water||g.lake||g.h>3.2||c.animals.length>=320)continue;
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
  // Seed deep foragers in world coordinates, including on existing saves.
  // They live in the ordinary cell ledger and never follow the camera.
  if(!c.deepSurvey&&c.zone==='ocean'){
    let n=0;
    const random=()=>seed(cell.i,cell.j,25167+n++);
    for(let k=0;k<9;k++){
      const p=shift(cell,(k%3-1+(random()-.5)*.58)*span/3,
        (Math.floor(k/3)-1+(random()-.5)*.58)*span/3);
      const g=ground(p);
      if(!g?.water||g.lake||!(g.depth>55))continue;
      const kinds=p.lat>35?['atlantic-cod','blue-shark','atlantic-cod']:
        ['blue-shark','hammerhead-shark','swordfish','bluefin-tuna','tiger-shark'];
      const s=species[kinds[Math.floor(random()*kinds.length)]];
      const a=place(c,s,p,utc,random,random()*Math.PI*2,g,5-g.depth);
      a.benthic=true;a.herd=c.key+':slope:'+k;
    }
    c.deepSurvey=1;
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
          .map(id=>species[id]).filter(s=>suitable(s,zone,env.realm,site)&&g.depth>s.size&&
            (s.id!=='walrus'||g.depth<75)&&(!s.id.endsWith('-whale')||g.depth>70));
        if(choices.length&&rand<.13){
          let n=0;
          const r=()=>seed(cell.i,cell.j,1994+n++);
          const s=choices[Math.floor(r()*choices.length)];
          const count=groupSize(s,r,1),heading=r()*Math.PI*2;
          for(let k=0;k<count;k++){
            const p=shift(site,k*s.size*1.6,Math.sin(k)*s.size*1.3),floor=ground(p);
            if(!floor?.water||floor.lake)continue;
            const a=place(c,s,p,utc,r,heading,floor,null);
            a.herd=c.key+':marine';
          }
        }
      }
    }
  }
  // Existing surveyed ocean saves won't run the resident seeder again.
  // Add one local group only once, and preserve depopulated cells.
  if(!c.reefSurvey){
    c.reefSurvey=1;
    if(c.residents&&c.animals.length){
      const g=ground(cell);
      if(g?.water&&!g.lake){
        const env=lookup(cell.lon,cell.lat),zone=habitat(env,g.h,cell,false,depth);
        const choices=Object.keys(reefNames).map(id=>species[id]).filter(s=>
          suitable(s,zone,env.realm,cell)&&!c.animals.some(a=>a.kind===s.id));
        let n=0;
        const r=()=>seed(cell.i,cell.j,58037+n++);
        if(choices.length){
          const s=choices[Math.floor(r()*choices.length)],count=groupSize(s,r,s.group);
          const heading=r()*Math.PI*2;
          for(let i=0;i<count;i++){
            const p=shift(cell,(i-count/2)*s.size*1.7,r()*s.size),floor=ground(p);
            if(!floor?.water||floor.lake||floor.depth<s.size*.6)continue;
            const a=place(c,s,p,utc,r,heading,floor,null);
            a.herd=c.key+':reef';
            if(s.id==='clownfish')a.home={lon:cell.lon,lat:cell.lat};
          }
        }
      }
    }
  }
  if(c.residents)return;
  c.residents=1;
  const {i,j}=cell;
  let n=0;
  const r=()=>seed(i,j,17329+n++);
  const patch=span/4;
  for(let k=0;k<19;k++){
    const sky=k>=16;
    const x=sky?(r()-.5)*.8*span:(k%4-1.5+(r()-.5)*.54)*patch;
    const y=sky?(r()-.5)*.8*span:(Math.floor(k/4)-1.5+(r()-.5)*.54)*patch;
    const center=shift(cell,x,y);
    const g=ground(center);
    if(!g)continue;
    // Intertidal residents use actual wet neighbours, never a dry inland patch.
    if(!sky&&!g.water&&g.h<2.2){
      for(const [dx,dy] of [[8,0],[-8,0],[0,8],[0,-8]]){
        const wet=ground(shift(center,dx,dy));
        if(!wet?.water||wet.lake)continue;
        const s=species[['hermit-crab','fiddler-crab','red-crab'][Math.floor(r()*3)]];
        const a=place(c,s,center,utc,r,r()*Math.PI*2,g,0);
        a.herd=c.key+':beach:'+k;a.beach=true;
        break;
      }
    }
    if(!sky&&g.water&&k%3===1)continue;
    const s=chooseGroup(center,lookup(center.lon,center.lat),g,depth,r,sky);
    if(!s)continue;
    const herd=c.key+':resident:'+k,dir=r()*Math.PI*2;
    const count=groupSize(s,r,s.size>3.5?1:s.water&&s.size<.6?3:2);
    const spread=social[s.id]?Math.max(.24,s.size*2.1):Math.max(5,s.size*3.1);
    for(let m=0;m<count;m++){
      const p=shift(center,(m-(count-1)*.5)*spread*.66,(r()-.5)*spread);
      const floor=ground(p);
      if(!floor||!sky&&(floor.water!==s.water||s.water&&floor.depth<s.size*.6))continue;
      const a=place(c,s,p,utc,r,dir+r()*.45,floor,sky?6+k%3*7+r()*3:null);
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
  const diving=player.body?.depth>1;
  const reefFish=species[g.depth>55?'blue-shark':'pufferfish'];
  const s=diving&&!g.lake&&suitable(reefFish,g.depth>55?'ocean':habitat(env,g.h,player,false,g.depth),env.realm,player)?
    reefFish:chooseGroup(player,env,g,g.depth??400,r,false,true,nearby);
  if(!s)return;
  const heading=player.heading,cs=Math.cos(heading),sn=Math.sin(heading);
  const count=2,chosen=[];
  for(const side of [-1,1]){
    const candidates=[];
    for(const ahead of s.size>2.5?[8,13,19,26,35]:[4,8,13,19,26,35]){
      const across=side*(ahead===4?4.45:ahead===8?3.35:4.35+ahead*.18);
      const p=shift(player,sn*ahead+cs*across,cs*ahead-sn*across);
      const floor=ground(p);
      if(!floor||floor.water!==s.water)continue;
      const mark=score(p,floor,s);
      if(Number.isFinite(mark))candidates.push({p,floor,mark});
    }
    candidates.sort((a,b)=>b.mark-a.mark);
    for(const {p,floor} of candidates){
      if(chosen.some(a=>distance(a,p)<Math.max(4,s.size*2)))continue;
      if(c.animals.some(a=>!a.dead&&!species[a.kind].small&&distance(a,p)<s.size*1.6))continue;
      const a=place(c,s,p,utc,r,heading+side*(chosen.length%2?.36:1.1),floor,s.water?-(player.body?.depth||.12):null);
      if(diving&&g.depth>55)a.benthic=true;
      a.herd=c.key+':arrival';a.action='explorar';
      if(s.body==='whale')a.dive=1.3-a.variation*5;
      a.target=shift(p,Math.sin(a.heading)*4,Math.cos(a.heading)*4);
      a.wait=7;
      chosen.push(a);
      if(chosen.length>=count/2*(side===-1?1:2))break;
    }
  }
  if(chosen.length)c.arrival=true;
}
