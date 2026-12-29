import {prepare,flex,targetOf} from './reach.js';
import {crabLegs} from './crab.js';
import {motion,attackAngle,attackBody,toRestSpace} from './attacks.js';
import {followTail} from './tail.js';
import {coastModel} from './voxel.js';
import {coastPose,snakeFrame} from './stride.js';
import {unpackReef,softPose,softTransform} from './soft.js';
import {marineRig,driveMarine} from './marine.js';
import {clamp} from '../world.js';
export const bones=76;
// Only vegetation and fungi have a static, unweighted HDW1 mesh.
function fixedRig(){
  return {joints:[{name:'root',parent:-1,x:0,y:0,z:0,axis:0}]};
}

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
  const limit=.89;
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

// Gather the four overlapping feather sections onto the flank. Apply after
// forward kinematics so that wrist transforms never accumulate the tuck.
// The shoulder stays fixed while projected span shortens and chord turns up.
function tuck(rig,q,buf,base){
  for(let i=1;i<rig.joints.length;i++){
    const j=rig.joints[i];
    if(j.name!=='wing')continue;
    const d=j.side,f=q.fold;
    const length=Math.min(.81,Math.abs(j.x)*5.8);
    for(let row=0;row<3;row++){
      const b=base+4*row,x=buf[b],y=buf[b+1],z=buf[b+2];
      const longWing=Math.abs(j.x)<.06;
      const u=-d*y*length+(longWing?.084*d*z:0),v=z*(longWing?.51:.63),w=-d*x;
      const origin=buf[b+3]+(x-u)*j.x+(y-v)*j.y+(z-w)*j.z+f*(d*x*.016-z*.017);
      for(let k=i;k<i+4;k++){
        const p=b+k*12;
        buf[p]+=(u-buf[p])*f;buf[p+1]+=(v-buf[p+1])*f;
        buf[p+2]+=(w-buf[p+2])*f;buf[p+3]+=(origin-buf[p+3])*f;
      }
    }
  }
}

