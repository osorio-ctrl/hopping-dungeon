import {point,offset} from '../magic/coordinates.js';
import {clamp} from './bank.js';

// Track the sole targets of the IK solver and the rendered hands. A limb
// must clear the contact band before it can strike again.
export function limbContacts(emit){
 let prev;
 return function frame(w,dt){
   const {state,pose,boss,ground,wave,waterState}=w;
   const b=state.body;
   if(w.paused||boss?.frozen||state.dead||state.map||!pose?.joints||!b||w.observer!==state){
     prev=null;return;
   }
   if(!(dt>0&&dt<.24)||prev&&(prev.deck!==!!state.deck||Math.hypot(...offset(prev,state))>5))prev=null;
   const speed=b.speed||0,swim=!!b.swimming,air=b.lift>.003;
   const next={lon:state.lon,lat:state.lat,swim,air,deck:!!state.deck,landing:b.landing,roll:b.roll,vy:b.vy};
   next.ledge=b.ledge;
   if(prev&&b.ledge&&!prev.ledge){
     const [x,y]=offset(state,b.ledge);
     emit('grip',[x,y,b.ledge.top-state.walkZ],clamp(.16+.043*Math.abs(prev.vy||0)));
   }
   if(prev?.ledge&&!b.ledge&&!air&&!swim)emit('step',[0,0,0],.32);
   const landed=prev&&b.landing&&b.landing!==prev.landing;
   const impact=landed?b.landing.speed:Math.max(0,-prev?.vy||0);
   const groundHit=prev&&(landed||!air&&prev.air)&&impact>.7;
   if(prev&&(!air||landed)){
     if(swim!==prev.swim||groundHit&&swim){
       emit('splash',[0,0,0],clamp(.24+.085*impact+.063*speed,.21,1.52));
     }else if(!swim){
       if(groundHit)emit('land',[0,0,0],clamp(.21+impact*.115,.26,1.65));
       else if(b.roll&&!prev.roll)emit('roll',[0,0,0],clamp(speed/10));
       else if(prev.roll>.29&&b.roll<=.29)emit('roll',[0,0,0],clamp(speed/16));
     }
   }
   for(const leg of [7,19]){
     const foot=pose.joints[leg+2],old=prev?.[leg];
     if(!foot||air||swim||b.roll||state.wound?.lost?.[leg===7?'legR':'legL'])continue;
     const contact=pose.contacts?.find(q=>q.i===leg);
     const down=contact&&contact.y<=.159&&contact.weight>.5;
     const armed=!contact||contact.y>.177||!down&&old?.armed;
     // Keep the recent approach speed. A foot can stop partway through
     // the last frame, particularly on a staircase or during a sprint.
     const closing=old?Math.max(0,(old.z-foot[2])/dt,old.speed*Math.exp(-dt*17)):0;
     next[leg]={armed,z:foot[2],speed:closing};
     if(old?.armed&&down&&speed>.08&&!groundHit){
       const power=clamp(.085+.083*speed+.125*closing,.1,1.22);
       emit('step',[foot[0],foot[1],foot[2]-.34],power,leg);
     }
   }
   if(swim&&Number.isFinite(pose.height)){
     for(const hand of [14,26]){
       const p=pose.joints[hand],old=prev?.[hand];
       if(!p||state.wound?.lost?.[hand===14?'armR':'armL'])continue;
       if((b.depth||0)>1.45){
         // A submerged pull pushes water without a surface splash. Use the
         // extension from shoulder to hand, independent of body rotation.
         const shoulder=pose.joints[hand-3];
         if(!shoulder)continue;
         const reach=Math.hypot(p[0]-shoulder[0],p[1]-shoulder[1],p[2]-shoulder[2]);
         const rate=old?.reach!=null?(reach-old.reach)/dt:0;
         const armed=rate>.14||old?.pull;
         if(armed&&rate<-.38&&(speed>.22||Math.abs(b.sink)>.22)){
           emit('pull',[p[0],p[1],pose.height+p[2]-state.walkZ],clamp(-rate*.34+speed*.08),hand);
         }
         next[hand]={reach,pull:armed&&rate>=-.38};
         continue;
       }
       const q=point(state,p[0],p[1]);
       const level=waterState?.at(q)?.level??
         ((state.lake?ground(q.lon,q.lat):boss?.crest??0)+(wave?.(q)||0));
       const h=pose.height+p[2]-level;
       if(!Number.isFinite(h))continue;
       let side=old?.side||0;
       if(old&&side&&side*h<=0){
         const vertical=Math.abs(old.h-h)/dt;
         if(vertical>.085){
           const force=clamp(.12+.135*vertical+.04*speed,.12,1.17);
           emit(side>0?'entry':'exit',[p[0],p[1],level-state.walkZ],force,hand);
         }
         side=0;
       }
       if(Math.abs(h)>.034)side=Math.sign(h);
       next[hand]={h,side};
     }
   }
   prev=next;
 };
}
