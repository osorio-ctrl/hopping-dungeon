import {create,territory} from './range.js';
import {clamp} from '../world.js';
import {chest} from '../mage/wading.js';

export function visit(q,chart,body){
 const zone=q.visit;
 if(zone==='inside'){
   const h=chart.groundAt(7310,-339),room=chart.interior(7310,-339);
   const y=Math.min(room.ceiling-18,Math.max(room.height+25,(h.level??948)-62));
   Object.assign(q,{x:7310,z:-339,y,lake:h.level??948,inside:true,dive:(h.level??948)-chest-y,sink:0});
   // Place the diver beside a real colony with enough clearance for a camera.
   const roots=chart.reef?.find(p=>p.internal&&p.rock)?.roots;
   let best=Infinity;
   for(let i=0;roots&&i<roots.length;i+=6){
     const x=roots[i],y=roots[i+1]+7,z=roots[i+2]+14;
     const d=Math.hypot(x-7310,y-360,z);
     if(y>800||d>=best)continue;
     const room=chart.interior(x,z);
     if(!Number.isFinite(room.height)||y<room.height+3||y>room.ceiling-6)continue;
     best=d;Object.assign(q,{x,y,z,dive:q.lake-chest-y});
   }
   body.holdDepth=true;return true;
 }
 if(zone==='shore'){
   for(let i=340;i<=1100;i+=2){
     const h=chart.groundAt(7310,-i);
     if(h.terrain&&h.height>=948&&(!h.level||h.height>=h.level)&&!chart.town?.occupied(7310,-i,2)){
       Object.assign(q,{x:7310,z:-i,y:h.height,travel:Math.PI});return true;
     }
   }
   q.x=7310;q.z=-975;
 }
 if(zone==='escort'){
   const a=create(territory({key:'expedition'}),{lon:0,lat:0},false,0,.5,2400);
   Object.assign(a,{heading:0,course:0,z:0,air:1,mode:'fly'});
   Object.assign(q,{x:7310,y:530,z:chart.side(7310,530,1)+320,travel:0,escort:a});
   return true;
 }
 return false;
}
// The DEV flight uses the moving chart so that a migrating whale cannot
// leave the encounter between two frames. Local +north is chart -Z.
export function flyBeside(q,chart,input,dt){
 const a=q.escort,k=1-Math.exp(-dt*6);
 a.turn+=(clamp(input.x,-1,1)-a.turn)*k;a.heading+=a.turn*dt*(input.aim?1.1:input.boost?1.42:2.23);
 // In the moving whale frame the joystick controls pitch as in open air.
 const pitch=clamp((input.y||0)+Number(!!input.rise)-Number(!!input.dive),-1,1)*.89;
 a.pitch=(a.pitch||0)+(pitch-(a.pitch||0))*k;
 const cruise=input.boost?155:input.aim?35:74;
 a.speed+=(cruise*Math.cos(a.pitch)-a.speed)*k;
 a.vz=Math.sin(a.pitch)*cruise;
 // Sweep along the moving hull. Reject blocked components instead of
 // teleporting the mount out to the next ledge.
 const n=Math.max(1,Math.ceil(Math.hypot(a.vz,a.speed)*dt/1.5)),h=dt/n;
 const limit=(x,y)=>(chart.side(x,y,1)||0)+67;
 for(let i=0;i<n;i++){
   const x=clamp(q.x+Math.sin(a.heading)*a.speed*h,700,13400);
   const y=clamp(q.y+a.vz*h,-590,750);
   if(q.z>=limit(x,q.y))q.x=x;
   if(q.z>=limit(q.x,y))q.y=y;
   q.z=clamp(q.z-Math.cos(a.heading)*a.speed*h,limit(q.x,q.y),3100);
 }
 q.travel=a.heading;a.phase+=dt*a.speed/32;
}
export function expedition(C,q,player,dt){
 const a=q.escort;
 a.clock+=dt;a.time+=dt;
 const base=q.frame;
 Object.assign(a,{lon:player.lon,lat:player.lat,z:player.walkZ});
 const s={lon:a.lon,lat:a.lat,r:200,grid:new Float32Array(81).fill(a.z-500)};
 return {a,s,d:40,fade:1,base};
}
