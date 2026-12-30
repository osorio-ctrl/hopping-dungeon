import {Steering} from '../moth/steering.js';
import {whip,propulsive} from './wave.js';
// Per-animal state; the solver has no shared playhead or clips.
const {min,max,sin,cos,exp,PI,abs}=Math;
const limit=(x,a,b)=>max(a,min(x,b));

// Pull the spine through water in the animal's moving frame. As on
// Leviatham the guiding path and the propulsive wave are separate:
// each link trails the previous one, then gets its local swimming bend.
function swimSpine(q,a,rig,h,flow,colony,attack){
 const n=rig.joints.findLastIndex(j=>j.name==='spine')+1;
 const chain=q.chain??={course:new Float64Array(n),incline:new Float64Array(n),
   roll:new Float64Array(n),yaw:new Float64Array(n),pitch:new Float64Array(n),
   points:new Float64Array(3*n),heading:a.heading??0,slope:a.pitch||0};
 const {course,incline,roll,yaw,pitch,points}=chain;
 const e=min(1.35,q.effort),f=q.beat;
 const steps=Math.ceil(h*120),dt=steps?h/steps:0;
 const heading=a.heading??0,slope=a.pitch||0;
 const diff=heading-chain.heading;
 // On the globe use the actual turn since the previous frame. The
 // stationary inspection view supplies a turn command instead.
 const turn=a.heading==null?q.bank*1.55:limit(Math.atan2(sin(diff),cos(diff))/max(h,1e-6),-2.6,2.6);
 const climb=limit((slope-chain.slope)/max(h,1e-6),-2,2);
 if(h){chain.heading=heading;chain.slope=slope}
 const ds=rig.joints[0].y-rig.joints[1].y;
 const follow=1-exp(-dt*(.21+.46*e)/ds);
 for(let k=0;k<steps;k++){
   roll[0]+=(.24*q.bank+.08*flow-roll[0])*(1-exp(-dt*9));
   for(let i=1;i<n;i++){
     course[i]=limit(course[i]+turn*dt+(course[i-1]-course[i])*follow,-1.05,1.05);
     incline[i]=limit(incline[i]-climb*dt+(incline[i-1]-incline[i])*follow,-.64,.64);
     roll[i]+=(roll[i-1]-roll[i])*follow;
   }
 }
 const head=rig.joints[0];
 points[0]=head.x;points[1]=head.y;points[2]=head.z;
 for(let i=0;i<n;i++){
   const u=i/(n-1),phase=f-u*PI*3.12;
   const drive=colony?.45+.19*u:(.13+.88*Math.pow(u,.78))*(.2+.87*e);
   yaw[i]=course[i]+drive*sin(phase)+.09*flow*u+whip(attack,u);
   pitch[i]=incline[i]+(colony?.38+.17*u:.012+.068*u)*sin(phase-.95)+.045*u*flow+propulsive(attack,u);
   if(!i)continue;
   // Integrate unit tangents, so faster beating never stretches the tail.
   const y=(yaw[i]+yaw[i-1])*.5,p=(pitch[i]+pitch[i-1])*.5,r=i*3;
   points[r]=points[r-3]+ds*sin(y)*cos(p);
   points[r+1]=points[r-2]-ds*cos(y)*cos(p);
   points[r+2]=points[r-1]-ds*sin(p);
 }
}

// Place rest vertices in the transported orthonormal frame of the joint.
// Columns are lateral, forward, up. The same matrix skin runs on both GPUs.
export function snakeFrame(chain,j,i,buf,base){
 const y=chain.yaw[i],p=chain.pitch[i],r=chain.roll[i]+.09*sin(y);
 const cy=cos(y),sy=sin(y),cp=cos(p),sp=sin(p),cr=cos(r),sr=sin(r);
 const n=base+12*i;
 buf[n]=cy*cr-sy*sp*sr;buf[n+1]=-sy*cp;buf[n+2]=cy*sr+sy*sp*cr;
 buf[n+4]=sy*cr+cy*sp*sr;buf[n+5]=cy*cp;buf[n+6]=sy*sr-cy*sp*cr;
 buf[n+8]=-cp*sr;buf[n+9]=sp;buf[n+10]=cp*cr;
 for(let k=0;k<3;k++){
   const m=n+4*k;
   buf[m+3]=chain.points[i*3+k]-buf[m]*j.x-buf[m+1]*j.y-buf[m+2]*j.z;
 }
}

