import {footSpace} from './footing.js';
import {makeRabbit} from './rabbit.js';
import {behavior} from './bounds.js';
import {buildMoth,boxes,dressLeg,varieties} from './model.js';
import {legs,plus,minus,rotate} from './steps.js';
import {habits,clean,idleUniforms} from './habits.js';

const modes={sleep:7,groom:6,graze:4,scratch:3};
export function poseState(a){
  const mode=modes[a.mode]||0,t=a.time;
  const idle=habits(mode,t);
  const habit=idleUniforms(idle);
  if(a.mode==='nectar')habit[0]=-.35*(1+.12*Math.sin(4*t))*(1-a.air);
  if(!a.rabbit&&a.stroking>0){
    const weight=Math.min(1,a.stroking,(3-a.stroking)*3);
    habit[0]+=weight*(.22+.14*Math.sin(3*a.clock));
    habit[1]+=weight*.16*Math.sin(a.clock*2.4);
  }
  const breath=.24*Math.sin(a.clock*2.6)-idle.sleep*3.85-a.air*1.72*Math.sin(a.clock*4.4-.65);
  return {mode,t,idle,habit,breath};
}
export function animate(a,rig){
  const {mode,t,idle,breath}=poseState(a);
  if(a.rabbit){
    const motion=behavior(5,mode?t:a.clock,{phase:a.phase,action:mode,
      leap:a.leap,speed:mode?0:a.speed,spine:{links:a.links}});
    motion.collar=!!a.bonded;
    if(a.stroking>0){
      const p=Math.min(1,a.stroking);
      motion.head[1]-=p*(1.45+.55*Math.sin(a.clock*3.2));
      motion.head[0]+=p*Math.sin(a.clock*2)*.8;
    }
    if(a.snack>0){
      const lift=Math.max(0,Math.min(1,(t-1.08)/1.12));
      motion.head[1]+=motion.eat*lift*lift*(3-2*lift)*7;
    }
    const creature=makeRabbit(a.variant,a.clock,motion);
    rig.crown=creature.face(0,10.8,0);
    rig.bite=creature.face(motion.chewing*Math.sin(motion.gnaw)*.36,-4.65,13);
    return creature.model;
  }
  const body=[0,13,16*a.phase],cast=(p,v,max)=>{
    if(v[1]>=0)return;
    const d=-p[1]/v[1];
    if(d>=0&&d<=max)return {point:plus(p,v,d),n:[0,1,0]};
  };
  const space=a.gait?footSpace(a,rig):null;
  if(!space&&rig.anchor){rig.legs=null;rig.anchor=null}
  rig.legs??=legs();
  const dt=Math.min(.35,a.clock-(rig.last??a.clock-.033));
  rig.last=a.clock;
  const pitch=space?a.mountedPitch||0:0;
  if(space)body.fill(0);
  const feet=rig.legs(dt,plus(body,rotate([0,breath,0],pitch)),pitch,
    a.air<.07?(space?.cast??cast):null,a.clock,idle.sleep,space?.rebase);
  clean(feet,body,idle);
  const g=boxes();
  for(const f of feet) dressLeg(g,minus(f.hip,body),minus(f.knee,body),minus(f.foot,body),f.n,varieties[a.variant].palette);
  return new Float32Array(g.data);
}
// Omit only subpixel fur at long range. Body, ears, eyes, paws and both
// pairs of wings retain the original topology at every distance.
export function sortDetail(data){
  let n=0;
  const packed=new Float32Array(data.length);
  for(let i=0;i<data.length;i+=16){
    const part=data[i+15];
    if(part===3||part===7)continue;
    packed.set(data.subarray(i,i+16),n);n+=16;
  }
  const core=n/16;
  for(let i=0;i<data.length;i+=16){
    const part=data[i+15];
    if(part!==3&&part!==7)continue;
    packed.set(data.subarray(i,i+16),n);n+=16;
  }
  return {data:packed,core};
}
export function poseJob(a,rig){
  const result=sortDetail(animate(a,rig));
  if(a.rabbit){result.bite=rig.bite;result.crown=rig.crown}
  if(a.body)result.body=sortDetail(buildMoth(a.variant));
  return result;
}
