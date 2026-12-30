// Distances, speeds and times below are gameplay values for the compressed ocean.
import {clamp} from '../world.js';
export const social={
 orca:[4,7],walrus:[4,9],narwhal:[3,6],'bottlenose-dolphin':[4,8],
 'great-white-shark':[1,1],'hammerhead-shark':[4,8],'blue-whale':[1,2],
 'whale-shark':[1,1],manatee:[1,2],'sperm-whale':[1,3],
 'yellowfin-tuna':[6,11],'longfin-squid':[5,9],clownfish:[2,4],
 'common-octopus':[1,1],cuttlefish:[1,1],'leafy-seadragon':[1,1],seahorse:[1,2]
};
export function groupSize(s,r,fallback){
 if(s.id.endsWith('-king'))return 2+Math.floor(r()*3);
 if(s.body==='bird')return s.group;
 if(s.procedural)return s.body==='penguin'?3+Math.floor(r()*4):1;
 const pair=social[s.id];
 return pair?pair[0]+Math.floor(r()*(pair[1]-pair[0]+1)):fallback;
}
export const baseSpeed={'sea-star':.006,'sea-nettle':.075,'common-octopus':.14,
 'leafy-seadragon':.056,seahorse:.042,clownfish:.17,cuttlefish:.22,'longfin-squid':.66,
 'yellowfin-tuna':3.2,manatee:.68,walrus:1.3,'giant-manta-ray':1.55};
export const colonyFood=new Set(['walrus','sea-star','common-octopus','cuttlefish','longfin-squid']);
export function dietMatch(s,t){
 const fish=t.body==='fish',squid=t.id.includes('squid');
 if(s.habit==='fish-eagle'||s.habit==='fish-owl')return fish&&t.size<s.size*.42;
 if(s.habit==='snake-eagle')return t.body==='snake'&&t.size<s.size;
 if(s.habit==='eagle'||s.habit==='owl')return t.body==='bird'&&t.size<s.size*(s.owl?.36:.51);
 if(s.habit)return fish&&(s.habit==='scoop'&&t.size<.45||s.habit==='plunge'&&t.size<.17);
 if(s.id==='wilson')return fish&&t.size<.06;
 if(s.chick||s.body==='slug'||s.body==='crab'||s.body==='turtle')return false;
 if(s.body==='penguin'||s.body==='bird')return (fish||squid)&&t.size<.65;
 if(s.body==='snake'||s.body==='angler')return fish&&t.size<s.size*.62;
 if(['orca','great-white-shark'].includes(s.id)&&t.body==='penguin'&&!t.chick)return true;
 if(s.id==='common-octopus'&&t.body==='crab')return t.size<s.size*.65;
 switch(s.id){
   case 'walrus':case 'sea-star':case 'clownfish':return false;
   case 'narwhal':return fish&&t.size<1.3||squid;
   case 'sperm-whale':return squid||t.body==='octopus'||fish&&t.size>.24&&t.size<2.8;
   case 'orca':return fish&&t.size<4||squid||['walrus','bottlenose-dolphin','narwhal'].includes(t.id);
   case 'bottlenose-dolphin':return fish&&t.size<.95||squid&&t.size<1;
   case 'great-white-shark':return (fish||t.body==='fin'||t.body==='octopus'||t.body==='whale')&&t.size>.18&&t.size<3.6;
   case 'hammerhead-shark':return (fish||t.body==='fin'||t.body==='octopus')&&t.size<1.4;
   case 'common-octopus':case 'cuttlefish':return fish&&t.size<s.size*.75;
   case 'longfin-squid':case 'yellowfin-tuna':return (fish||squid)&&t.size<s.size*.62;
 }
}
// Stable slots and one target per local pod, independent of render order.
export function podPlans(rows,bins,canHunt){
 const groups=new Map(),plans=new Map();
 for(const row of rows){
   const a=row.a;
   if(a.dead||a.ragdoll||!a.herd||!['orca','bottlenose-dolphin'].includes(a.kind))continue;
   const key=a.kind+'#'+a.herd;
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(row);
 }
 for(const group of groups.values()){
   if(group.length<2||!group.some(r=>r.a.energy<.59))continue;
   group.sort((a,b)=>a.a.id.localeCompare(b.a.id));
   const lead=group[0];let prey,score=42;
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
     const near=bins.get(lead.k+i+j*65536);
     if(!near)continue;
     for(const row of near){
       const b=row.a;
       if(b.dead||b.ragdoll||!canHunt(lead.a,b))continue;
       const d=Math.hypot(row.x-lead.x,row.y-lead.y,b.alt-lead.a.alt);
       const cost=d-(b.id===lead.a.huntId?5:0);
       if(d<42&&cost<score){score=cost;prey=b;}
     }
   }
   if(!prey)continue;
   for(const [i,r] of group.entries())if(Math.hypot(r.x-lead.x,r.y-lead.y)<54)
     plans.set(r.a.id,{prey,side:i===0?0:i%2?1:-1,rank:Math.ceil(i/2)});
 }
 return plans;
}
export function marineDepth(a,s,depth,wave,bottom){
 const safe=d=>-Math.min(bottom,d);
 switch(s.id){
   case 'sea-star':return -depth;
   case 'common-octopus':return safe(bottom-.08);
   case 'cuttlefish':return safe(bottom-.18-.6*wave);
   case 'longfin-squid':return safe(.8+bottom*(.19+.53*wave));
   case 'sea-nettle':return safe(.66+Math.min(bottom,6)*(.18+.37*wave)+.08*Math.sin((a.drift??a.phase??0)*4.1));
   case 'seahorse':return safe(Math.max(.15,bottom-.2-.18*wave));
   case 'leafy-seadragon':return safe(Math.max(.2,bottom-.47-.32*wave));
   case 'clownfish':return safe(Math.max(.15,bottom-.14-.25*wave));
   case 'yellowfin-tuna':return safe(.65+bottom*(.04+.21*wave));
   case 'great-white-shark':return safe(1+bottom*(.09+.47*wave));
   case 'hammerhead-shark':return safe(.8+bottom*(a.nightHunt?.48+.46*wave:.13+.19*wave));
   case 'sperm-whale':case 'narwhal':return safe(s.size*.07+bottom*.94*clamp((wave-.15)/.45,0,1));
   case 'manatee':case 'walrus':return safe(.25+bottom*clamp((wave-.17)/.38,0,1));
   case 'whale-shark':case 'giant-manta-ray':return safe(.45+bottom*.32*wave**3);
 }
}
// Horizontal drift in a spatially continuous current, shared by neighbours.
export function drift(a,dt,utc){
 a.drift=(a.drift??a.phase)+dt;
 const t=utc*.001,lat=a.lat*1800,lon=a.lon*1800;
 a.flowX=.68*Math.sin(lon+t*.27)+.24*Math.cos(lat+t*.39);
 a.flowY=.6*Math.cos(lat+t*.22)+.25*Math.sin(lon-t*.32);
}
