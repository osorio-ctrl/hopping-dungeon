import {add,pos,unit,mix,column,cross,blend} from './matching.js';
import {limb} from './stance.js';
import {clamp} from '../world.js';
const {sin,cos,exp,atan2,hypot,PI}=Math;
const sat=x=>clamp(x,0,1);
const smooth=x=>sat(x)**2*(3-2*sat(x));
const lerp=(a,b,t)=>a+(b-a)*t;

// Geographic bearing increases clockwise. Integrate angular velocity, not
// input events, so a held turn and a crossing of north have the same inertia.
export function swimBearing(from,target,body,dt){
 if(!Number.isFinite(from))from=target;
 let rate=body.turnRate||0;
 for(let left=dt;left>1e-8;left-=1/120){
   const h=Math.min(left,1/120);
   let error=atan2(sin(target-from),cos(target-from));
   if(Math.abs(error)>3.08&&Math.abs(rate)>.1)error=Math.sign(rate)*Math.abs(error);
   const maxRate=2.42+.29*Math.min(3,body.speed||0);
   rate+=(clamp(error*4.6,-maxRate,maxRate)-rate)*(1-exp(-h*12));
   from+=rate*h;
 }
 body.turnRate=rate;
 const remaining=atan2(sin(target-from),cos(target-from));
 body.turnIntent=Math.abs(remaining)>3.08&&Math.abs(rate)>.1?Math.sign(rate):clamp(remaining/1.1,-1,1);
 return from;
}

