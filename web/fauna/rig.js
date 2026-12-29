import {unpackReef,softPose,softTransform} from './soft.js';
import {marineRig,driveMarine} from './marine.js';
import {clamp} from '../world.js';
export const bones=76;
const sat=t=>clamp(t,0,1);
const ramp=(v,c,r)=>sat(.5+(v-c)/(2*r));
// Fractions measured from muzzle to tail, and sole to crown. Shoulder, hip,
// elbow/stifle height, base of neck and tail. Long tails are not hind legs.
const landmarks={
 'chamois':[.39,.82,.49,.32,.92],'mouflon':[.39,.85,.5,.31,.92],
 'fallow-deer':[.42,.88,.38,.32,.97],'red-deer-hind':[.39,.83,.51,.3,.93],
 'roe-deer':[.38,.82,.48,.31,.91],'white-tailed-deer-buck':[.4,.85,.42,.31,.91],
 'red-fox':[.31,.69,.46,.23,.76],'gray-wolf':[.32,.71,.49,.26,.8],
 'wild-coyote':[.34,.73,.48,.25,.81],'maned-wolf':[.32,.67,.52,.25,.75],
 'wild-boar':[.4,.8,.46,.27,.92],'european-badger':[.37,.76,.34,.25,.81],
 'raccoon':[.27,.56,.4,.2,.62],'walking-brown-bear':[.42,.84,.47,.29,.96],
 'grizzly-bear':[.41,.82,.45,.31,.95],'polar-bear':[.41,.84,.44,.3,.96],
 'black-bear':[.4,.83,.43,.29,.96],'moose':[.45,.86,.46,.33,.94],
 'reindeer':[.42,.87,.36,.32,.96],'caribou':[.42,.84,.36,.31,.96],
 'mountain-goat':[.38,.78,.49,.29,.86],'african-lion':[.3,.7,.46,.23,.79],
 'african-elephant':[.4,.82,.47,.31,.91],'giraffe':[.47,.85,.37,.36,.94],
 'jaguar':[.31,.72,.41,.23,.8],'bengal-tiger':[.32,.7,.45,.24,.77],
 'mountain-lion':[.31,.7,.43,.24,.8],'snow-leopard':[.24,.66,.49,.19,.72],
 'giant-anteater':[.28,.50,.38,.24,.63],'pangolin':[.32,.57,.32,.23,.62],
 'dromedary-camel':[.49,.86,.51,.38,.94],'tapir':[.4,.81,.45,.28,.95],
 'musk-ox':[.4,.85,.29,.3,.94],'wild-yak':[.41,.85,.42,.3,.94],
 'brown-rat':[.23,.46,.32,.22,.62],'marmot':[.22,.47,.29,.2,.62],
 'red-kangaroo':[.28,.55,.39,.29,.65],'wallaby':[.28,.51,.4,.27,.57]
};
export function skeleton(s,w,l,h){
  const joints=[];
  const joint=(name,parent,x,y,z,axis=0)=>{
    joints.push({name,parent,x:x*w,y:(.5-y)*l,z:z*h,axis});
    return joints.length-1;
  };
  joint('spine',-1,0,.5,.53);
  const branch=(name,parent,y,z,axis)=>joint(name,parent,0,y,z,axis);
  let skin;
  if(['paw','hoof','hop'].includes(s.body)){
    const [fore,hind,leg,neck,tail]=landmarks[s.id]??(s.body==='hop'?[.34,.67,.36,.28,.85]:[.38,.78,.49,.28,.895]);
    branch('neck',0,neck,s.id==='giraffe'?.49:.65);
    branch('head',1,neck*.61,.79,2);
    branch('tail',0,tail,.53,2);
    for(const x of [-1,1])for(const f of [true,false]){
      const y=f?fore:hind,part=(x<0?'left':'right')+(f?'Fore':'Hind');
      const start=f&&s.id==='wallaby'?.32:0,length=leg-start;
      const shoulder=joint(part,0,x*.24,y,leg+.108);
      const knee=joint(part+'Knee',shoulder,x*.24,y+(f?.02:-.04),start+length*.62);
      joint(part+'Paw',knee,x*.24,y+(f?0:.026),start+length*.255);
    }
    skin=(x,y,z)=>{
      if(y>tail-.038&&z>.14&&z<.84||s.body==='hop'&&y>tail)return [0,3,ramp(y,tail,.052)];
      if(y<neck+.09&&(z>leg||y<fore-.135)){
        if(y<neck*.61)return [1,2,ramp(neck*.61-y,0,.06)];
        return [0,1,ramp(neck-y,0,.08)];
      }
      const mid=s.id==='snow-leopard'&&y<.45?-.24:s.id==='brown-rat'?-.15:s.id==='marmot'?-.09:0;
      const f=y<(fore+hind)/2,bone=4+(x>mid?6:0)+(f?0:3);
      if(f&&s.id==='wallaby')z=(z-.32)*leg/(leg-.32);
      const d=Math.abs(y-(f?fore:hind));
      if(z>leg+.14||d>.24)return [0,0,0];
      if(z<leg*.42)return [bone+1,bone+2,ramp(leg*.255-z,0,.07)];
      if(z<leg*.81)return [bone,bone+1,ramp(leg*.62-z,0,.075)];
      return [0,bone,ramp(leg-z,0,.116)*sat((.24-d)*10)];
    };
  }else if(s.body==='fish'||s.body==='whale'){
    const axis=s.body==='whale'?0:2;
    let parent=0;
    for(let j=0;j<5;j++)parent=branch('caudal'+j,parent,.36+j*.125,.47,axis);
    for(const x of [-1,1])joint('pectoral'+x,0,x*.12,.39,.4,1);
    skin=(x,y,z)=>{
      if(Math.abs(x)>.245&&y>.25&&y<.58&&z<.55)return [0,x<0?6:7,ramp(Math.abs(x),.29,.065)];
      const t=clamp((y-.3)*8,0,4.999);
      return [Math.floor(t),Math.ceil(t),t%1];
    };
  }else if(s.air||s.body==='fin'){
    const graft=s.body==='soar',insect=s.body==='fly';
    for(const x of [-1,1]){
      const base=joint('shoulder'+x,0,x*(graft?.27:.095),.47,graft?.59:.56,1);
      const elbow=joint('elbow'+x,base,x*(graft?1:.247),.47,.58,1);
      joint('tip'+x,elbow,x*(graft?1.75:.38),.48,.58,1);
    }
    branch('neck',0,.31,.64,2);
    branch('tail',0,.73,.46);
    skin=(x,y,z,v)=>{
      const b=x<0?1:4,d=Math.abs(x);
      if(graft&&v<=.5){
        if(y>.66)return [0,8,ramp(y,.75,.09)];
        return y<.38&&z>.56?[0,7,ramp(.38-y,0,.1)]:[0,0,0];
      }
      if(insect&&y>.59&&d<.18)return [0,8,ramp(y,.68,.08)];
      if(insect&&s.id==='honey-bee'&&z<.43)return [0,0,0];
      if(!graft&&d<.1&&y>.68)return [0,8,ramp(y,.75,.06)];
      if(!graft&&d<.12&&y<.36)return [0,7,ramp(.32-y,0,.09)];
      const t=graft?d*w:d;
      if(t>(graft?.63:.32))return [b+1,b+2,ramp(t,graft?.75:.389,.055)];
      if(t>(graft?.3:.18))return [b,b+1,ramp(t,graft?.48:.252,.055)];
      return [0,b,graft?1:ramp(t,.1,.055)];
    };
  }else if(s.body==='octopus'){
    // Soft overlapping sectors let each arm trail the mantle.
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      joint('arm'+i,0,.11*Math.sin(a),.5-.11*Math.cos(a),.47,i%2);
    }
    skin=(x,y,z)=>{
      const a=(8+Math.atan2(x,.5-y)*4/Math.PI)%8,i=Math.floor(a);
      const tip=ramp(.58-z,0,.26)*ramp(Math.hypot(x,.5-y),.105,.12);
      if(tip<.98)return [0,1+Math.round(a)%8,tip];
      return [1+i,1+(i+1)%8,a-i];
    };
  }else if(s.body==='shore'||s.body==='lobster'){
    for(const x of [-1,1]){
      for(let i=0;i<3;i++)joint('leg'+x+'-'+i,0,x*.16,.4+i*.13,.39,2);
      joint('claw'+x,0,x*.16,.32,.51,2);
    }
    skin=(x,y,z)=>{
      const leg=y<.32?3:clamp(Math.floor((y-.32)*7),0,2);
      return [0,1+(x>0?4:0)+leg,ramp(Math.abs(x),.21,.12)*(leg===3?1:ramp(.53-z,0,.27))];
    };
  }else if(s.body==='bug'){
    for(const x of [-1,1])for(let i=0;i<3;i++)joint('leg'+x+'-'+i,0,x*.19,.3+i*.21,.42,2);
    skin=(x,y,z)=>[0,1+(x>0?3:0)+clamp(Math.floor((y-.2)*5),0,2),ramp(Math.abs(x),.225,.08)*ramp(.51-z,0,.15)];
  }else skin=()=>[0,0,0];
  return {joints,skin};
}

