import {escort} from './escort.js';
import {add,sub,mul,unit} from './geometry.js';

const {hypot,min,max,sin,cos,atan2}=Math;
const length=v=>hypot(...v);
const position=player=>[player.deck.x,-player.deck.z,player.deck.y+(player.body?.lift||0)+1.2];
const aim=(from,to)=>atan2(to[0]-from[0],to[1]-from[1]);
const arc=(at,theta,r,z)=>add(at,[r*sin(theta),r*cos(theta),z]);

// Simulate in metres relative to the moving deck. Only the renderer needs
// geographic positions. A rider can travel kilometres during the wind-up
// without moving relative to a marked impact.
export function boardSummon(a,player,env){
 const {id,random,arena,cast}=a,anchor=position(player);
 const q=player.deck,flight=q.escort;
 // Project only the current cruise at cast time. Turning, braking or
 // climbing after the rings appear must still evade the whole salvo.
 const speed=flight?max(-14,min(35,flight.speed||0)):0;
 const ahead=t=>flight?arc(anchor,flight.heading,speed*t,0):anchor;
 const pack=id==='legion'?escort(false):null;
 const count=pack?3:id==='dragons'?2:5;
 for(let i=0;i<count;i++){
   const theta=a.seed+i*2.4;
   const b={aboard:true,flight:!!flight,cast,age:-i*(pack?1.65:1.4),seed:theta,at:a.mouth};
   if(id==='meteors'){
     const mark=arc(ahead(3.4-b.age),theta,i?(flight?22:7)+random()*10:0,0);
     const room=q.inside&&env.deckChart?.interior(mark[0],-mark[1]);
     if(room&&(!Number.isFinite(room.height)||room.ceiling<mark[2]+3||room.height>mark[2]))continue;
     const height=room?min(23,room.ceiling-mark[2]-1):flight?98:38;
     // Form beneath the ceiling when submerged. Never hit the planet below.
     Object.assign(b,{kind:'rock',goal:mark,radius:flight?3.2:1.12,fall:3.4,life:3.4,
       origin:arc(mark,theta,min(6,height*.22),height)});
   }else{
     const pos=arc(ahead(flight?2.4-b.age:0),theta,flight?(pack?42:72):(pack?15:27),pack?1.2:3);
     Object.assign(b,{kind:pack?'spirit':'wyrm',pos,life:pack?11:10});
     if(pack){
       const template=pack[Math.floor(random()*pack.length)];
       b.spirit={...template,...b.at,id:'ward-'+arena.time+'-'+i,mode:'chase',summoned:true,
         size:flight?5.2:2.6,heading:aim(pos,anchor),action:'caza',target:player};
     }else{
       b.scale=flight?.018:.008;
       b.chain=Array.from({length:39},(_,j)=>arc(pos,theta,.88*j,.4*sin(j*.3)));
     }
   }
   arena.entities.push(b);
 }
}

function burst(b,at,wet){
 b.kind='blast';b.pos=at;b.wet=wet;b.power=.65;b.life=.72;b.age=0;
 return true;
}

// Lock the line well before contact. A sidestep, vertical dodge, roll
// or shield remains effective on the last leg of the approach.
export function boardStep(b,player,h,env,warn,hit){
 const project=env.onDeck,goal=position(player);
 if(!project||b.age>=b.life&&b.kind!=='rock')return false;
 if(b.kind==='blast'){b.at=project(b.pos);return true}
 if(b.kind==='rock'){
   const t=min(1,b.age/b.fall),at=project(b.goal);
   b.at=project(add(b.origin,sub(b.goal,b.origin),t*t));b.mark=at;
   b.up=env.deckUp;
   b.v=mul(env.deckUp||[0,0,1],-1);
   if(length(sub(b.goal,goal))<(b.flight?68:6))warn(player,b.fall-b.age,b.fall,at,'Lluvia del firmamento',aim(goal,b.origin));
   if(t<1)return true;
   if(length(sub(b.goal,goal))<b.radius*2.2)hit(at,.16,aim(goal,b.origin));
   return burst(b,b.goal,!!player.body?.swimming);
 }
 const ghost=b.spirit;
 if(ghost&&!ghost.hp)return false;
 const d=sub(goal,b.pos),r=length(d);
 const speed=b.flight?(ghost?9:16):(ghost?3.2:6),reach=b.flight?(ghost?2.5:3.5):(ghost?1.25:1.65);
 if(!b.line&&r<speed*1.45+reach){
   b.line=unit(d);b.left=(r-reach)/speed;
 }
 const dir=b.line||unit(add(d,[sin(b.age*2+b.seed),cos(b.age*2+b.seed),sin(b.age*3)],r*.16));
 b.pos=add(b.pos,dir,h*speed);
 b.at=project(b.pos);
 if(ghost){
   Object.assign(ghost,b.at,{ward:b.pos,age:b.age,heading:atan2(dir[0],dir[1]),pitch:atan2(dir[2],hypot(dir[0],dir[1]))});
   ghost.phase+=h*3;
 }else{
   const chain=b.chain;chain[0]=b.pos;
   for(let i=1;i<chain.length;i++)chain[i]=add(chain[i-1],unit(sub(chain[i],chain[i-1])),.88);
   b.nodes=chain.map(project);
 }
 if(b.line){
   b.left-=h;
   const bearing=aim(goal,b.pos);
   if(length(sub(b.pos,goal))<=reach+max(0,b.left)*speed+1)
     warn(player,b.left,1.5,b.at,ghost?'Legión de los ahogados':'Dragón de agua',bearing);
   if(length(sub(b.pos,goal))<=reach){
     hit(b.at,ghost?.11:.17,bearing);
     if(ghost)return false;
     return burst(b,b.pos,true);
   }
   if(b.left< -1.8)return false;
 }
 return true;
}
