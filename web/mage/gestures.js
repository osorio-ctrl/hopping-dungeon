import {clamp} from '../world.js';
import {add,sub,unit,size,mix,dot,cross,column,pos,local,setAxes,blend,describe,matcher} from './matching.js';

const {sin,cos,PI,exp}=Math;
const sat=x=>clamp(x,0,1);
function ease(x){x=sat(x);return x*x*(3-2*x)}
const styles={
 fire:'palm',water:'stream',wind:'sweep',stone:'strike',void:'summon',lava:'strike',
 ice:'seal',mud:'lift',storm:'sky',twister:'orbit',life:'orb',mist:'open',ward:'guard',light:'beam'
};
const names={palm:'Palma',stream:'Flujo',sweep:'Barrido',strike:'Golpe de tierra',summon:'Invocación',
 seal:'Sello',lift:'Ascenso',sky:'Descarga',orbit:'Espiral',orb:'Esfera',open:'Apertura',guard:'Guardia',
 beam:'Haz',fist:'Puño'};
export function styleOf(p){
 if(p.ball)return {rock:'lift',wind:'sweep',fire:'palm',water:'orb'}[p.op];
 if(p.b===15&&p.family!=='ward')return 'fist';
 if(['sun','camp','beacon','renew'].includes(p.op))return 'orb';
 if(['star','shower','thunder','storm','asteroid'].includes(p.op))return 'summon';
 if(['wheel','spin','blades','forge'].includes(p.op))return 'orbit';
 if(['ridge','roots','garden','geyser'].includes(p.op))return 'lift';
 if(['current','healray'].includes(p.op))return 'beam';
 if(['aurora','sanctuary','rebirth'].includes(p.op))return 'open';
 return styles[p.family]||'palm';
}
export const gestureName=p=>names[styleOf(p)];
export const axisAngle=Math.atan2(13,28)-Math.atan2(1.6,36.6);
export const shaft=m=>unit(add(column(m,0),column(m,4),Math.tan(axisAngle)));

