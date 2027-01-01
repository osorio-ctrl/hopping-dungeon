import {Pilot} from './pilot.js';
import {shift} from '../fauna/ecology.js';
import {clamp} from '../world.js';

const {sin,cos,exp,atan2,abs,PI,max,min}=Math;
const lag=(a,b,t)=>a+(b-a)*(1-exp(-t));
const relative=(a,d)=>shift(a,d*sin(a.heading),d*cos(a.heading));
const turns=new WeakMap();
const arc=x=>atan2(sin(x),cos(x));

// Signed arc length around the lip joins the vertical run to the upper
// surface. The same path in reverse lets a moth descend head first.
function cliffStep(a,dt,input,r,sample){
 const w=a.cliff;
 const reach=r;
 r=w.radius??r;
 const top=PI*r/2,bottom=w.low+r-w.high;
 w.path=clamp(w.path+a.speed*dt*w.sign,bottom,top);
 const angle=clamp((top-w.path)/r,0,PI/2);
 const lateral=clamp(input.x||0,-1,1)*dt*r*.46;
 let anchor=shift(w,lateral*cos(a.heading),-lateral*sin(a.heading));
 if(lateral){
   // Keep the thorax attached when the face ends or bends away.
   const probe=d=>sample(relative({...anchor,heading:a.heading},d*w.sign));
   const low=probe(-.25*r),high=probe(.25*r);
   if(!(high-low>.6*r&&low<a.altitude&&high>=min(w.high,a.altitude)-.25*r))anchor=w;
 }
 const offset=-r*sin(angle)*w.sign;
 const candidate=relative({...anchor,heading:a.heading},offset);
 a.lon=candidate.lon;a.lat=candidate.lat;
 w.lon=anchor.lon;w.lat=anchor.lat;
 a.altitude=w.high+(reach-r)+min(0,w.path)+r*cos(angle);
 a.pitch=lag(a.pitch,angle*w.sign,dt*7);
 if(w.path===bottom||w.path===top){
   const side=w.path===top?1:-1;
   Object.assign(a,relative(a,side*w.sign*.12));
   a.cliff=null;
 }
}

export function stride(a,dt,input,k,sample){
 const r=13*k;
 a.speed=lag(a.speed,input.y*(input.boost||a.turbo?10:6)*k,dt*9);
 a.moving=abs(a.speed)>.08||abs(input.x)>.05;
 a.flightFraction=0;
 a.bank=lag(a.bank,0,dt*7);
 if(a.cliff){cliffStep(a,dt,input,r,sample);return}
 a.turn=lag(a.turn,input.x*1.35,dt*7);
 a.heading+=a.turn*dt;
 const dir=Math.sign(a.speed)||1,step=a.speed*dt;
 const h=sample(a),range=r+abs(step)+.25;
 const ahead=sample(relative(a,dir*range));
 if(!Number.isFinite(h+ahead)){a.speed=0;return}
 // Probe nearby risers too. A low wall can be shorter than the
 // chest clearance, while a long smooth slope is not a vertical face.
 const rise=abs(ahead-h);
 if(rise>1.2&&abs(a.speed)>.08){
   let lo=0,hi=range;
   for(let i=0;i<10;i++){
     const mid=(lo+hi)/2,probe=sample(relative(a,dir*mid));
     if(!Number.isFinite(probe))return;
     if(abs(probe-h)<abs(ahead-probe))lo=mid;else hi=mid;
   }
   const up=ahead>h;
   const lip=sample(relative(a,dir*(hi+.5)))-sample(relative(a,dir*(lo-.5)));
   const radius=min(r,rise*.7);
   const steep=abs(lip)>1.1||rise>range;
   if(steep&&lo<=(up?radius:0)+abs(step)+.15){
     const edge=relative(a,dir*(up?lo:hi));
     a.cliff={lon:edge.lon,lat:edge.lat,high:max(h,ahead),low:min(h,ahead),
       radius,sign:up?dir:-dir,path:up?h+radius-ahead:PI*radius/2};
     a.turn=0;cliffStep(a,dt,input,r,sample);return;
   }
 }
 const next=relative(a,step),pad=sample(next)+r;
 if(!Number.isFinite(pad))return;
 Object.assign(a,next);
 const grade=abs(ahead-h)>r?0:clamp(atan2((ahead-h)*dir,range),-.57,.57);
 a.pitch=lag(a.pitch,grade,dt*6);
 a.altitude=lag(a.altitude,pad,dt*13);
}

