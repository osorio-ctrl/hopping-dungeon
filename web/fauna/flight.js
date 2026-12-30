// Speeds are m/s in the local east/north frame. Heading is the bill's
// bearing through the air. The track over the sea can differ considerably.
const {atan2,cos,sin,hypot,exp,PI,abs,max,min}=Math;
const clamp=(x,a,b)=>max(a,min(x,b));
const arc=x=>atan2(sin(x),cos(x));

export function sail(a,s,dt,air,goal,activity,sea,home,landing=false,launch=false){
 const storm=s.id==='wilson',giant=s.id==='giant-petrel';
 const u=s.habit==='hover'?0:air?.u||0,v=s.habit==='hover'?0:air?.v||0,wind=hypot(u,v),down=atan2(u,v);
 const phase=a.drift*.57+6*a.variation,cycle=sin(phase);
 const feeding=['caza','carroñeo','alimentación'].includes(activity)&&sea;
 const floating=feeding&&!storm&&a.alt<.09;
 const lift=clamp(.33+.67*wind/9,.33,1);
 const thermal=(s.soar||s.eagle)&&activity==='explorar'&&!landing;
 const target=landing?0:a.wingman&&!a.wingman.resting?max(1,a.wingman.alt):thermal?10+4*cycle:feeding?(storm?.12:.015):storm?.55+.34*cycle:
   1.5+(2.5+2.25*cycle)*lift*(s.id==='fulmar'?.7:1);
 const climb=target-a.alt;
 const takeoff=launch||a.afloat&&!floating;
 a.afloat=floating;
 const shear=clamp(.69+.15*Math.log1p(max(0,a.alt)),.68,1.22);
 const wx=u*shear,wy=v*shear;
 a.flowX=wx/16;a.flowY=wy/16;
 // Tack across the wind. Enter the wind while gaining height, bear away
 // while descending. Food and separation bias the bank, never the drift.
 const side=a.variation<.5?-1:1;
 const tack=down+side*(PI*.5+.64*cos(phase));
 const authority=landing?.91:activity==='explorar'?.24:.74;
 let bearing=goal+arc(tack-goal)*min(1,wind/4)*(1-authority);
 if(thermal&&a.alt>5)bearing=a.heading+side*.48;
 if(a.wingman)bearing=goal;
 if(home!=null)bearing=home;
 if(floating||takeoff)bearing=wind>.3?down+PI:a.heading;
 const error=arc(bearing-a.heading);
 const bank=clamp(error*1.32,-1,1);
 a.turn+=(bank-a.turn)*(1-exp(-dt*3.7));
 a.heading+=a.turn*dt*(storm?2.85:giant?.87:1.09);
 const stroke=landing||s.habit==='hover'||s.habit==='dove'||s.habit==='hop'||s.habit==='duck'||s.habit==='macaw'||storm||takeoff||climb>(thermal?6:1.1)||a.alt<.4||a.airspeed<s.pace*.72||
   (a.drift+7*a.variation)%(5.6+2*a.variation)<(thermal?.55:wind<3?2.8:1.6);
 // A direct gust reduces attainable cruise thrust, not wind advection.
 const headwind=wind>0?max(0,-cos(a.heading-down)):0;
 const gust=clamp((wind-12)/6,0,1)*headwind;
 const cruise=s.pace*(a.wingman?.speed??1)*(1-.24*gust)*(stroke?1.04:.9)*(1+.13*abs(a.turn)-.08*clamp(climb,-1,1));
 a.airspeed=floating?0:max(s.pace*.55,(a.airspeed??s.pace)+(cruise-(a.airspeed??s.pace))*(1-exp(-dt*1.7)));
 if(landing)a.airspeed*=clamp(.27+a.alt/s.size*.48,.28,1);
 const dz=clamp(climb,-dt*s.pace*(landing?.42:.29),dt*s.pace*.21);
 a.alt=max(.015,a.alt+dz);
 const pitch=clamp(atan2(dz,max(.001,a.airspeed*dt)),-.65,.48);
 a.pitch=(a.pitch||0)+(pitch-(a.pitch||0))*(1-exp(-dt*5));
 a.flight=stroke&&!floating?'flap':'glide';
 a.action=floating?'flotación':feeding&&storm?'pataleo':activity==='explorar'?(stroke?'aleteo':'planeo'):activity;
 let east=wx*(floating?.035:1)+sin(a.heading)*a.airspeed;
 let north=wy*(floating?.035:1)+cos(a.heading)*a.airspeed;
 if(!floating&&hypot(east,north)<s.pace*.18){
   // A matching headwind would stall ground travel. Slip to the side
   // and bank away, preserving the actual wind term.
   const slip=side*s.pace*.38;
   east+=slip*cos(a.heading);north-=slip*sin(a.heading);
   a.turn=side;a.flight='flap';
 }
 if(!floating){
   // Filter gusts in world space, including the heading wrap at north.
   const k=1-exp(-dt*4.5);
   if(!takeoff&&Number.isFinite(a.vEast)){
     east=a.vEast+(east-a.vEast)*k;north=a.vNorth+(north-a.vNorth)*k;
   }
   const floor=s.pace*(landing?.12:.21),forward=east*sin(a.heading)+north*cos(a.heading);
   if(hypot(east,north)<floor){
     east+=(floor-forward)*sin(a.heading);north+=(floor-forward)*cos(a.heading);
   }
   a.vEast=east;a.vNorth=north;
 }
 a.speed=hypot(east,north);
 return [east*dt,north*dt];
}
