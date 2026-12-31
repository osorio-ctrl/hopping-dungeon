import {offset} from '../magic/coordinates.js';
import {section} from './body.js';

const rad=Math.PI/180;
export const turnLimit=24*rad,turnSpeed=11*rad;
export const indirect=['dragons','meteors','legion'];

// The rider coordinate system includes both sky and enclosed water.
export function belowHull(q){
 return !!(q?.inside||q?.inlet&&(q.submerged||q.dive>0));
}
export function canRain(player,safe){
 return player?.deck?!belowHull(player.deck):!safe;
}

// The passenger frame also covers the lake, flanks and nearby escort flight.
// Check the actual hull for a swimmer crossed by the whale before boarding.
export function sheltered(player,approach){
 if(player?.deck)return true;
 if(!approach||!player)return false;
 const {x,y,z}=approach,[width,height,center]=section(x);
 return x>=0&&x<=13600&&(z/(width+3))**2+((y-center)/(height+3))**2<=1;
}

export function chooseAttack(e,p,player,safe,random=Math.random){
 const candidates=indirect.filter(id=>id!=='meteors'||canRain(player,safe));
 if(!safe){
   const [x,y]=offset(p,player),z=player.walkZ+(player.body?.lift||0)-p.z;
   const dist=Math.hypot(x,y,z),yaw=Math.atan2(x,y)-(e.run?.heading??p.heading);
   const pitch=Math.atan2(z,Math.hypot(x,y))-(e.run?.pitch??p.pitch);
   candidates.push('pillars','veil');
   if(dist<7200)candidates.push('vortex');
   if(Math.cos(yaw)>=Math.cos(turnLimit)&&Math.abs(pitch)<27*rad){
     if(dist>=9200)candidates.push('beam');
     if(dist>=9900&&dist<15100&&Math.abs(pitch)<18*rad&&Math.abs(Math.sin(yaw))<.29)candidates.push('ram');
     if(dist<11500)candidates.push('cry');
   }
 }
 // Least recently used among legal moves. Randomize ties, including
 // the opener. Never reset the rotation when the player boards.
 const history=e.history??=[];
 const oldest=Math.min(...candidates.map(id=>history.indexOf(id)));
 const pool=candidates.filter(id=>history.indexOf(id)===oldest);
 const id=pool[Math.floor(random()*pool.length)];
 if(oldest>=0)history.splice(oldest,1);
 history.push(id);
 return id;
}