// The bestiary integrates angles in model space. Keep its angular dynamics
// and manoeuvres, but sweep in world metres and land against the live DEM.
// The scout doubles as the weather observer. Its air field holds local wind.
export function rideMoth(a,dt,input,k,ground){
 const sample=p=>max(0,ground(p.lon,p.lat));
 const z0=a.altitude,heading=a.heading;
 a.zoom=lag(a.zoom??1,a.zoomGoal??1,dt*9);
 if(input.toggle||input.land||input.trick){
   if(a.walking&&!input.land){
     a.walking=false;
     a.orbitYaw=a.groundYaw??a.heading;a.orbitPitch=a.groundPitch??0;
     a.cliff=null;a.launch=1.25;a.landing=false;
     turns.delete(a);
   }else if(!a.walking)a.landing=input.trick?false:input.land||!a.landing;
 }
 let pilot=turns.get(a);
 if(!a.walking&&!pilot){
   pilot=new Pilot(true);turns.set(a,pilot);
   pilot.course=pilot.yaw=pilot.cameraYaw=a.heading;
   pilot.spine.yaws.fill(a.heading);pilot.spine.rebuild();
   pilot.nose=a.pitch||0;
 }
 if(input.trick)pilot?.command(input.trick);
 const axis={turn:input.x,bank:(input.bank||0)+input.x*.26,pitch:input.y*.89,boost:input.boost||a.turbo};
 for(let left=dt;left>1e-8;){
   const t=Math.min(left,a.walking?1/30:1/90);left-=t;
   if(a.walking){stride(a,t,input,k,sample);continue}
   if(a.landing){
     // Fold out of the turn and descend over the requested footprint.
     // Never keep cruising into a wall while looking for lower ground.
     a.speed=a.turn=a.launch=0;
     a.pitch=lag(a.pitch,0,t*7);a.bank=lag(arc(a.bank),0,t*7);
     const pad=sample(a)+13*k;
     if(!Number.isFinite(pad))break;
     const gap=max(0,a.altitude-pad);
     a.altitude=max(pad,a.altitude-min(92,3+gap*1.55)*t);
     a.flightFraction=clamp((a.altitude-pad)/(12*k),0,1);
     if(a.altitude-pad<.05){
       a.altitude=pad;a.walking=true;a.landing=false;a.pitch=a.bank=a.flightFraction=0;
       a.groundYaw=a.orbitYaw;a.groundPitch=a.orbitPitch;
     }
     continue;
   }
   pilot.step(t,axis);
   a.heading=pilot.yaw;a.turn=pilot.turn;
   a.bank=-(pilot.lean+pilot.roll);a.pitch=pilot.pitch;
   a.launch=max(0,(a.launch||0)-t);
   const launch=a.launch/1.25;
   const pace=(axis.boost?310:input.aim?58:126)*(input.cruise??1);
   a.speed=lag(a.speed,pace*(1-launch),t*4);
   const next=relative(a,a.speed*cos(a.pitch)*t),floor=sample(next)+13*k;
   if(!Number.isFinite(floor))break;
   const vz=sin(a.pitch)*a.speed+launch*64;
   let support=floor;
   if(floor>a.altitude+max(1,t*105)){
     // A cliff can stop horizontal flight. Gain clearance without warping
     // to its summit.
     a.speed*=exp(-t*8);
     // At a tile seam the uphill sample may exist before the one
     // under our feet. Never inject NaN into the mounted world frame.
     support=sample(a)+13*k;
     if(!Number.isFinite(support))break;
     a.altitude=max(support,a.altitude+75*t);
   }else{
     Object.assign(a,next);a.altitude=max(floor,a.altitude+vz*t);
   }
   const gap=a.altitude-support;
   a.flightFraction=clamp(gap/(12*k),0,1);

 }
 a.bend=a.walking||a.landing?null:pilot.spine.links;
 a.vertical=dt?(a.altitude-z0)/dt:0;
 const pad=sample(a)+13*k;
 if(Number.isFinite(pad))a.floor=pad;
 else if(!Number.isFinite(a.floor))a.floor=a.altitude-12*k;
 if(!Number.isFinite(a.flightFraction))a.flightFraction=a.walking?0:1;
 if(!a.walking)a.moving=true;
 const key=a.walking?'groundYaw':'orbitYaw';
 a[key]=(a[key]??heading)+arc(a.heading-heading);
}