// The arms use shoulder-space paths, measured in unscaled rig units. +Y
// points along the spine, +Z out of the chest, X toward the left hand.
export function swimming(){
 let beat=0,effort=0,dive=0,pitch=0,vertical=0,bank=0,lead=0,cadence=.36;
 let gaze=0,hips=0,rudder=0,ankles=0,trim=0;
 const previous=new Map();
 return function swim(m,world,twist,body,dt,phase){
   const speed=body?.speed??2.05,down=body?.sink||0,depth=body?.depth||0;
   const speed3=hypot(speed,down);
   const k=body?1-exp(-dt*6.4):1;
   // Look into the requested course before the pelvis catches up. The
   // feet trail the hips, including when steering reverses mid-stroke.
   const turn=clamp((body?.turnRate||0)/3,-1,1);
   const intent=body?.turnIntent??turn;
   for(let left=dt;left>1e-8;left-=1/120){
     const h=Math.min(left,1/120);
     gaze+=(intent-gaze)*(1-exp(-h*16));
     lead+=(.46*gaze+.54*turn-lead)*(1-exp(-h*12));
     bank+=(turn-bank)*(1-exp(-h*7));
     hips+=(bank-hips)*(1-exp(-h*8));
     rudder+=(hips-rudder)*(1-exp(-h*9));
     ankles+=(rudder-ankles)*(1-exp(-h*9));
     trim+=(clamp(down/3,-1,1)-trim)*(1-exp(-h*13));
   }
   effort+=k*(smooth((speed3-.12)/1.7)-effort);
   dive+=k*(smooth((depth-.05)/1.1)-dive);
   vertical+=k*(clamp(down/3,-1,1)-vertical);
   // A deep, stationary diver stays trimmed. Scull vertically when
   // floating at the surface. Pitch into the actual descent/ascent vector.
   const target=lerp(.22,1.29,dive)+effort*lerp(1.02,.23,dive)
      +atan2(vertical*3,.9+speed)*(.4+.6*dive);
   pitch+=k*(clamp(target,.13,2.82)-pitch);
   cadence+=(.34+effort*.23+.053*Math.min(5,speed3)-cadence)*(1-exp(-dt*5));
   beat=body?(beat+dt*cadence)%2:phase;
   const t=beat*2*PI,crawl=effort*(1-dive),under=effort*dive;
   const roll=sin(t)*.27*crawl+.48*bank,breath=Math.max(0,cos((t-.75)*.5))**6*crawl;
   const kick=sin(t-.47),gather=smooth(.5+.53*kick);
   const idle=1-effort,scull=sin(t*2);
   m[1][13]=lerp(-.105,.304,smooth(pitch/1.38))+.016*sin(t)*idle;
   twist(m[1],0,pitch);
   // Yaw is around the local vertical projected onto the pitched rig.
   // Positive bearing turns right (the model's negative X).
   function yaw(i,angle){
     twist(m[i],2,angle*sin(pitch));
     twist(m[i],1,-angle*cos(pitch));
   }
   twist(m[1],1,roll*.43);
   yaw(1,-.24*hips);
   yaw(3,.41*lead+.10*hips);
   yaw(4,.34*gaze+.11*lead);
   twist(m[3],1,roll*.57);
   twist(m[3],0,-.08-.065*under*gather+.13*(trim-vertical));
   twist(m[4],0,-Math.min(.83,pitch*(.54-.25*dive))+.08);
   twist(m[4],1,.65*breath);
   const chest=world(3),X=column(chest,0),Y=column(chest,4),Z=column(chest,8);
   const basis=([x,y,z])=>add(add(X.map(v=>x*v),Y,y),Z,z);
   for(const i of [7,19]){
     const side=i===7?-1:1,a=t+(side>0?PI:0);
     // Opposing circles for support, flutter from the hip at the surface,
     // then a symmetric recovery, sweep and glide underwater.
     const paddle=.44+.18*cos(a),flutter=sin(2*a+side*1.57);
     const inside=Math.max(0,-side*rudder),outside=Math.max(0,side*rudder);
     const recover=smooth(.5+.53*sin(t-.75+.42*side*rudder));
     const frog=.16+.94*recover;
     const bend=idle*(.68+.28*cos(a)+.23*dive)+crawl*(.23+.17*sin(2*a+side*1.57-.9))+under*frog;
     const knee=bend*(1-.23*outside)+inside*(.41+.16*cos(t));
     twist(m[i],2,side*(idle*paddle+.055*crawl+under*(.09+.31*gather))+.29*hips+.07*rudder);
     twist(m[i],1,side*(idle*.28*sin(a)+under*.27*gather)+.21*rudder);
     twist(m[i],0,idle*(-.48+.23*sin(a))+.24*crawl*flutter-.39*knee-.16*side*bank-.09*trim);
     twist(m[i+1],0,knee);
     twist(m[i+2],0,.36+.13*under-.24*knee+.13*outside-.12*inside);
     twist(m[i+2],1,.32*ankles);
     twist(m[i+2],2,.17*ankles);
     twist(m[i+3],0,.1*sin(2*a-.95)*crawl-.13*inside);
     const hand=i+4,shoulder=pos(world(hand));
     const support=[side*(.29+.064*scull),-.13+.047*sin(a),.15+.086*cos(2*a)];
     const recovery=smooth((.58-sin(a))*.92);
     const stroke=[side*(.07+.17*recovery),.36*cos(a),.058+.264*sin(a)];
     const sweep=smooth((sin(t+.83)+.54)*.94);
     const glide=[side*(-.075+.29*sweep),.354-.265*sweep,.089+.159*sweep];
     const baseReach=mix(support,mix(stroke,glide,dive),effort);
     // Brake with the inside forearm. The outer arm reaches across the
     // heading and sweeps back, developing torque instead of spinning.
     const brake=Math.max(0,-side*lead),drive=Math.max(0,side*lead);
     const press=.5+.5*sin(t+.42*side);
     const brace=[side*(.24+.055*press),-.13+.105*cos(t),.13+.069*press];
     const pull=[side*(.08+.11*press),.33-.42*press,.12+.16*press];
     const reach=mix(mix(baseReach,brace,.87*brake),pull,.68*drive);
     reach[0]-=.05*bank;
     reach[2]+=.048*trim;
     const pole=basis([side,-.27-.32*brake,-.69-.57*recovery*crawl-.19*drive]);
     const delta=basis(reach);
     limb(m,world,hand,add(shoulder,delta),pole,unit(cross(delta,pole)));
     twist(m[hand+2],1,.34*side*brake-.25*side*drive);
     twist(m[hand+3],0,.17*press*drive-.24*brake);
     // Filter the solved rotations rather than the end points. Bone
     // lengths remain constant even at maximum elbow extension.
     if(body)for(const id of [i,i+1,i+2,i+3,hand,hand+1,hand+2,hand+3]){
       const prev=previous.get(id);
       if(!prev)previous.set(id,m[id].slice());
       else{blend(m[id],prev,exp(-dt*(id<hand?20:16)));prev.set(m[id])}
     }
   }
 };
}
