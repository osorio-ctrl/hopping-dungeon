import {landing} from './station.js';
import {buoyancy} from '../anywater/depth.js';
import {footing,chest} from '../mage/wading.js';
import {dot,sub} from './geometry.js';

const {min,max,abs,sin,cos,sign}=Math;

// Swim below a contiguous sheet or under the stone roof. Never pick a
// higher surface just because it happens to share the diver's X/Z.
export function pad(chart,q,x,z){
 const h=(chart.groundAt??chart.sample)(x,z);
 if(q.inside){
   const room=chart.interior(x,z);
   if(!Number.isFinite(room.height)||room.height>q.y||room.ceiling<q.y+2.35)return {height:Infinity};
   return {...room,height:q.y,water:true,level:q.lake,column:q.lake-room.height};
 }
 if(chart.landing&&abs(x-landing.x)<6.44&&abs(z-landing.z)<5.02&&
    (abs(x-landing.x)>1.98||z>landing.z-3.56))return {height:Infinity,blocked:true};
 const street=chart.town?.sample(x,z,q.y,h);
 if(street?.blocked||street?.town)return street;
 if(h.level===undefined||h.height>=h.level)return street??h;
 const f=footing(h.level,h.level-h.height,q.submerged);
 if(f.water)f.height=max(h.height,f.height-(q.dive||0));
 return {...h,...f};
}
export function trim(chart,q,body,input,dt){
 const h=(chart.groundAt??chart.sample)(q.x,q.z);
 q.inlet=!!h.opening;
 const level=q.inside?q.lake:q.onTown?undefined:h.level;
 const floor=q.inside?chart.interior(q.x,q.z):h;
 const depth=level-floor.height;
 if(!Number.isFinite(depth)||depth<chest-.32||body.ledge||body.lift){
   q.lake=undefined;q.dive=q.sink=0;q.inside=false;
   return;
 }
 q.lake=level;
 const axis=(Number(!!input.dive)-Number(!!input.rise))*(input.mobility??1);
 if(axis)body.holdDepth=true;
 const b={swimming:true,speed:body.speed,depth:q.dive||0,sink:q.sink||0,holdDepth:body.holdDepth};
 // A kilometre of water separates the lake and the organs. Fast swim
 // eases in below the opening; normal strokes remain precise for combat.
 const boost=q.inside&&input.run?1+3*min(1,max(0,(b.depth-32)/64)):1;
 buoyancy(b,axis*boost,depth-chest+1.5,dt,input.run);
 const lower=max(0,level-chest+2.36-floor.ceiling);
 q.dive=max(lower,b.depth);q.sink=b.depth<lower?0:b.sink;
 if(!q.dive)body.holdDepth=false;
 q.y=max(floor.height,level-chest-q.dive);
 if(h.opening)q.inside=q.dive>32;
}

// Recover chart coordinates from the moving spine, not from camera yaw.
export function localPoint(spine,point,frame){
 let best=Infinity,x=0;
 for(let i=0;i<spine.length;i+=16){
   const d=(spine[i+12]-point[0])**2+(spine[i+13]-point[1])**2+(spine[i+14]-point[2])**2;
   if(d<best){best=d;x=i/16*200}
 }
 for(let i=0;i<6;i++){
   const f=frame(spine,x,0,0),v=sub(point,f.pos);
   const dx=dot(v,f.X);
   if(abs(dx)<.02)return {x,y:dot(v,f.Y),z:dot(v,f.Z)};
   x+=dx;
   if(x<0||x>13590)return;
 }
}
function touch(chart,p){
 const {x,y,z}=p,ground=(chart.groundAt??chart.sample)(x,z),h=chart.town?.sample(x,z,y,ground)??ground;
 if(!h.opening&&!(h.level>h.height)&&abs(y-h.height)<1.35)return {x,y:h.height,z};
 const s=sign(z),r=chart.side(x,y,s);
 if(r&&abs(abs(z)-r)<1.6)return {x,y,z:s*(r+.45),flank:s};
}

// The whale can move past a stationary player between two frames. Sweep
// short physical steps only, never a spectator jump or a map teleport.
export function contact(chart,p,prior){
 if(!p||abs(p.z)>2500||abs(p.y)>2400)return;
 if(prior){
   const dx=p.x-prior.x,dy=p.y-prior.y,dz=p.z-prior.z;
   const steps=Math.ceil(Math.hypot(dx,dy,dz)/1.5);
   if(steps<=96)for(let k=1;k<steps;k++){
     const t=k/steps;
     const hit=touch(chart,{x:prior.x+dx*t,y:prior.y+dy*t,z:prior.z+dz*t});
     if(hit)return hit;
   }
 }
 return touch(chart,p);
}