// Each bone is a 3x4 affine matrix in rest coordinates. Multiply by its
// parent before uploading, so feet inherit knee, hip and spine motion.
function rotate(buf,base,joint,i,angle,scale=1){
  const {x,y,z,axis,parent}=joint,c=Math.cos(angle)*scale,s=Math.sin(angle)*scale;
  const xx=axis===0?scale:c,xy=axis===2?-s:0,xz=axis===1?s:0;
  const yx=-xy,yy=axis===1?scale:c,yz=axis===0?-s:0;
  const zx=-xz,zy=-yz,zz=axis===2?scale:c;
  const tx=x-xx*x-xy*y-xz*z,ty=y-yx*x-yy*y-yz*z,tz=z-zx*x-zy*y-zz*z;
  for(let k=0;k<3;k++){
    const j=base+parent*12+4*k,p=base+i*12+4*k;
    const a=parent<0?+(k===0):buf[j],b=parent<0?+(k===1):buf[j+1],d=parent<0?+(k===2):buf[j+2];
    buf[p]=a*xx+b*yx+d*zx;buf[p+1]=a*xy+b*yy+d*zy;buf[p+2]=a*xz+b*yz+d*zz;
    buf[p+3]=a*tx+b*ty+d*tz+(parent<0?0:buf[j+3]);
  }
}
// Derive each leg's lateral position and bend plane from its weighted mesh
// in the high LOD. The far mesh uses the same pivots when changing detail.
function fitLegs(rig,vertices,height){
  if(rig.joints[1]?.name!=='neck')return;
  for(let i=4;i<16;i++){
    const joint=rig.joints[i];
    let x=0,y=0,sum=0;
    for(let k=0;k<vertices.length;k+=11){
      const w=vertices[k+8]===i?1-vertices[k+10]:vertices[k+9]===i?vertices[k+10]:0;
      if(!w)continue;
      const falloff=(vertices[k+2]-joint.z)/(.13*height);
      const weight=w/(1+falloff*falloff);
      x+=vertices[k]*weight;y+=vertices[k+1]*weight;sum+=weight;
    }
    if(sum>.001){
      joint.x=x/sum;
      joint.y+=clamp(y/sum-joint.y,-height*.12,height*.12)*.78;
    }
  }
}
// Sample the extremities of each rigid segment once, in bind space.
// These points define the support plane and the gravitational lever arm.
function fitSegments(rig,vertices){
  for(const joint of rig.joints)joint.ends=[];
  for(let k=0;k<vertices.length;k+=11){
    const j=rig.joints[vertices[k+(vertices[k+10]>.5?9:8)]];
    const x=vertices[k],y=vertices[k+1],z=vertices[k+2];
    const d=(x-j.x)**2+(y-j.y)**2+(z-j.z)**2;
    if(!j.tip||j.tip.d<d)j.tip={x:x-j.x,y:y-j.y,z:z-j.z,d};
    for(let i=0;i<6;i++){
      const v=vertices[k+(i>>1)]*(i%2?1:-1);
      if(!j.ends[i]||j.ends[i].v<v)j.ends[i]={x,y,z,v};
    }
  }
}
function looseAngle(j,i,a,theta,buf,base,dt){
  const b=a.ragdoll;
  const state=a.loose[i]??={angle:theta,rate:b.spin*Math.sin(i*2.4)*.77,w:b.w};
  const tip=j.tip??{x:0,y:0,z:-.1,d:.01};
  const axis=j.axis,idx=[1,2,0][axis],other=(idx+1)%3;
  const lever=[tip.x,tip.y,tip.z],k=base+j.parent*12+8;
  const limit=j.name.includes('Knee')?1.18:j.name==='neck'?.66:.89;
  const steps=Math.ceil(dt*90);
  state.rate+=clamp(state.w-b.w,-9,9)*Math.sin(i*1.8)*.35;state.w=b.w;
  for(let n=0;n<steps;n++){
    const c=Math.cos(state.angle),s=Math.sin(state.angle);
    const x=c*lever[idx]-s*lever[other],y=s*lever[idx]+c*lever[other];
    const torque=(buf[k+idx]*y-buf[k+other]*x)/Math.max(.07,Math.sqrt(tip.d));
    const h=dt/steps;
    state.rate+=(torque*22-state.angle*14-state.rate*(b.height>.03?2.8:9))*h;
    state.angle+=state.rate*h;
    if(Math.abs(state.angle)>limit){state.angle=clamp(state.angle,-limit,limit);state.rate*=-.2;}
  }
  return theta+(state.angle-theta)*b.blend;
}