function flight(q,a,h,s){
 const e=q.effort;
 q.steering??=new Steering(16);
 q.steering.step(h,q.bank);
 const clear=a.alt==null?1:limit((a.alt-.025)/(.42*s.size),0,1);
 const rest=!!(a.afloat||a.dry);
 const active=!rest&&(a.flight==='flap'||a.flight!=='glide'&&a.action!=='planeo');
 const power=active?clear*limit(.85+.28*(1-e)+.15*abs(q.bank)+.2*max(0,a.pitch||0),.6,1.1):0;
 q.stroke=(q.stroke??0)+(power-(q.stroke??0))*(1-exp(-h*(active?9:4)));
 q.fold??=Number(rest);
 q.fold+=(Number(rest)-q.fold)*(1-exp(-h*8));
 q.walk=(q.walk||0)+h*(a.speed||0)*2*PI/max(.11,s.size*.24);
 q.step=(q.step||0)+(min(1,(a.speed||0)/max(.12,s.size*.28))*Number(rest)-(q.step||0))*(1-exp(-h*10));
 q.twist??=new Float32Array(q.angle.length);
 q.twist[0]=q.fold*(s.habit==='tap'?.58:s.habit==='macaw'?.34:s.habit==='crest'?.24:s.parrot&&!s.grounded?.26:s.owl?.18:s.eagle?.13:0);
 q.heave=-.012*q.stroke*sin(q.beat-.65)+(a.afloat?.008*sin(q.time*2.6)*q.fold:0);
 q.probe=(q.probe||0)+((a.biting||a.action==='alimentación'?1:0)-(q.probe||0))*(1-exp(-h*9));
}