// Step up a course, then along its ledge or the underside of the next
// course. A single input tick can never skip across an overhang.
export function climb(chart,q,body,input,dt){
 const dir=input.direction,strength=min(1,input.strength||0);
 if(!q.flank&&!q.wall){
   if(!strength||body.ragdoll||body.ledge||input.canGrip===false||q.inside||q.dive>.4||body.releaseTime)return;
   const x=q.x+sin(dir)*.54,z=q.z-cos(dir)*.54;
   const next=pad(chart,q,x,z);
   if(!Number.isFinite(next.height)||next.height<=q.y+body.lift+(body.swimming?.3:4.4))return;
   q.wall={x,z,top:next.height,dir,base:q.y,deck:true};
   q.y+=body.lift;
 }

 const facing=q.flank?(q.flank>0?0:Math.PI):q.wall.dir;
 // A held vertical control stays relative to the grip as the camera orbits.
 const axis=input.climbAxis??(strength?strength*cos(dir-facing):0);
 const push=input.rise||input.jump?1:input.dive?-1:axis;
 if(!q.flank&&(push<-.25||body.ragdoll||input.canGrip===false||input.dodge)){
   if(q.wall.side){
     q.flank=q.wall.side;q.wall=null;
     return false;
   }
   body.lift=max(0,q.y-q.wall.base);q.y=q.wall.base;
   q.wall=null;body.ledge=null;body.releaseTime=.35;return;
 }
 // The lip of the island projects hundreds of metres beyond the skin.
 // Traverse those overhangs at giant scale, keeping short walls precise.
 const speed=(q.flank||q.wall.side?(input.run?32:17):(input.run?12:5))*(input.mobility??1);
 const step=dt*speed*(input.canGrip===false?0:push);
 const grip=body.ledge??={offset:0,reach:.43,age:0,progress:0,gap:2.25};
 grip.climbing=true;grip.flank=!!q.flank;grip.age+=dt;grip.dir=body.direction=q.travel=facing;
 grip.cycle=(grip.cycle||0)+sign(step)*min(abs(step)*3,dt*13);
 body.lift=body.vy=body.speed=body.roll=0;body.action='Fall';body.swimming=false;
 q.lake=undefined;q.dive=0;q.inlet=false;
 if(q.flank){
   const s=q.flank;
   if(!step)return false;
   // Finish the current ledge even when the next frame is much shorter.
   // Re-sampling from the old height mid-crossing used to pull the climber
   // back to the previous row whenever the frame rate changed.
   const direction=sign(step);
   if(q.crossing&&q.crossing.direction!==direction)q.crossing=null;
   const target=q.crossing?.radius??chart.side(q.x,q.y+step,s);
   if(!target){
     if(step>0){
       const z=q.z-s*.95,edge=chart.groundAt(q.x,z);
       if(Number.isFinite(edge.height)&&abs(edge.height-q.y)<=step+1.6){
         q.wall={x:q.x,z,top:edge.height,dir:facing,base:q.y,side:s};
         q.flank=0;return true;
       }
     }
     return false;
   }
   const dx=target+.45-abs(q.z);
   if(abs(dx)>abs(step)+.001){
     q.crossing??={radius:target,direction,y:q.y+step};
     q.z+=s*sign(dx)*abs(step);
     return true;
   }
   q.z=s*(target+.45);
   q.y=q.crossing?.y??q.y+step;
   q.crossing=null;
   const edge=(chart.groundAt??chart.sample)(q.x,s*(target-.1));
   if(step>0&&edge.height-q.y<1.6&&edge.height>=q.y&&(edge.terrain||!chart.side(q.x,edge.height+.1,s))){
     q.wall={x:q.x,z:s*(target-.5),top:edge.height,dir:facing,base:q.y,side:s};
     q.flank=0;
   }
 }else{
   const w=q.wall;
   q.y=min(w.top,q.y+max(0,step));
   grip.gap=min(2.25,w.top-q.y);
   grip.progress=1-grip.gap/2.25;
   if(q.y===w.top){
     q.x=w.x;q.z=w.z;q.wall=null;
     body.ledge=null;body.action='Idle';
   }
 }
 return !!step;
}
