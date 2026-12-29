import {plus,minus,times,norm,dot,cross,normal} from './steps.js';
import {smooth,mix,limit} from './pilot.js';
const {sin,cos,PI,sqrt,max}=Math;

// Intersect two spheres. Only rotate the bend pole about the reach axis,
// never scale the thigh or shank to make the tip reach the requested point.
export function joint(a,target,pole,l1,l2,avoid){
 const delta=minus(target,a),u=normal(delta),d=limit(norm(delta),Math.abs(l1-l2)+.001,l1+l2-.001);
 const end=plus(a,u,d),along=(l1*l1-l2*l2+d*d)/(2*d);
 const center=plus(a,u,along),radius=sqrt(max(0,l1*l1-along*along));
 const v=normal(plus(pole,u,-dot(pole,u))),w=cross(u,v);
 let mid=plus(center,v,radius);
 if(avoid){
   let best=Infinity,angle=0;
   for(let step=.16;step>.002;step*=.2){
     const start=angle;
     for(let i=-8;i<=8;i++){
       const theta=start+i*step;
       const p=plus(plus(center,v,radius*cos(theta)),w,radius*sin(theta));
       let cost=theta*theta;
       for(let j=0;j<8;j++){
         const gap=avoid(mix(p,end,j/8));
         cost+=max(0,-gap)**2*8;
       }
       if(cost<best){mid=p;angle=theta;best=cost}
     }
   }
 }
 return {mid,end};
}
export function pawTarget(s,back,foot,m){
 const {scratch,flip,head:H,wash,t}=m;
 if(back){
   if(s!==flip||!scratch)return foot;
   const q=scratch;
   // Bring the ear to the foot. Lift the heel around the outside of the thigh.
   const stroke=sin(17*t+.23*sin(5*t));
   const p=mix(foot,[H[0]+s*(14.25+.32*cos(17*t)),H[1]-.8+1.26*stroke,H[2]-3.85],q);
   p[0]+=s*5.4*sin(PI*q);p[1]+=2.1*sin(PI*q);
   return p;
 }
 if(!wash)return foot;
 // Swing in front of the muzzle first. Sweep upward only after clearing
 // the chin, then retrace the outside of the cheek on the way back down.
 const q=wash,wipe=.5+.5*sin(t*7.6+s*.31+.18*cos(2*t));
 const side=6.55-1.55*wipe,high=-4.65+6.85*wipe;
 const p=mix(foot,[s*side,H[1]+high,H[2]+13.78-1.08*wipe],smooth((q-.28)/.72));
 p[2]=foot[2]+(H[2]+13.78-1.08*wipe-foot[2])*smooth(q/.64);
 p[0]+=s*1.9*sin(PI*q);
 p[1]+=1.85*sin(PI*q);
 return p;
}
export function pawRig(s,m){
 const {head:H,bob,lean,push,land,wash,scratch,flip}=m;
 const scr=flip===s?scratch:0;
 const hip=[s*10,13+bob-lean*.27,-10+2.1*scr],shoulder=[s*(7+2.35*wash),14+bob+lean*.7+2.2*wash,9+5.25*wash];
 let hind=m.toe(s,true),fore=m.toe(s,false);
 const angle=1.26*scr-.41*push+(m.kick||0)*2.78;
 const long=[0,sin(angle),cos(angle)];
 const heel=plus(hind,long,-6.7);
 const pole=[s*(.24+scr),-.53-.48*scr,1-.73*scr];
 const back=joint(hip,heel,pole,8.4,12.9);
 hind=plus(back.end,long,6.7);
 const tilt=wash*1.37;
 const fingers=[0,sin(tilt),cos(tilt)];
 const wrist=plus(fore,fingers,-2.35*wash);
 const front=joint(shoulder,wrist,[s*(.48+.43*wash),-.3-.6*wash,-1+1.37*wash],8.8,8.65,
   wash?p=>norm(minus(p,H))-13.9:null);
 fore=plus(front.end,fingers,2.35*wash);
 return {hip,shoulder,knee:back.mid,hock:back.end,elbow:front.mid,wrist:front.end,fore,hind,tilt,angle,scr};
}
