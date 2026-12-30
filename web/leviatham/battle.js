import {offset,point} from '../magic/coordinates.js';
import {courseVector} from './footing.js';

export const arsenal=[['cry','Grito de ruptura',1.62,2.2]];
const {sin,cos,atan2,min,max}=Math;
const sat=x=>max(0,min(1,x)),smooth=x=>sat(x)**2*(3-2*sat(x));
const angle=x=>atan2(sin(x),cos(x));
export const local=(p,q)=>[...offset(p,q),q.z-p.z];
export const geo=(p,[x,y,z])=>({...point(p,x,y),z:p.z+z});

export function start(id,p,target,preview=false){
 const [key,name,wind,duration]=arsenal[0];
 if(id!==key)return null;
 return {id,name,wind,duration,baseHeading:p.heading,target,preview,time:0,age:-wind,shock:0};
}

// Layer the cry over the travelling pose. Commit the aim 380 ms before release.
export function steer(a,p,player,dt){
 a.time+=dt;a.age=a.time-a.wind;
 const {time:t,age:u,duration:d}=a;
 const prep=sat(t/a.wind),fade=1-smooth((u-d)/2.1);
 if(a.preview)a.aim=a.baseHeading;
 else if(a.aim==null||u<-.38){
   const [dx,dy]=offset(p,player||a.target);
   a.aim=atan2(dx,dy);
 }
 const turn=smooth(prep*1.35)*fade;
 p.heading+=angle(a.aim-p.heading)*turn;
 a.charge=smooth(prep)*fade;
 p.pitch=p.pitch*(1-turn)+.34*a.charge*fade;
 p.stage=a.name;
 a.strength=smooth((u+.36)/.55)*(1-smooth((u-d+.67)/.67));
 a.jaw=smooth((prep-.33)*1.7)*(1-smooth((u-d+.7)/.72));
 a.stun=u>=0&&u<d;
 a.shock=max(0,a.shock-dt/(a.shock>.05?.45:1));
 return u<d+2.1;
}

export function resolve(a,p,s,player){
 const head=courseVector(p,[s[12],s[13],s[14]]);
 const jaw=courseVector(p,[s[4],s[5],s[6]]);
 a.mouth=geo(p,head.map((v,i)=>v-jaw[i]*218));
 const left=-a.age;
 if(!a.preview&&player&&!player.dead&&!player.deck&&left>0&&(!player.danger||left<player.danger.left)){
   const [dx,dy]=offset(player,p);
   player.danger={left,wind:a.wind,bearing:atan2(dx+head[0],dy+head[1]),move:a.name};
 }
 if(a.age>=0&&!a.flashAt){
   a.shock=.082;a.flashAt=a.mouth;
 }
}