export function pose(s,rig,a,t,buf,base,dt=1/60){
  const attack=!a.dead&&!a.ragdoll&&motion(a.attack);
  const body=a.ragdoll;
  const soft=rig.soft&&!a.dead?softPose(s,rig,a,dt):null;
  const swim=rig.coast&&!a.dead?coastPose(s,rig,a,dt,attack):soft||(rig.marine&&!a.dead?driveMarine(s,a,dt):null);
  if(body){if(a.lastBody!==body)a.loose=[];}
  else a.loose=null;
  a.lastBody=body;
  const bends=prepare(rig),aim=toRestSpace(s,rig,attack,targetOf(a,attack));
  let bottom=Infinity;
  for(let i=0;i<rig.joints.length;i++){
    let theta=0,scale=1;
    if(a.dead&&!body){theta=i===0?1.36:0;}
    else if(swim)theta=swim.angle[i];
    const j=rig.joints[i];
    if(attack)theta+=attackAngle(s,j,attack);
    if(body){
      if(i)theta=looseAngle(j,i,a,theta,buf,base,dt);
      else theta=Math.atan2(Math.sin(body.roll),Math.cos(body.roll))*body.blend;
      scale+=(1-scale)*body.blend;
    }
    if(swim?.chain&&!body&&i<swim.chain.yaw.length){
      snakeFrame(swim.chain,j,i,buf,base);
      continue;
    }
    if(bends[i]&&!bends[i].tail&&!body&&swim&&
       !(j.name==='cloak'&&!bends[i].level&&!attack)){
      theta=0;
      if(swim.yaw)swim.yaw[i]=0;
    }
    rotate(buf,base,body&&!i?{...j,axis:1}:j,i,theta,scale);
    if(!body&&swim?.heave&&!i)buf[base+11]+=swim.heave;
    if(!body&&swim?.twist?.[i]){
      // Pitch the aerofoil about the local span without moving the pivot.
      const u=swim.twist[i],c=Math.cos(u),sn=Math.sin(u);
      for(let k=base+i*12;k<base+i*12+12;k+=4){
        const y=buf[k+1],z=buf[k+2];
        buf[k+1]=y*c+z*sn;buf[k+2]=z*c-y*sn;
        buf[k+3]+=(y-buf[k+1])*j.y+(z-buf[k+2])*j.z;
      }
    }
    // Apply a second DOF in local space around the same pivot.
    if(swim&&swim.yaw[i]&&!body){
      const u=swim.yaw[i],c=Math.cos(u),sn=Math.sin(u);
      for(let k=base+i*12;k<base+i*12+12;k+=4){
        const x=buf[k],y=buf[k+1];
        buf[k]=x*c+y*sn;buf[k+1]=y*c-x*sn;
        buf[k+3]+=(x-buf[k])*j.x+(y-buf[k+1])*j.y;
      }
    }
    if(s.body==='penguin'&&attack?.index&&j.name==='flipper'&&attack.side===j.side){
      const a=1.65*attack.hit-.51*attack.load,c=Math.cos(a),sn=Math.sin(a);
      for(let r=base+12*i;r<base+12*i+12;r+=4){
        const y=buf[r+1],z=buf[r+2];
        buf[r+1]=y*c+z*sn;buf[r+2]=z*c-y*sn;
        buf[r+3]+=(y-buf[r+1])*j.y+(z-buf[r+2])*j.z;
      }
    }
    if(soft&&!body)softTransform(s,rig,a,soft,j,i,buf,base,dt,attack,bends[i],aim);
    if(swim&&!body&&bends[i]&&s.body!=='jelly')flex(j,i,buf,base,bends[i],a,attack,aim,dt,s);
    if((body||swim&&a.dry&&(s.body!=='bird'||j.name==='toes'))&&j.ends){
      const k=base+i*12+8;
      for(const p of j.ends)bottom=Math.min(bottom,buf[k]*p.x+buf[k+1]*p.y+buf[k+2]*p.z+buf[k+3]);
    }
  }
  if(rig.tail&&swim&&!body)followTail(rig,swim,a,clamp(dt,0,.2),buf,base,bottom);
  else if(rig.tail&&a.coast)a.coast.trail=null;
  if(!body&&swim?.fold)tuck(rig,swim,buf,base);
  if(attack)attackBody(s,rig,attack,buf,base);
  if(attack&&a.dry&&s.body==='penguin'&&!body){
    let sole=Infinity;
    rig.joints.forEach((j,i)=>{
      if(j.name!=='foot'&&j.name!=='toes')return;
      const k=base+i*12+8;
      for(const p of j.ends||[])sole=Math.min(sole,buf[k]*p.x+buf[k+1]*p.y+buf[k+2]*p.z+buf[k+3]);
    });
    if(Number.isFinite(sole))bottom=sole;
  }
  if(s.body==='crab'&&!body&&!a.dead){crabLegs(rig,a,dt,buf,base);return}
  if(swim&&a.dry&&Number.isFinite(bottom)){
    for(let i=0;i<rig.joints.length;i++)buf[base+i*12+11]+=swim.lift/s.size-bottom;
  }
  if(body&&Number.isFinite(bottom)){
    for(let i=0;i<rig.joints.length;i++)buf[base+i*12+11]-=bottom*body.blend;
  }
}

export function decode(bytes,s){
  if(s.procedural){
    const m=coastModel(s);fitSegments(m.rig,m.levels[0].vertices);return m;
  }
  const view=new DataView(bytes);
  if(view.getUint32(0)===0x48445733){
    const m=unpackReef(bytes);fitSegments(m.rig,m.levels[0].vertices);return m;
  }
  const explicit=view.getUint32(0)===0x48445732;
  if(!explicit&&(view.getUint32(0)!==0x48445731||!['fixed','fungus'].includes(s.body)))throw Error('Invalid wildlife model '+s.id);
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
        const x=vertices[k+j]=view.getInt16(p+2*j,true)/16000;
        vertices[k+3+j]=view.getInt8(p+6+j)/126;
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
      rig=explicit?marineRig(s,low[2]):fixedRig();
    }
    for(let k=0;k<vertices.length;k+=11){
      vertices[k+2]-=low[2];
    }
    if(!level){fitSegments(rig,vertices);}
    levels.push({vertices,indices});
  }
  return {levels,rig,height:high[2]-low[2],texture:new Uint8Array(bytes,p)};
}