export function pose(s,rig,a,t,buf,base,dt=1/60){
  const body=a.ragdoll;
  const soft=rig.soft&&!a.dead?softPose(s,rig,a,dt):null;
  const swim=soft||(rig.marine&&!a.dead?driveMarine(s,a,dt):null);
  if(body){if(a.lastBody!==body)a.loose=[];}
  else a.loose=null;
  a.lastBody=body;
  let bottom=Infinity;
  const phase=a.phase,swing=Math.sin(phase),moving=sat(a.speed/Math.max(.1,s.size*.59));
  const air=sat(a.alt*3),idle=Math.sin(t*1.56+a.variation*21);
  const grazing=['carroñeo','alimentación','caza'].includes(a.action)&&a.speed<.16;
  const browse=a.browse??+grazing;
  const scan=Math.sin(t*.82+a.variation*41)*Math.sin(t*.37+a.variation*7);
  for(let i=0;i<rig.joints.length;i++){
    let theta=0,scale=1;
    if(a.dead&&!body){theta=i===0?1.36:0;}
    else if(swim)theta=swim.angle[i];
    else if(['paw','hoof','hop'].includes(s.body)){
      const hop=s.body==='hop',stride=hop?.36:.53;
      if(!i)theta=.014*idle+.021*swing*moving;
      else if(i===1)theta=-browse*(s.body==='hoof'?1.04:.65)+.135*idle+.08*scan-.12*Math.cos(2*phase)*moving;
      else if(i===2)theta=scan*.52*(1-.67*browse)+idle*.09-a.turn*.46;
      else if(i===3)theta=.23*Math.sin(phase*.53)+.09*idle;
      else{
        const limb=Math.floor((i-4)/3),joint=(i-4)%3,fore=limb%2===0;
        const walk=[0,1.5,1,.5][limb]*Math.PI;
        const trot=limb===0||limb===3?0:Math.PI;
        const swingPhase=phase+(hop?(fore?0:Math.PI):a.speed>s.size*1.5?trot:walk);
        const lift=Math.max(0,Math.cos(swingPhase))*moving;
        const flex=(fore?-.86:.93)*lift;
        theta=joint===0?Math.sin(swingPhase)*stride*moving-.42*flex:joint===1?flex:-.69*flex;
      }
    }else if(s.body==='fish'||s.body==='whale'){
      if(i>0&&i<6)theta=(.04+.018*i)*Math.sin(phase-i*.64)+.08*a.turn;
      if(i>=6)theta=(i===6?1:-1)*.16*idle;
    }else if(s.body==='octopus'){
      theta=i?.15*Math.sin(phase*1.45+i*1.76)+.07*Math.sin(t*2.2+i):.032*swing;
      if(!i)scale=1+.016*Math.cos(phase*2);
    }else if(s.body==='shore'||s.body==='lobster'){
      theta=!i?.014*swing:i%4===0?.12*Math.sin(phase+i):.23*moving*Math.sin(phase*2+i*2.1);
    }else if(s.body==='bug')theta=i?.33*moving*Math.sin(phase+(i%2)*Math.PI):0;
    else if(s.air||s.body==='fin'){
      if(i===0)theta=s.body==='soar'?-air*(s.id==='common-raven'?.77:.51):.048*swing;
      if(i>=1&&i<=6){
        const q=(i-1)%3;
        const beats=s.body==='fly'?1:s.body==='fin'?.65:.24+.76*ramp(Math.sin(t*.92+a.variation*24),.1,.43);
        theta=(i<4?1:-1)*([.68,.33,.23][q]*beats*Math.sin(phase-q*.68)+.052);
        if(s.body==='soar'&&q===0)scale=Math.max(.001,air);
      }else if(i===7)theta=.17*idle-.31*a.turn;
      else if(i===8)theta=.13*swing;
    }
    const j=rig.joints[i];
    if(body){
      if(i)theta=looseAngle(j,i,a,theta,buf,base,dt);
      else theta=Math.atan2(Math.sin(body.roll),Math.cos(body.roll))*body.blend;
      scale+=(1-scale)*body.blend;
    }
    rotate(buf,base,body&&!i?{...j,axis:1}:j,i,theta,scale);
    // Apply a second DOF in local space around the same pivot.
    if(swim&&swim.yaw[i]&&!body){
      const u=swim.yaw[i],c=Math.cos(u),sn=Math.sin(u);
      for(let k=base+i*12;k<base+i*12+12;k+=4){
        const x=buf[k],y=buf[k+1];
        buf[k]=x*c+y*sn;buf[k+1]=y*c-x*sn;
        buf[k+3]+=(x-buf[k])*j.x+(y-buf[k+1])*j.y;
      }
    }
    if(soft&&!body)softTransform(s,rig,a,soft,j,i,buf,base,dt);
    if((body||swim&&a.dry)&&j.ends){
      const k=base+i*12+8;
      for(const p of j.ends)bottom=Math.min(bottom,buf[k]*p.x+buf[k+1]*p.y+buf[k+2]*p.z+buf[k+3]);
    }
  }
  if(swim&&a.dry&&Number.isFinite(bottom)){
    for(let i=0;i<rig.joints.length;i++)buf[base+i*12+11]+=swim.lift/s.size-bottom;
  }
  if(body&&Number.isFinite(bottom)){
    for(let i=0;i<rig.joints.length;i++)buf[base+i*12+11]-=bottom*body.blend;
  }
}

