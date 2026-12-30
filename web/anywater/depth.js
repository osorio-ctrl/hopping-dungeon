import {marineDepth} from '../fauna/behaviour.js';
import {basinDistance,basinWeight} from '../leviatham/migration.js';
import {clamp,wrap} from '../world.js';

// Bilinear samples of the world elevation map. Compress the abyssal depths
// for gameplay, with continuous, geographically fixed ridges between samples.
export function chartDepth(data,p){
  const u=(wrap(p.lon)+180)*10-.5,v=clamp((90-p.lat)*10-.5,0,1798.9999);
  const i=Math.floor(u),j=Math.floor(v),x=u-i,y=v-j;
  const sample=(a,b)=>{
    const k=4*(3600*b+(a+3600)%3600);
    return 32768-data[k]*256-data[k+1];
  };
  return (1-y)*((1-x)*sample(i,j)+x*sample(i+1,j))+y*((1-x)*sample(i,j+1)+x*sample(i+1,j+1));
}

export function depthAt(data,p,lake=false,shore){
  const metres=chartDepth(data,p);
  const east=Math.sin(p.lon*Math.PI/180)*6371000,north=p.lat*111195;
  const ridge=Math.sin(.049*east+.023*north)+.68*Math.sin(.12*north-.064*east)+.23*Math.sin(.317*east+.14*north);
  const basin=lake?8:9+Math.sqrt(Math.max(0,metres))*2.05;
  const shelf=clamp((basin-48)/52,0,1);
  const ledge=Math.sin(.059*east-.043*north)+.57*Math.cos(.092*north+.035*east);
  const compressed=clamp(basin+ridge*(lake?1.2:2.2)-shelf*4.8*Math.max(0,ledge)**2,5,196);
  // Retain the scale of the abyssal passages under the 14.4 km boss.
  const weight=lake||metres<500?0:basinWeight(basinDistance(p.lon,p.lat))*clamp((metres-500)/500,0,1);
  const open=compressed+weight*(Math.max(5300,metres)+ridge*2.2-compressed);
  const metresToLand=shore?.shoreDistance(p)??Infinity;
  if(metresToLand>74)return open;
  const t=clamp((metresToLand-30)/44,0,1);
  return Math.min(open,.18+metresToLand*.39+open*t*t*(3-2*t));
}

export function buoyancy(body,axis,depth,dt,fast=false){
  body.immersionBlend=(body.immersionBlend||0)+(Number(!!body.swimming)-(body.immersionBlend||0))*(1-Math.exp(-dt*8));
  if(!body.swimming){body.holdDepth=false;body.depth=body.sink=body.bob=0;return;}
  body.swell=((body.swell||0)+dt*2.15)%(2*Math.PI);
  const max=Math.max(0,depth-1.5);
  const target=axis?(fast?8:4.6)*axis:body.holdDepth?0:body.speed>.1?-.19:-1.02;
  const v=body.sink||0;
  const drag=body.entry&&v>0&&!axis?2.85:5;
  const k=1-Math.exp(-dt*drag);
  body.sink=v+(target-v)*k;
  body.depth=clamp((body.depth||0)+target*dt+(v-target)*k/drag,0,max);
  if(!body.depth||body.depth===max)body.sink=0;
  body.bob=.105*Math.sin(body.swell)*Math.max(0,1-body.depth/2);
}

export function swimTarget(a,s,depth,dt){
  const bottom=Math.max(.3,depth-s.size*.18-.12);
  // A slow dive cycle, phase-offset by individual. Whale cycles include a
  // surface interval for breathing. Reef grazers forage close to the bed.
  const speed=s.body==='whale'?.12:s.body==='octopus'?.23:.18;
  a.dive=((a.dive??a.phase)+dt*speed*(.76+a.variation*.48))%(2*Math.PI);
  const wave=.5-.5*Math.cos(a.dive);
  const custom=marineDepth(a,s,depth,wave,bottom);
  if(custom!=null)return custom;
  if(s.body==='whale')return -Math.min(bottom,s.size*.087+bottom*.72*Math.max(0,(wave-.19)/.81)**1.8);
  if(s.body==='octopus')return -bottom+Math.min(3,bottom*.42)*wave**3;
  const top=Math.min(bottom,Math.max(.36,s.size*.18));
  const frac=s.habitats.includes('reef')&&!s.habitats.includes('ocean')?.58+.41*wave:
    wave*(.55+.44*a.variation);
  return -Math.min(bottom,top+(bottom-top)*frac);
}

export const wildlifeLimit=mobile=>mobile?18:32;
// Overflow actors use the far mesh and share the existing instance buffer.
export const colonyLimit=mobile=>mobile?44:128;
export function visibleGroups(list,mobile){
  const picked=[],resting=[],groups=new Map(),max=wildlifeLimit(mobile);
  let close=0;
  for(const row of list){
    if(row.a.haulout&&row.a.action==='descanso en colonia'){
      if(resting.length<colonyLimit(mobile))resting.push(row);
      continue;
    }
    if(picked.length>=max)continue;
    const near=row.length<32;
    const flock=row.s.body==='bird'&&row.a.herd&&row.s.group>1;
    if(near&&!row.a.haulout&&close>=(mobile?5:8)&&!flock)continue;
    const id=row.a.kind,n=groups.get(id)||0;
    if(n>=(flock?Math.max(6,row.s.group):row.a.haulout?(mobile?12:24):['orca','walrus','narwhal','hammerhead-shark','yellowfin-tuna'].includes(id)?8:row.s.size>3?2:row.s.water?6:4))continue;
    groups.set(id,n+1);picked.push(row);
    if(near)close++;

  }
  return picked.concat(resting);
}
