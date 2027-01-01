import {errantGlb} from '../mage/errant.js';
import {W,H,paint,expression} from '../mage/face.js';
import {pose} from '../mage/procedural.js';
import {decode} from '../mage/skin.js';
import {wardrobe,textile,gestures,steer,tone} from './program.js';

export function clone(source,c){
  return errantGlb(source,false,{...wardrobe(c),textile});
}
export function surfaces(bytes,rig){
  const {data,offset}=rig;
  const view=i=>{
    const a=data.accessors[i],b=data.bufferViews[a.bufferView];
    const T=({5126:Float32Array,5123:Uint16Array,5121:Uint8Array,5125:Uint32Array})[a.componentType];
    return new T(bytes.buffer,bytes.byteOffset+offset+b.byteOffset,b.byteLength/T.BYTES_PER_ELEMENT);
  };
  return data.meshes.slice(1).map(m=>{
    const p=m.primitives[0];
    return {indices:view(p.indices),attrs:['POSITION','COLOR_0','JOINTS_0','WEIGHTS_0'].map(k=>view(p.attributes[k]))};
  });
}

// Recolour the exact pixels emitted by the Errante painter, keeping its lids,
// highlights, pupil shape and mouth. Each actor has its own blink clock.
function portrait(c){
  const {palette,eye}=wardrobe(c),skin=palette.face;
  const pixels=new Uint8Array(W*H*4),animate=expression();
  const map=new Map([[0xffedd7,skin],[0xf7d9bf,tone(skin,.91)],[0xf6ddc4,tone(skin,.94)],
    [0xffcfaf,tone(skin,.88)],[0xffdfc6,tone(skin,.95)],[0x754838,palette.flax],
    [0x583323,tone(eye,.52)],[0x76432c,tone(eye,.76)],[0x9e5931,eye],
    [0xbc7439,tone(eye,1.24)],[0xe7a453,tone(eye,1.61)]]);
  for(let k=0;k<c.phase*6;k++)animate(.1);
  return (dt,eyes,j)=>{
    const face=animate(dt,{look:eyes,closed:j[6]>.5,mood:'joy',strength:j[5]});
    paint({...face,air:face.air+j[4]},pixels);
    for(let i=0;i<pixels.length;i+=4){
      const color=map.get(pixels[i]*65536+pixels[i+1]*256+pixels[i+2]);
      if(color!=null){pixels[i]=color>>16;pixels[i+1]=color>>8;pixels[i+2]=color}
    }
    return pixels;
  };
}
export function actor(bytes,c){
  const rig=decode(bytes),draw=portrait(c);
  // Use the original bind translations. No sampled idle or locomotion clips.
  rig.sample=()=>{
    for(const [i,b] of rig.bones.entries()){
      b.local.set([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
      b.local.set(rig.data.nodes[i].translation,12);
    }
  };
  const step=pose(null,null,rig);
  let clock=c.phase,yaw=0,rate=0,speed=0,lastFace=-1,pixels;
  const j=new Float32Array(8);
  const body={citizenPose(m,twist){
    twist(m[3],0,j[0]);twist(m[4],0,j[1]);
    twist(m[3],1,j[7]);twist(m[1],1,-j[7]*.6);
    for(const [i,a] of [[11,j[3]],[23,j[2]]]){
      twist(m[i],0,-a*.68);twist(m[i+1],0,-a*.56);
      twist(m[i],2,(i===11?1:-1)*a*.16);
    }
    // A pivot has a weighted supporting leg and a free replanting foot.
    for(const i of [7,19]){
      const sign=i===7?1:-1;
      const lift=Math.max(0,sign*Math.sin(clock*10))*Math.abs(j[7]);
      twist(m[i],1,j[7]*sign);twist(m[i],0,-lift);
      twist(m[i+1],0,lift*1.7);twist(m[i+2],0,-lift*.7);
    }
  }};
  return {rig,c,tick(dt,activity,goal,travel,wind=0,look=null){
    dt=Math.min(.06,dt);clock+=dt;
    const next=steer(yaw,rate,goal,dt);
    yaw=next[0];rate=next[1];
    speed+=(travel-speed)*(1-Math.exp(-dt*10));
    const gait=speed>.09?'Walk':'Idle';
    const target=gestures(activity,c.role,c.age,clock,rate,gait==='Walk');
    for(let k=0;k<j.length;k++)j[k]+=(target[k]-j[k])*(1-Math.exp(-dt*(k===4?24:9)));
    const focus={lon:0,lat:0,range:9,bearing:yaw,lookAt:look??{x:next[2]+.17*Math.sin(clock*1.7),y:.08*Math.sin(clock)}};
    Object.assign(body,{speed:speed/c.height,action:gait,direction:yaw,vy:0,lift:0});
    const report=step(gait,clock/rig.clips.Idle.duration%1,dt,focus,Math.PI/2-yaw,0,()=>0,{u:wind,v:0},null,body);
    if(clock-lastFace>=1/24||!pixels){pixels=draw(Math.min(.12,clock-lastFace),report.eyes,j);lastFace=clock}
    return {yaw,skin:rig.palette(),pixels,sleep:j[6],faceTime:lastFace};
  }};
}
