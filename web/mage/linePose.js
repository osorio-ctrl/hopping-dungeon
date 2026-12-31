import {limb} from './stance.js';
import {pos,add} from './matching.js';
import {clamp} from '../world.js';

// Solve the contacts in bind units after locomotion. Changing support
// changes only the skeleton, never the travel clock or the rope's path.
export function linePose(m,world,twist,leg,p,hip,bearing){
 const {sin,cos,max}=Math,phase=p.phase||0;
 const crawl=p.mode==='crawl',hang=p.mode==='hang',reel=p.mode==='reel',balance=p.mode==='balance';
 const onLine=crawl||hang||balance;
 const lean=p.lean||0,slope=p.tilt||0;
 const force=p.force??0;
 // Rotate contact goals back into the actual (smoothed) body frame.
 const yaw=bearing-(p.axis??bearing),u=cos(yaw),v=sin(yaw);
 const alongRope=(x,y,z)=>[u*x+v*z,y,u*z-v*x];
 const along=clamp(Math.tan(slope),-1,1);
 const dir=p.dir||[0,1,0];
 const pull=[-cos(bearing)*dir[0]+sin(bearing)*dir[1],dir[2],sin(bearing)*dir[0]+cos(bearing)*dir[1]];
 const gait=Math.min(1,Math.abs(p.speed||0)/1.7);
 if(onLine||reel){
   for(const j of [1,3,4,7,8,9,19,20,21])m[j].set([1,0,0,0,0,1,0,0,0,0,1,0]);
   m[1][13]=hip;
   m[1][14]=0;
 }
 if(crawl){
   m[1][13]=.235;m[1][14]=-.16;
   twist(m[1],1,-yaw);twist(m[3],1,.29*v);twist(m[4],1,.45*v);twist(m[1],0,1.36-slope*.55);twist(m[3],0,-.09);twist(m[4],0,-.76);
 }else if(hang){
   m[1][13]=hip+.028;twist(m[1],2,lean*.5);twist(m[3],1,-.32*v);twist(m[4],1,.4*v);twist(m[3],0,-.18);twist(m[4],0,-.27);
 }else if(balance){
   m[1][13]-=.045+Math.abs(lean)*.09;
   twist(m[3],2,lean+slope*v*.25);twist(m[3],0,.1-slope*u*.25);twist(m[4],1,.15*p.spin||0);twist(m[4],2,-lean*.72);
 }else{
   twist(m[3],0,reel?.18:-.31*force*pull[2]);twist(m[3],2,force*pull[0]*.25);
   twist(m[4],0,-.17*pull[1]);
   if(!reel)m[1][13]-=.044*force;
 }
 for(const side of [-1,1]){
   const i=side<0?11:23,j=side<0?7:19;
   const step=side*sin(phase),lift=max(0,side*cos(phase))*gait;
   const shoulder=pos(world(i));
   let hand;
   if(crawl){
     const reach=.35+step*.13;
     hand=alongRope(.032*side,reach*along+.044+lift*.045,reach);
     const z=-.4+step*.1;
     leg(j,side<0?alongRope(-.035,.12+z*along,z):alongRope(.14,-.23,-.35),[side*.42,-.65,-.19]);
   }else if(hang){
     const z=.18*step+.06*side;
     hand=alongRope(.025*side,(p.drop??3.13)/2.15+z*along-lift*.065,z);
     leg(j,[.09*side-lean*.28,.22+lift*.15,step*.14+.055],[0,0,1]);
   }else if(balance){
     const z=step*.17*gait+.05*side;
     leg(j,alongRope(side*.022,.155+lift*.087+z*along,z),[side*.04,0,1]);
     hand=add(shoulder,[.47*side,.085-side*lean*.56+step*.045,.082-step*.095]);
   }else{
     const drive=.32+.09*step+.1*Number(reel);
     hand=add(shoulder,[-side*.105+pull[0]*drive,pull[1]*drive-.08,pull[2]*drive]);
     if(reel)leg(j,[.105*side,.24+max(0,step)*.12,.09+.14*step],[0,0,1]);
   }
   limb(m,world,i,hand,[side*.6,-.88,-.43],[0,1,.13]);
 }
}