export function decode(bytes,s){
  const view=new DataView(bytes);
  if(view.getUint32(0)===0x48445733){
    const m=unpackReef(bytes);fitSegments(m.rig,m.levels[0].vertices);return m;
  }
  const explicit=view.getUint32(0)===0x48445732;
  if(!explicit&&view.getUint32(0)!==0x48445731)throw Error('Invalid wildlife model '+s.id);
  let p=4,rig,low,high;
  const levels=[];
  for(let level=0;level<2;level++){
    const n=view.getUint16(p,true),m=view.getUint16(p+2,true);
    p+=4;
    const vertices=new Float32Array(n*11),indices=new Uint16Array(m);
    const mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<n;i++,p+=explicit?16:13){
      const k=i*11;
      for(let j=0;j<3;j++){
        const direction=j<2&&['spiny-lobster','giant-anteater'].includes(s.id)?-1:1;
        const x=vertices[k+j]=direction*view.getInt16(p+2*j,true)/16000;
        vertices[k+3+j]=direction*view.getInt8(p+6+j)/126;
        mn[j]=Math.min(mn[j],x);mx[j]=Math.max(mx[j],x);
      }
      if(explicit){
        vertices[k+8]=view.getUint8(p+13);vertices[k+9]=view.getUint8(p+14);
        vertices[k+10]=view.getUint8(p+15)/255;
      }
      vertices[k+6]=view.getUint16(p+9,true)/65535;
      vertices[k+7]=view.getUint16(p+11,true)/65535;
    }
    for(let i=0;i<m;i++,p+=2)indices[i]=view.getUint16(p,true);
    if(!level){
      low=mn;high=mx;
      const [w,l,h]=high.map((a,i)=>a-low[i]);
      rig=explicit?marineRig(s,low[2]):skeleton(s,s.body==='soar'?.37:w,l,h);
    }
    for(let k=0;k<vertices.length;k+=11){
      vertices[k+2]-=low[2];
      if(explicit)continue;
      const [a,b,w]=rig.skin(vertices[k]/(s.body==='soar'?.37:high[0]-low[0]),(high[1]-vertices[k+1])/(high[1]-low[1]),
        vertices[k+2]/(high[2]-low[2]),vertices[k+7]);
      vertices[k+8]=a;vertices[k+9]=b;vertices[k+10]=w;
    }
    if(!level){fitLegs(rig,vertices,high[2]-low[2]);fitSegments(rig,vertices);}
    levels.push({vertices,indices});
  }
  return {levels,rig,height:high[2]-low[2],texture:new Uint8Array(bytes,p)};
}