export function coastPose(s,rig,a,dt,attack){
 const n=rig.joints.length;
 const q=a.coast??={angle:new Float32Array(n),yaw:new Float32Array(n),time:a.phase||0,
   beat:a.phase||0,gape:0,effort:0,bank:0,water:a.dry?0:1,lift:0};
 const crab=s.body==='crab',bird=s.body==='penguin',fly=s.body==='bird',snake=s.body==='snake',colony=s.body==='siphon';
 const stride=bird?(a.dry?2.1:1.55):fly?s.beat??({'giant-petrel':2.2,'black-browed':2.05,fulmar:3.4,wilson:5.8}[s.id]??1.8):colony?.34:s.body==='vampire'?.83:crab?1.05:snake?1.24:s.body==='turtle'?.45:.65;
 const reach=a.openMouth||a.biting||a.action==='alimentación'||a.action==='carroñeo';
 const speed=max(0,min(1.55,((fly?a.airspeed:null)??a.speed??0)/(bird&&a.dry&&!s.chick?.42:s.pace)));
 const h=min(.2,max(0,dt)),blend=1-exp(-h*8);
 const digging=crab&&a.den&&!a.den.covered;
 const prior=q.effort;
 q.time+=h;q.effort+=(speed-q.effort)*blend;q.bank+=((a.turn||0)-q.bank)*blend;
 q.water+=((a.dry?0:1)-q.water)*blend;
 q.gape+=((reach?(a.openMouth?1:.55+.45*sin(q.time*8)):0)-q.gape)*(1-exp(-h*14));
 const e=q.effort,t=q.time,g=q.gape,w=q.water;
 // Integrate the exponential speed response independently of frame rate.
 const travel=h*speed+(prior-speed)*blend/8;
 q.beat+=2*PI*stride*(fly?.33*h+.67*travel:snake?.22*h+.78*travel:h*(crab||bird&&a.dry?e:.14+e*.86));
 if(s.habit==='hover'&&!a.dry)q.beat+=2*PI*stride*.67*(h-travel);
 const f=q.beat,flow=(a.flowX||0)*cos(a.heading||0)-(a.flowY||0)*sin(a.heading||0);
 if(snake||colony)swimSpine(q,a,rig,h,flow,colony,attack);
 if(fly)flight(q,a,h,s);
 if(s.body==='vampire'){
   const defend=Number(a.defend||a.action==='defensa'||a.action==='huida');
   q.defence=(q.defence??0)+(defend-(q.defence??0))*(1-exp(-h*5));
 }
 q.lift=bird&&a.dry?min(1,e)*s.size*(s.id==='rockhopper'?.31*max(0,sin(f)):.02*absSin(f)):0;
 if(fly&&a.dry&&(s.habit==='hop'||s.habit==='seed'))q.lift=s.size*.075*q.step*max(0,sin(q.walk));
 for(let i=0;i<n;i++){
   const j=rig.joints[i],d=j.side,k=j.phase,step=f+PI*(k+(d<0?1:0)),wave=sin(step);
   let angle=0,yaw=0;
   const scoop=digging?t*10+(d<0?PI:0):0;
   switch(j.name){
     case 'root':
       if(bird)angle=-PI*.5*w;
       else if(crab)yaw=.035*e*sin(f*2);
       else if(fly)angle=(.46*q.steering.yaws[2]+.065*flow)*(1-q.fold)+q.fold*(a.afloat?.038*sin(t*2):.045*q.step*sin(q.walk));
       else if(snake)angle=q.chain.yaw[0];
       else angle=.04*sin(t*1.7)+q.bank*.17;
       break;
     case 'bell':angle=d*(.05+.18*max(0,sin(f*2)));break;
     case 'thread':
       angle=-.12-.22*e+.2*sin(f*1.6-k*.24)+.21*flow+.44*g;
       yaw=d*.17*sin(t-k*.24);break;
     case 'ear':angle=d*(.14+.83*sin(f));yaw=d*.27*cos(f);break;
     case 'cloak':{
       const spread=.08+.17*sin(f-.32+.1*cos(k))+.12*flow+.94*q.defence+.21*g;
       angle=spread*sin(k);yaw=-spread*cos(k);break;
     }
     case 'filament':yaw=d*(.28*sin(.74*t)+.58*g+.1*flow);angle=.14*cos(t+d);break;
     case 'shank':{
       const hop=s.habit==='hop'||s.habit==='seed';
       const beat=sin(q.walk+(d<0&&!hop?PI:0));
       angle=-q.twist[0]-1.32*(1-q.fold)+q.fold*(a.afloat?-.54+.74*beat*q.step:.39*beat*q.step);
       break;
     }
     case 'toes':angle=a.afloat?.41*cos(q.walk+d):-.8*(q.angle[j.parent]+q.twist[0]);break;
     case 'fan':if(rig.tail)break;
       angle=q.fold*(s.habit==='macaw'?-.37:s.habit==='tap'?-.42:s.habit==='duck'?.04:.13)+.043*sin(t*3);
       yaw=-q.bank*.24+.05*sin(t*1.7);break;
     case 'crest':angle=(s.habit==='crest'?.16+.9*(1-max(q.step,q.effort,g)):.13)+.075*sin(3*t);break;
     case 'leg':angle=-d*.16*e*max(0,wave);yaw=d*e*.16*cos(step);break;
     case 'knee':angle=d*.21*e*cos(step);break;
     case 'arm':if(digging){angle=.48*sin(scoop)-.24;yaw=d*.32*cos(scoop);break}angle=.07*sin(t*1.7+d)+g*.21;yaw=-d*.52*g;break;
     case 'palm':if(digging){angle=.43*cos(scoop);break}angle=.12*sin(t*1.3+d)+.31*g;break;
     case 'pincer':angle=-d*(digging?.33+.29*sin(scoop):.08+.09*sin(t*2+d)+.53*g);break;
     case 'mandible':case 'oral':angle=-.58*g-.07*sin(4*t);break;
     case 'beak':angle=-(s.habit==='scoop'?.58:s.habit==='macaw'?.31:.46)*g-.016*sin(2*t);break;
     case 'jaw':angle=-(snake?.78:s.body==='angler'?.86:.4)*g-.025*(1+sin(t*2));break;
     case 'neck':if(fly){
       const tap=s.habit==='tap'&&a.action!=='picoteo',dip=s.habit==='duck'||s.habit==='scoop';
       const feed=s.habit==='hover'?.12:s.habit==='wade'?1.58+.23*sin(t*13):tap?.18+.26*sin(t*31):dip?(a.afloat?.92:1.32)+.32*sin(t*4):
         s.habit==='macaw'||s.parrot?.4+.18*sin(t*11):1.03+.48*sin(t*8);
       angle=-.82*q.twist[0]+.04*sin(t*2.2)-q.probe*feed+q.fold*(.083*q.step*cos(q.walk*2)+.08*sin(t*1.2));
       if(a.action==='recibir alimento')angle=.55*q.probe;
       if(s.family==='Palomas')angle+=q.fold*q.step*.19*sin(q.walk*2);
       if(s.owl&&a.action==='reposo diurno')angle-=.48*q.fold;
       yaw=-(1-q.fold)*.28*q.steering.yaws[0]+q.fold*(.19*sin(t*1.6)+.11*sin(t*3.4))*(1-q.probe);
       if(s.owl)yaw+=q.fold*(1-q.probe)*(a.heading==null?.65:1.33)*Math.tanh(2*sin(t*.78));
       break;
     }
     angle=.06*sin(t*1.8)-.23*g+(bird?.13*w:0);yaw=-.28*q.bank;break;
     case 'head':
       angle=.08*sin(f)+w*1.22+(a.action==='alimentar pico a pico'?-.63:a.action==='recibir alimento'?.39:0)*g;
       yaw=.14*sin(t*1.4);break;
     case 'foot':angle=s.id==='rockhopper'?.4*sin(f)*e:wave*.27*e*(1-w);break;
     case 'flipper':
       angle=bird?d*((-.08-.09*e*(1+wave))*(1-w)+(-1.03+.73*e*sin(f))*w):
         d*(.16+.76*e*sin(f)+q.bank*d*.23);
       yaw=d*.29*cos(f)*e;break;
     case 'tip':angle=d*.42*e*sin(f-.84);break;
     case 'rudder':yaw=-q.bank*.49+d*.12*sin(f-.82);break;
     // A downstroke extends the span, recovery folds the outer wing.
     // Delayed elbow, wrist and feather twist keep both tips trailing.
     case 'wing':{
       const a1=f+.14*cos(f);
       angle=-d*(.09+q.stroke*(.71*sin(a1)+.09)+.045*flow)+.072*q.bank;
       yaw=-d*(s.habit==='hover'?.64:.09)*q.stroke*cos(f);
       q.twist[i]=.12*q.stroke*cos(f);break;
     }
     case 'elbow':{
       const recovery=max(0,cos(f-.32));
       angle=d*q.stroke*(.34*recovery-.12*sin(f-.44));
       yaw=-d*q.stroke*.31*recovery;
       q.twist[i]=.1*q.stroke*cos(f-.37);break;
     }
     case 'wrist':
       angle=d*(.095+q.stroke*(.37*cos(f-.46)-.09*sin(f-.68)));
       yaw=d*q.stroke*.23*max(0,cos(f-.67));
       q.twist[i]=.16*q.stroke*cos(f-.68);break;
     case 'primaries':
       angle=d*(.05+.28*q.stroke*cos(f-.94)+.042*flow);
       yaw=-d*.14*q.stroke*cos(f-.9);
       q.twist[i]=.13*q.stroke*cos(f-1.05);break;
     case 'spine':angle=q.chain.yaw[i]-q.chain.yaw[i-1];break;
     case 'footwave':angle=(s.id==='dancer'&&a.action==='huida'?.23:.033)*sin(f*2-k*.85);yaw=.046*sin(f-k*.64)+.055*q.bank;break;
     case 'feeler':case 'cerata':angle=.14*flow+d*.16*sin(t*2-k*.65+d);break;
     case 'gill':angle=.18*sin(t*2)+.19*flow;break;
     case 'lure':angle=.34*sin(t*2.66)+.26*g;yaw=.24*sin(t*1.8);break;
     case 'ray':angle=d*.125*sin(t*2.2-k*.31)+flow*.06;break;
     case 'fin':angle=d*.38*sin(f*2);break;
     case 'tail':
       if(fly){yaw=.36*q.steering.yaws[6]*(1-q.fold);angle=.08*sin(f-.8)*q.stroke}
       else angle=(.17+.3*e)*sin(f)-.42*q.bank;
       break;
   }
   if(fly&&d&&['wing','elbow','wrist','primaries'].includes(j.name)){
     angle*=1-q.fold;yaw*=1-q.fold;q.twist[i]*=1-q.fold;
   }
   q.angle[i]=angle;q.yaw[i]=yaw;
 }
 return q;
}
const absSin=x=>Math.abs(Math.sin(x));
