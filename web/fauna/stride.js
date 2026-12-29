// Per-animal state; the solver has no shared playhead or clips.
const {min,max,sin,cos,exp,PI}=Math;
export function coastPose(s,rig,a,dt){
 const n=rig.joints.length;
 const q=a.coast??={angle:new Float32Array(n),yaw:new Float32Array(n),time:a.phase||0,
   beat:a.phase||0,gape:0,effort:0,bank:0,water:a.dry?0:1,lift:0};
 const crab=s.body==='crab',bird=s.body==='penguin',fly=s.body==='bird',snake=s.body==='snake';
 const stride=bird?(a.dry?2.1:1.55):fly?.53:crab?1.05:snake?1.45:s.body==='turtle'?.45:.65;
 const reach=a.openMouth||a.biting||a.action==='alimentación'||a.action==='carroñeo';
 const speed=max(0,min(1.55,(a.speed||0)/(bird&&a.dry&&!s.chick?.42:s.pace)));
 const h=min(.2,max(0,dt)),blend=1-exp(-h*8);
 q.time+=h;q.effort+=(speed-q.effort)*blend;q.bank+=((a.turn||0)-q.bank)*blend;
 q.water+=((a.dry?0:1)-q.water)*blend;
 q.gape+=((reach?(a.openMouth?1:.55+.45*sin(q.time*8)):0)-q.gape)*(1-exp(-h*14));
 const e=q.effort,t=q.time,g=q.gape,w=q.water;
 q.beat+=h*2*PI*stride*(crab||bird&&a.dry?e:.14+e*.86);
 const f=q.beat,flow=(a.flowX||0)*cos(a.heading||0)-(a.flowY||0)*sin(a.heading||0);
 q.lift=bird&&a.dry?min(1,e)*s.size*(s.id==='rockhopper'?.31*max(0,sin(f)):.02*absSin(f)):0;
 for(let i=0;i<n;i++){
   const j=rig.joints[i],d=j.side,k=j.phase,step=f+PI*(k+(d<0?1:0)),wave=sin(step);
   let angle=0,yaw=0;
   switch(j.name){
     case 'root':
       if(bird)angle=-PI*.5*w;
       else if(crab)yaw=.035*e*sin(f*2);
       else if(fly)angle=.38*q.bank+.08*flow;
       else angle=.04*sin(t*1.7)+q.bank*.17;
       break;
     case 'leg':angle=-d*.16*e*max(0,wave);yaw=d*e*.16*cos(step);break;
     case 'knee':angle=d*.21*e*cos(step);break;
     case 'arm':angle=.07*sin(t*1.7+d)+g*.21;yaw=-d*.52*g;break;
     case 'palm':angle=.12*sin(t*1.3+d)+.31*g;break;
     case 'pincer':angle=-d*(.08+.09*sin(t*2+d)+.53*g);break;
     case 'mandible':case 'oral':angle=-.58*g-.07*sin(4*t);break;
     case 'beak':angle=-.46*g-.016*sin(2*t);break;
     case 'jaw':angle=-(snake?.78:s.body==='angler'?.86:.4)*g-.025*(1+sin(t*2));break;
     case 'neck':angle=.06*sin(t*1.8)-.23*g+(bird?.13*w:0);yaw=-.28*q.bank;break;
     case 'head':angle=.08*sin(f)+w*1.22; yaw=.14*sin(t*1.4);break;
     case 'foot':angle=s.id==='rockhopper'?.4*sin(f)*e:wave*.27*e*(1-w);break;
     case 'flipper':
       angle=bird?d*((-.08-.09*e*(1+wave))*(1-w)+(-1.03+.73*e*sin(f))*w):
         d*(.16+.76*e*sin(f)+q.bank*d*.23);
       yaw=d*.29*cos(f)*e;break;
     case 'tip':angle=d*.42*e*sin(f-.84);break;
     case 'rudder':yaw=-q.bank*.49+d*.12*sin(f-.82);break;
     case 'wing':angle=d*(.08+.07*sin(f)+.11*flow+.51*max(0,1-e)*sin(f*4));break;
     case 'wrist':angle=d*.13*sin(f-.57);break;
     case 'spine':angle=(.08+.22*min(1,e))*sin(f-k*.65)+q.bank*.084;break;
     case 'footwave':angle=(s.id==='dancer'&&a.action==='huida'?.23:.033)*sin(f*2-k*.85);yaw=.046*sin(f-k*.64)+.055*q.bank;break;
     case 'feeler':case 'cerata':angle=.14*flow+d*.16*sin(t*2-k*.65+d);break;
     case 'gill':angle=.18*sin(t*2)+.19*flow;break;
     case 'lure':angle=.34*sin(t*2.66)+.26*g;yaw=.24*sin(t*1.8);break;
     case 'ray':angle=d*.125*sin(t*2.2-k*.31)+flow*.06;break;
     case 'fin':angle=d*.38*sin(f*2);break;
     case 'tail':angle=(.17+.3*e)*sin(f)-.42*q.bank;break;
   }
   q.angle[i]=angle;q.yaw[i]=yaw;
 }
 return q;
}
const absSin=x=>Math.abs(Math.sin(x));
