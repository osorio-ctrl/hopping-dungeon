import {add,pos,unit,mix,column} from './matching.js';
import {limb} from './stance.js';
import {clamp} from '../world.js';
const {sin,cos,exp,atan2,hypot,PI}=Math;
const sat=x=>clamp(x,0,1);
const smooth=x=>sat(x)**2*(3-2*sat(x));
const lerp=(a,b,t)=>a+(b-a)*t;

// The arms use shoulder-space paths, measured in unscaled rig units. +Y
// points along the spine, +Z out of the chest, X toward the left hand.
export function swimming(){
 let beat=0,effort=0,dive=0,pitch=0,vertical=0;
 return function swim(m,world,twist,body,dt,phase){
   const speed=body?.speed??2.05,down=body?.sink||0,depth=body?.depth||0;
   const speed3=hypot(speed,down);
   const k=body?1-exp(-dt*8):1;
   effort+=k*(smooth((speed3-.12)/1.7)-effort);
   dive+=k*(smooth((depth-.05)/1.1)-dive);
   vertical+=k*(clamp(down/3,-1,1)-vertical);
   // A deep, stationary diver stays trimmed. Scull vertically when
   // floating at the surface. Pitch into the actual descent/ascent vector.
   const target=lerp(.22,1.29,dive)+effort*lerp(1.02,.23,dive)
      +atan2(vertical*3,.9+speed)*(.4+.6*dive);
   pitch+=k*(clamp(target,.13,2.82)-pitch);
   beat=body?(beat+dt*(.41+effort*.29+.082*Math.min(5,speed3)))%2:phase;
   const t=beat*2*PI,crawl=effort*(1-dive),under=effort*dive;
   const roll=sin(t)*.38*crawl,breath=Math.max(0,cos((t-.75)*.5))**6*crawl;
   const kick=sin(t-.47),gather=smooth((kick+.16)*1.16);
   const idle=1-effort,scull=sin(t*2);
   m[1][13]=lerp(-.105,.304,smooth(pitch/1.38))+.016*sin(t)*idle;
   twist(m[1],0,pitch);
   twist(m[1],1,roll*.43);
   twist(m[3],1,roll*.57);
   twist(m[3],0,-.08-.065*under*gather);
   twist(m[4],0,-Math.min(.83,pitch*(.54-.25*dive))+.08);
   twist(m[4],1,.65*breath);
   const chest=world(3),X=column(chest,0),Y=column(chest,4),Z=column(chest,8);
   const basis=([x,y,z])=>add(add(X.map(v=>x*v),Y,y),Z,z);
   for(const i of [7,19]){
     const side=i===7?-1:1,a=t+(side>0?PI:0);
     // Opposing circles for support, flutter from the hip at the surface,
     // then a symmetric recovery, sweep and glide underwater.
     const paddle=.44+.18*cos(a),flutter=sin(3*a);
     const frog=.18+.98*gather;
     const bend=idle*(.68+.28*cos(a)+.23*dive)+crawl*(.23+.17*sin(3*a-.9))+under*frog;
     twist(m[i],2,side*(idle*paddle+.055*crawl+under*(.09+.31*gather)));
     twist(m[i],1,side*(idle*.28*sin(a)+under*.27*gather));
     twist(m[i],0,idle*(-.48+.23*sin(a))+.24*crawl*flutter-.39*bend);
     twist(m[i+1],0,bend);
     twist(m[i+2],0,.36+.13*under-.24*bend);
     const hand=i+4,shoulder=pos(world(hand));
     const support=[side*(.29+.064*scull),-.13+.047*sin(a),.15+.086*cos(2*a)];
     const recovery=smooth((.12-sin(a))*3.4);
     const stroke=[side*(.07+.17*recovery),.36*cos(a),.058+.264*sin(a)];
     const sweep=smooth((sin(t+.83)+.16)*1.9);
     const glide=[side*(-.075+.29*sweep),.354-.265*sweep,.089+.159*sweep];
     const reach=mix(support,mix(stroke,glide,dive),effort);
     const pole=basis([side,-.2,-.45-.72*recovery*crawl]);
     limb(m,world,hand,add(shoulder,basis(reach)),pole,unit(Z));
   }
 };
}
