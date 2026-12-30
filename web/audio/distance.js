import {passage} from '../magic/walls.js';
import {offset,point} from '../magic/coordinates.js';
import {clamp} from './bank.js';

// Pressure falls approximately as 1/r outside the near field. Fade the
// last quarter smoothly to zero to avoid a pop at the voice budget limit.
export function distanceGain(d,range,reference){
 if(!(d>=0&&d<range&&reference>0))return 0;
 const t=clamp(4*(1-d/range));
 return t*t*(3-2*t)/Math.hypot(1,d/reference);
}
export function doppler(approach,speed=343){
 return speed/(speed-clamp(approach,-.19*speed,.19*speed));
}

// Coordinates are east, north, up in metres. On board, both listener and
// source use the same moving frame, so ship motion cancels out.
export function pathFor(world,source,range=65,reference=9){
 const {state,observer=state,eye,deckEye,boss,sub}=world;
 const ear=eye||observer,deck=state.deck;
 let x,y,z,bearing=eye?.heading??observer.follow?.heading??observer.heading??0;
 const local=source?.local;
 if(source?.street&&!deck)return {gain:0};
 if(source?.actor){
   const a=source.actor;
   source={...source,lon:a.lon,lat:a.lat,z:source.ghost?a.z:(a.g?.h??0)+(a.alt||0)};
 }
 let from,to;
 if(deck&&(source?.street||local)){
   const [u,v,w]=local||[0,0,0];
   to=source.street||{x:deck.x+u,y:deck.y+w,z:deck.z-v};
   from=deckEye||deck;
   x=to.x-from.x;y=from.z-to.z;z=to.y-from.y;
   bearing=from.heading??state.follow?.heading??state.heading??0;
 }else{
   const origin=local?state:source;
   if(!origin)return {gain:0};
   [x,y]=offset(ear,origin);
   const floor=state.walkZ??0;
   z=(local?floor:source.z??floor)-(ear.z??ear.altitude??ear.walkZ??0);
   if(local){x+=local[0];y+=local[1];z+=local[2]}
 }
 const d=Math.hypot(x,y,z);
 let gain=distanceGain(d,range,reference);
 if(!gain)return {gain:0,d};
 let blocked=false,echo=0;
 if(from){
   const homes=boss?.streets?.homes;
   const room=p=>homes?.room(p.x,p.z,p.y);
   const a=room(from),b=room(to);
   blocked=a?.p?.entry!==b?.p?.entry||a?.j!==b?.j;
   if(a)echo=.041;
   const city=boss?.streets?.damage;
   if(city?.contact&&d>3&&!blocked)for(const t of [.25,.5,.75]){
     if(city.contact(from.x+x*t,from.y+z*t,from.z-y*t,.08,false)){blocked=true;break}
   }
 }else if(world.ground&&!sub&&d<180&&eye){
   const cuts=world.field?.cuts;
   if(cuts?.length&&Number.isFinite(passage(cuts,eye,world.ground(eye.lon,eye.lat),eye.z)?.ceiling))echo=.078;
   if(d>6)for(const t of [.25,.5,.75]){
     const p=point(ear,x*t,y*t);
     const terrain=world.ground(p.lon,p.lat),height=eye.z+z*t;
     if(terrain>height+.45&&!(cuts?.length&&passage(cuts,p,terrain,height))){blocked=true;break}
   }
 }
 if(blocked)gain*=.38;
 const speed=sub?1480:343;
 return {d,gain,source,range,reference,initial:gain,pan:clamp((x*Math.cos(bearing)-y*Math.sin(bearing))/Math.max(2,d),-.93,.93),
   delay:Math.min(.65,d/speed),cutoff:blocked?1050:Math.max(2400,18000/(1+d/120)),echo,
   direction:[x,y,z],speed};
}

// Ambient loops never enter this path. Share a single propagation result
// across all layers of a localized event and leave sample pitch untouched.
export function project(bank,path){
 if(!path)return bank;
 const {pan,gain,delay}=path;
 return {
   clip(key,power=1,rate=1,p=0,t=0,offset,length,attack,limit){
     if(gain)return bank.clip(key,power*gain,rate,p+pan,t+delay,offset,length,attack,limit,path);
   },
   tone(f,to,d,power,p=0,t=0,type,attack,q){
     if(gain)bank.tone(f,to,d,power*gain,p+pan,t+delay,type,attack,q,path);
   }
 };
}