// All goals are expressed in the moving chest frame. The right palm is
// the fulcrum. The other hand can slide, detach, cast and regrip.
export function intent(cast,t,ctx){
 const {spell,level}=cast,style=styleOf(spell),{elevation,side,reach,pace,wind,clock}=ctx;
 const power=.67+.11*level,accent=(sin(spell.id*1.717)+cos(spell.id*2.71))*.5;
 const draw=ease(t/.34),snap=ease((t-.28)/.214),follow=ease((t-.49)/.18);
 const pulse=draw*(1-snap),push=snap*(1-ease((t-.66)/.34)),recoil=sin(PI*sat((t-.485)/.235));
 const w=draw*(1-ease((t-.72)/.28)),flow=2*PI*ease(t/.76),breath=sin(clock*4.2+accent);
 const roll=sin(flow),curl=cos(flow),lift=.085*level/3;
 let r=[-.27,.06,.23],l=[.19,.17,.32],dir=[.8,.5,.1],yaw=0,lean=0,bank=0;
 let grip=0,free=0,twist=0,down=0;
 switch(style){
 case 'palm':case 'fist':
   r=[-.35,.11-.11*snap,.13-.24*snap];dir=[-.23,.84,-.32+.55*pulse];
   l=[.22-.2*pulse-.11*snap,.15+.12*pulse+lift*push,.21+.18*push];
   yaw=.71*pulse-.58*snap;lean=.32*snap;bank=.13*pulse;
   twist=(style==='fist'?-.52:1.12)*snap;down=.067*pulse;break;
 case 'sky':case 'summon':
   r=[-.35,.04+.22*pulse,.15+.09*push];dir=[.74-.64*draw,.16+.61*draw,.26+.64*push];
   l=[.46-.035*draw,.22+(.36+.02*accent)*draw-.19*follow,.18+.13*follow];
   yaw=-.26*draw+.69*follow;lean=-.24*draw+.38*follow;bank=.18*draw;twist=-1.25*push;
   if(style==='summon'){l[1]-=.32*follow;l[2]+=.22*follow;dir=[-.32,.66,.21];down=.089*follow}
   break;
 case 'orb':case 'open':{
   const spread=style==='open'?.34:.16,apart=.11+spread*snap;
   r=[-apart,.18+.03*breath+.07*pulse,.31-.14*push];
   l=[apart,r[1]+.03*sin(clock*3),r[2]];free=1;dir=[-.12,.94,.12];
   twist=1.2*push;lean=-.17*pulse+.12*snap;bank=.06*roll;break;
 }
 case 'strike':case 'lift':{
   const high=style==='lift'?snap:1-snap;
   r=[-.23+.08*high,-.12+.35*high,.14+.07*high];
   dir=[.68,.96*high-.51,.58];grip=1;
   yaw=.51-.79*snap;lean=.42*(1-high)-.17*high;bank=-.13*high;
   down=(.075+.031*power)*(1-high);break;
 }
 case 'guard':
   r=[-.27,.02,.23];dir=[.13,.91,.35];l=[.21-.14*pulse,.23+.1*pulse,.26+.11*snap];
   twist=.9+.26*breath;yaw=.35*pulse-.32*push;lean=-.19*push;down=.085;break;
 case 'seal':
   r=[-.33,.05,.19];dir=[-.25,.84,.33];
   l=[.12+.18*roll,.19+.166*curl,.28+.09*snap];
   twist=1.8*roll;bank=.19*roll;lean=.17*snap;yaw=-.28*roll;break;
 case 'sweep':case 'orbit':
   r=[-.25+.15*roll,.09+.13*curl,.22+.05*push];
   dir=style==='orbit'?[cos(flow+.45),sin(flow+.45),.64]:[.7,.87-1.36*snap,.21+.79*snap];
   yaw=(.97*pulse-.95*push)*power;lean=.21*snap;bank=.24*roll;
   grip=style==='sweep'?1:0;l=[.39,.24+.17*roll,.08-.16*curl];down=.055*push;break;
 case 'beam':case 'stream':
   r=[-.21+.105*snap,.06+.09*snap,.12+.02*breath];
   dir=[.86-.56*snap,.86*(1-snap)+.04,1.24*snap+.19];grip=1;
   if(style==='stream'){dir[0]+=.35*roll;r[1]+=.085*curl}
   yaw=.4*pulse-.22*push;lean=.28*snap;down=.04*push;break;
 }
 // Compensate rotation of the chest so the release follows the target in world space.
 const bearing=side-yaw;
 const beam=style==='beam'||style==='stream';
 const elev=clamp(elevation+lean,-.85,.9);
 const aim=[sin(bearing)*cos(elev),sin(elev),cos(bearing)*cos(elev)];
 if(beam)dir=mix(unit(dir),aim,.97*push);
 if(['palm','fist','guard','seal'].includes(style))l=mix(l,add([.1475,.196,0],aim,.36+.025*reach),push*.93);
 if(cast.channel){r[1]+=.014*breath;dir[0]+=.021*cos(clock*3.7);lean+=.027*breath}
 const drift=.02*sin(clock*2.7+accent)+wind*.011;
 r[0]+=drift; r[1]+=accent*.028+.017*pace; l[0]+=drift*.7;
 const axis=unit(dir),span=.29+.033*power;
 if(grip)l=add(r,axis,span);
 const balance=accent*.095+.088*pace;
 const center=free?[-.71,.05+.06*breath,.05]:add(r,axis,.17);
 const ruby=add(center,axis,.772);
 return {style,r,l,axis,center,ruby,grip,span,free,twist,w,weight:sin(PI*t),
    yaw:yaw+balance,lean:lean*power-.15*recoil*power,bank,down:down*power,
    pitch:clamp(-elevation-.25*lean-(style==='sky'?.32*pulse:0),-.49,.45),
    swivel:clamp(side-yaw,-.78,.78),kick:recoil*power,phase:t};
}
// Analytic two-link solve in Spine space with a preferred elbow plane
// inherited from the selected sample. No joint translation is stretched.
export function arm(m,i,goal,roll,seed){
 const sign=i===11?-1:1;
 const shoulder=pos(m[i]),upper=pos(m[i+1]),lower=pos(m[i+2]),palm=pos(m[i+3]);
 const a=size(upper),b=size(lower),c=size(palm);
 const axis=unit(sub(goal,shoulder));
 const length=clamp(size(sub(goal,shoulder)),.12,a+b+c-.001);
 const end=add(shoulder,axis,length),d=length-c;
 const along=(a*a-b*b+d*d)/(2*d);
 const desired=add([sign*.8,-1,-.45],seed,1.5);
 const pole=unit(add(desired,axis,-dot(desired,axis)));
 const elbow=add(add(shoulder,axis,along),pole,Math.sqrt(Math.max(0,a*a-along*along)));
 const wrist=add(end,axis,-c);
 function pointLink(mat,rest,to,ref,angle=0){
   const x=unit(rest),z=unit(cross(x,[0,0,1])),y=cross(z,x);
   const X=unit(to),Z=unit(cross(X,ref)),Y=cross(Z,X);
   const v=add(Y,Z,Math.tan(clamp(angle,-1.43,1.43))),w=cross(X,unit(v));
   const rotate=k=>add(add(X.map(n=>n*x[k]),unit(v),y[k]),w,z[k]);
   setAxes(mat,rotate(0),rotate(1));
 }
 const plane=unit(cross(axis,pole));
 pointLink(m[i],upper,sub(elbow,shoulder),plane);
 pointLink(m[i+1],lower,local(m[i],sub(wrist,elbow)),local(m[i],plane));
 const fore=v=>local(m[i+1],local(m[i],v));
 pointLink(m[i+2],palm,fore(axis),fore(pole),roll);
 return end;
}
function constrain(m,id,p){
 const shoulder=pos(m[id]),v=sub(p,shoulder),reach=size(pos(m[id+1]))+size(pos(m[id+2]))+size(pos(m[id+3]))-.002;
 return add(shoulder,unit(v),clamp(size(v),.122,reach));
}
export function casting(rig,world,twist){
 const m=rig.bones.map(b=>b.local),search=matcher(rig);
 let aiming,reference,last,previous,prior,clock=0,pace=0,filtered,held,wasCasting=false;
 function observe(){
   const now=describe(world);
   prior=previous;previous=now;return now;
 }
 function apply(cast,dt,ctx){
   clock+=dt;
   if(!cast){
     pace=ctx.speed;
     if(wasCasting){last=null;filtered=null;wasCasting=false}
     observe();return;
   }
   const seconds=cast.duration||1.36;
   // A held beam stalls the gameplay clock after impact. Keep the wrists
   // extended there, allowing the real clock to drive the breathing cycle.
   const timing=p=>!cast.channel||p<.49?p:.49+.07*sat((p-.49)/.38)+.44*ease((p-.87)/.13);
   const t=timing(cast.progress);
   const continuous=last===cast&&t>=held&&t-held<.2;
   if(!continuous)filtered=null;
   last=cast;held=t;wasCasting=true;
   const requested=[ctx.side,ctx.elevation,ctx.reach];
   aiming=continuous?mix(aiming,requested,1-exp(-dt*23)):requested;
   const [side,elevation,reach]=aiming;
   const params={...ctx,side,elevation,reach,clock,pace};
   const g=intent(cast,t,params);
   const targets=[2,5].map(k=>{
     const next=intent(cast,timing(sat(cast.progress+k/(24*seconds))),{...params,clock:clock+k/24});
     return [...next.r,...next.l,...next.ruby];
   });
   search.observe(prior);
   const match=search.search(dt,previous||describe(world),targets,cast);
   // Inertialize the matched local transforms before IK. This keeps velocity
   // continuous when the best fragment switches mid-stroke.
   const ids=[3,4,11,12,23,24,31];
   if(!filtered)filtered=m.map(a=>a.slice());
   for(const i of ids)blend(filtered[i],match.at(i),1-exp(-dt*16));
   const w=g.w;
   const strength=g.weight;
   blend(m[3],filtered[3],.43*strength);blend(m[4],filtered[4],.36*strength);
   twist(m[3],1,g.yaw*w);twist(m[3],0,g.lean*w);twist(m[3],2,g.bank*w);
   twist(m[4],1,g.swivel*w);twist(m[4],0,g.pitch*w);twist(m[4],2,-g.bank*w*.6);
   const original=describe(world),a=original.slice(0,3),b=original.slice(3,6);
   const seedR=pos(filtered[12]),seedL=pos(filtered[24]);
   // Use actual sampled elbow positions instead of bind translations.
   const elbow=(id,seed)=>[0,1,2].map(j=>filtered[id][j]*seed[0]+filtered[id][4+j]*seed[1]+filtered[id][8+j]*seed[2]);
   const sampled=shaft(filtered[31]),home=shaft(m[31]);
   const goal=unit(mix(g.axis,sampled,.23*(1-g.w)+.075));
   let axis=unit(mix(home,goal,w));
   // Let the selected take trace the approach. Tighten the constraint
   // as the hand arrives so changing a take cannot displace a cast.
   reference=continuous?mix(reference,match.sample,1-exp(-dt*16)):match.sample;
   const weight=.42*w*(1-w)*4;
   const rGoal=mix(mix(a,g.r,w),reference.slice(0,3),weight);
   const lGoal=mix(mix(b,g.l,w),reference.slice(3,6),weight);
   let r=constrain(m,11,rGoal),l=constrain(m,23,lGoal);
   const span=size(sub(b,a))*(1-w)+g.span*w;
   if(g.grip){
     // Project both contact points onto the intersection of the arm reach spheres.
     for(let j=0;j<6;j++){
       l=constrain(m,23,add(r,axis,span));
       r=constrain(m,11,add(l,axis,-span));
     }
   }
   arm(m,11,r,.3*axis[1],elbow(11,seedR));
   arm(m,23,l,g.twist*w,elbow(23,seedL));
   for(const i of [11,12,13,23,24,25]){
     const res=m[i].slice();m[i].set(rig.bones[i].baseline);
     blend(m[i],res,ease(w*2.1));
   }
   // Re-read both contacts after blending so the prop follows the drawn
   // hand even while the elbows are still coming out of a running pose.
   const palms=describe(world),palmR=palms.slice(0,3),palmL=palms.slice(3,6);
   if(g.grip)axis=unit(sub(palmL,palmR));
   const center=add(palmR,axis,size(sub(a,pos(m[31])))*(1-w)+.17*w);
   const hover=mix(center,g.center,g.free*w);
   // Transport the crescent's up vector along the shortest arc. A fixed
   // up-vector would flip the jewel over when the staff passes vertical.
   const v=cross(home,axis),up=column(m[31],4);
   const u=unit(add(up,home,-dot(up,home))),q=cross(v,u);
   const y=unit(add(add(u,q),cross(v,q),1/Math.max(.001,1+dot(home,axis))));
   const co=cos(axisAngle),si=sin(axisAngle);
   setAxes(m[31],axis.map((x,i)=>x*co-y[i]*si),axis.map((x,i)=>x*si+y[i]*co));
   m[31].set(hover,12);
   const compression=(g.down+.019)*w;
   m[1][13]-=compression;
   const emission=g.free?'center':g.grip||g.style==='orbit'?'ruby':'palm';
   return {style:g.style,source:match.clip,frame:match.index,count:match.count,cost:match.cost,
     searches:match.searches,weight:w,grip:g.grip,hover:g.free,emission,kick:g.kick,
     palms:[palmR,palmL],axis,phase:t,compression};
 }
 return {prepare:search.prepare,apply,observe};
}
