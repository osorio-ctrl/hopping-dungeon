import {pos,unit,sub,add,size,dot,cross,local,setAxes} from './matching.js';
import {assistAxis} from './weapons.js';
import {clamp} from '../world.js';
const {sin,cos,sqrt,max,min,abs}=Math;
const up=[0,1,0];
const direction=(yaw,pitch)=>[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)];
const identity=m=>m.set([1,0,0,0,0,1,0,0,0,0,1,0]);

// Solve in character space after the pelvis and the spine have moved.
// Map the actual slanted rest link to the target, retaining its length and
// using an anatomical bend plane. No bone scaling or wrist translation.
function orient(m,rest,to,ref){
 const u=unit(rest),v=unit(cross([0,0,1],u)),w=cross(u,v);
 const x=unit(to),z=unit(cross(x,ref)),y=cross(z,x);
 const axis=k=>add(add(x.map(a=>a*u[k]),y,v[k]),z,w[k]);
 setAxes(m,axis(0),axis(1));
}
function reach(m,i){
 return size(pos(m[i+1]))+size(pos(m[i+2]))+size(pos(m[i+3]))-.003;
}
export function limb(m,world,i,target,pole,grip){
 const shoulder=pos(world(i)),upper=pos(m[i+1]),lower=pos(m[i+2]),palm=pos(m[i+3]);
 const a=size(upper),b=size(lower)+size(palm),v=sub(target,shoulder);
 const d=clamp(size(v),abs(b-a)+.008,a+b-.002),axis=unit(v);
 let bend=add(pole,axis,-dot(axis,pole));
 if(size(bend)<.05)bend=cross(axis,up);
 const l=(d*d+a*a-b*b)/(2*d);
 const elbow=add(add(shoulder,axis,l),unit(bend),sqrt(max(0,a*a-l*l)));
 const fore=unit(sub(add(shoulder,axis,d),elbow));
 const normal=unit(cross(axis,bend));
 function link(id,parent,rest,delta,secondary){
   const frame=world(parent);
   orient(m[id],rest,local(frame,delta),local(frame,secondary));
 }
 link(i,3,upper,sub(elbow,shoulder),normal);
 link(i+1,i,lower,fore,normal);
 link(i+2,i+1,palm,fore,size(cross(fore,grip))>.18?grip:normal);
 identity(m[i+3]);
}
// Give both free hands a balance target on the outside of the torso.
// The same two-link solver as the tool grips keeps wrists attached.
export function balanceArms(m,world,rise,edge,speed=0){
 for(const i of [11,23]){
   const side=i===11?-1:1;
   const p=pos(world(i)),lead=side*rise;
   const drive=clamp(speed/6,0,1);
   const hand=add(p,[side*(.31-.095*rise-.08*drive),.018+.068*rise+.026*lead,.105+.115*lead+side*.13*drive]);
   if(edge){
     const lip=[side*.29/2.15,edge.gap/2.15,edge.d/2.15];
     for(let j=0;j<3;j++)hand[j]+=(lip[j]-hand[j])*edge.weight;
   }
   limb(m,world,i,hand,[side*.28,-1,-.53],up);
 }
}
// Keep the kick from Swim, but tread water while drawing. The usual
// prone swim already extends the neck. Applying a second standing draw
// on top would roll the head through the shoulder.
export function swimBow(m,tool,twist){
 const yaw=(tool.x||0)*.65,pitch=tool.pitch||0,pull=tool.pull||0;
 const hips=.46-.15*pull,shoulders=.48+.14*pull;
 const chest=.12-pitch*.28;
 identity(m[1]);twist(m[1],0,hips);
 identity(m[3]);twist(m[3],0,chest-hips);twist(m[3],1,yaw-shoulders);
 // Undo the shoulder turn before lifting the chin. Use one gaze target
 // for both eyes and head, leaving the last part of the arc to the eyes.
 identity(m[4]);twist(m[4],1,shoulders-yaw);
 twist(m[4],0,-chest);twist(m[4],1,yaw*.86);twist(m[4],0,-pitch*.63);
 return {x:yaw*.14,y:pitch*.37};
}
export function stance(m,tool,action,twist){
 if(!tool||(!tool.block&&tool.id==='none'))return;
 const x=tool.x||0,y=tool.y||0,force=tool.force||0;
 const bow=tool.id==='bow'&&!tool.block,block=tool.block;
 const guard=tool.guardAngle||0;
 // Keep the chest within the shoulder line on wide mouse sweeps.
 // The arm solve below carries the remaining lateral reach.
 const yaw=bow?clamp(-.99-.24*(tool.pull||0)+x*.65,-1.73,.45):block?-.5+guard*.62:tool.id==='flute'?-.14:x*.78+(tool.vx||0)*.12;
 const hip=bow?clamp(-.46+x*.19,-.79,-.08):yaw*.43;
 if(tool.launch)twist(m[3],0,-.22*sin(tool.launch*Math.PI));
 if(action==='Idle'){
   m[1][13]-=bow?.019:block?.069:.035+.046*force+.026*max(0,-y);
   m[1][12]+=block?.041:bow?.02:x*.054;
   twist(m[1],1,hip);
   for(const i of [7,19]){
     const sign=i===7?-1:1;
     twist(m[i],1,-hip*.72);
     twist(m[i],2,sign*(bow?.23:.19));
     twist(m[i],0,-.31-sign*(bow?.07:.22)-force*.15);
     twist(m[i+1],0,.49+force*.36+(block?.21:0));
   }
 }
 const lean=block?.18-(tool.impact||0)*.45:bow?.04:.12+.2*force-.18*y;
 twist(m[3],1,yaw-(action==='Idle'?hip:0));
 twist(m[3],0,lean);
 const cant=bow?(tool.pitch||0)*.78:block?.066-.11*guard:-.12*x;
 twist(m[3],2,cant);
 twist(m[4],2,-cant*.74);
 twist(m[4],0,-lean*.73-(bow?(tool.pitch||0)*.55:.13*y));
 twist(m[4],1,bow?clamp(-yaw*.83,-.36,1.04):-yaw*.83);
}
export function hold(m,world,tool,swimming=false){
 if(!tool||(!tool.block&&tool.id==='none'))return;
 const R=pos(world(11)),L=pos(world(23)),center=add(R,sub(L,R),.5);
 const x=tool.x||0,y=tool.y||0,force=tool.force||0;
 const shield=tool.block;
 if(tool.id==='bow'&&!shield){
   const pull=tool.pull||0,yaw=x*.65;
   const axis=direction(yaw,tool.pitch||0),side=direction(yaw+Math.PI/2,0);
   // The bow shoulder, arrow rest and string share one shooting plane.
   const rise=unit(cross(axis,side));
   // While treading water keep the draw hand outside the elbow's
   // minimum bend radius, so lifting the bow cannot skew the string.
   let grip=add(add(add(L,axis,swimming ? .28 : .296),side,swimming ? -.14 : -.211),rise,swimming ? .11 : .073);
   // Move the pair as one rigid draw if either elbow runs out of room.
   const draw=.235+.183*pull;
   for(let pass=0;pass<5;pass++){
     let solved=true;
     for(const i of [11,23]){
       const v=i===11?sub(add(grip,axis,-draw),R):sub(grip,L);
       const d=size(v),a=size(pos(m[i+1])),b=size(pos(m[i+2]))+size(pos(m[i+3]));
       const safe=clamp(d,abs(b-a)+.009,a+b-.003);
       if(safe!==d){
         grip=add(grip,d>1e-6?unit(v):rise,safe-d);
         solved=false;
       }
     }
     if(solved)break;
   }
   const nock=add(grip,axis,-draw);
   limb(m,world,23,grip,add([0,-.55,0],side,1),up);
   limb(m,world,11,nock,add(add([0,.17,0],side,-1),axis,-.5),up);
   return;
 }
 if(shield){
   const a=tool.guardAngle||0,shock=tool.impact||0;
   limb(m,world,23,add(center,[-.075+.19*a,.029+shock*.08,.286-.29*shock]),[.95,-.84,.64],up);
   limb(m,world,11,add(center,[-.305,-.19,.137]),[-1,-.72,0],up);
   return;
 }
 if(tool.id==='flute'){
   if(tool.perch){
     limb(m,world,23,add(L,[.284,-.048+.19*(tool.launch||0),.223]),[.35,-1,-.48],up);
     limb(m,world,11,add(R,[-.11,-.284,.096]),[-1,-.6,0],up);
   }else{
     // Paint plane and lip height in head-local metres. Follow head movement,
     // including the offset added for the Errant's collar.
     const head=world(4);
     const lip=add(add(pos(head),head.slice(4,7),.056),head.slice(8,11),.203);
     const pipe=unit([-1,-.25,.09]);
     limb(m,world,23,add(lip,pipe,.054),[1,-.72,0],up);
     limb(m,world,11,add(lip,pipe,.30),[-1,-.69,0],up);
   }
   return;
 }
 const pitch=.39+y*1.25+(tool.vy||0)*.12;
 let blade=direction(x*1.33+(tool.vx||0)*.17,clamp(pitch,-1.22,1.43));
 if(tool.shield||tool.offHandBusy){
   // A free sword arm keeps the shield elbow outside the crossguard.
   limb(m,world,23,add(center,[.254,-.191,.183]),[1,-.48,-.23],up);
   const hand=add(center,[-.169+.132*x,-.115+.203*y,.293+.065*force]);
   if(tool.swordTarget)blade=assistAxis(blade,unit(sub(tool.swordTarget,hand)),tool.assist.weight,1.08);
   limb(m,world,11,hand,[-1,-.88,-.23],blade);
   return;
 }
 const gap=.131;
 // Project the entire grip into the intersection of both reach spheres.
 // The grip never telescopes even at the limits of a diagonal cut.
 let mid=add(center,[.18*x,-.115+.207*y,.245+.083*force]);
 if(tool.swordTarget)blade=assistAxis(blade,unit(sub(tool.swordTarget,mid)),tool.assist.weight,1.08);
 for(let n=0;n<6;n++)for(const [i,shoulder,offset] of [[11,R,gap/2],[23,L,-gap/2]]){
   const v=sub(add(mid,blade,offset),shoulder),d=size(v);
   if(d>reach(m,i))mid=add(mid,v,reach(m,i)/d-1);
 }
 limb(m,world,11,add(mid,blade,gap/2),[-1,-.9,-.15],blade);
 limb(m,world,23,add(mid,blade,-gap/2),[1,-.9,-.15],blade);
}
