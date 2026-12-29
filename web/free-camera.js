import {clamp,MIN,MAX} from './world.js';
import {destination} from './terrain/terrain-stream.js';

const rad=Math.PI/180,limit=89.95*rad;
const $=id=>document.getElementById(id);
export function look(pose,yaw,pitch){
  // Unbounded yaw avoids a discontinuity at north. Never cross the pole of
  // the local up vector, where heading would flip by 180 degrees.
  pose.heading+=yaw;
  pose.pitch=clamp(pose.pitch+pitch,-limit,limit);
}
export function fly(pose,forward,right,up,dt,boost,dolly=0){
  const speed=Math.max(7,pose.clearance*.65)*(boost?4:1);
  const step=speed*dt/Math.max(1,Math.hypot(forward,right,up));
  const advance=forward*step+dolly*Math.max(8,pose.clearance);
  const along=advance*Math.cos(pose.pitch),across=right*step;
  const distance=Math.hypot(along,across);
  if(distance||up||dolly)delete pose.initialAGL;
  if(distance){
    const heading=pose.heading+Math.atan2(across,along);
    [pose.lon,pose.lat]=destination(pose.lon,pose.lat,heading,distance);
    pose.lat=clamp(pose.lat,-89.99999,89.99999);
  }
  pose.altitude+=advance*Math.sin(pose.pitch)+up*step;
}
export function constrain(pose,height,waterDepth=0){
  if(Number.isFinite(height))pose.floor=Math.max(0,height);
  // Keep the original waterline for terrain, fauna and weather. Only the
  // eye collision plane descends to the bathymetric floor in confirmed water.
  if(Number.isFinite(height))pose.waterDepth=Math.max(0,waterDepth);
  const depth=pose.waterDepth||0;
  pose.altitude=clamp(pose.altitude,pose.floor-depth+(depth?.48:1.65),MAX);
  pose.immersion=depth?Math.max(0,pose.floor-pose.altitude):0;
  // Ocean depth must not accelerate flight, wheel movement or terrain LOD.
  pose.clearance=Math.max(0,pose.altitude-pose.floor);
  pose.range=clamp(pose.clearance,MIN,MAX);
}
export function compass(heading){
  const deg=(Math.round(heading/rad)%360+360)%360;
  return ['N','NE','E','SE','S','SO','O','NO'][Math.round(deg/45)%8]+' '+String(deg).padStart(3,'0')+'°';
}

export function freeCamera(C,camera,state,axis,stop,sky){
  const button=$('freeCamera'),stick=$('flightStick'),knob=stick.firstElementChild;
  const point=new C.Cartesian3();
  let stickID,x=0,y=0,dolly=0;
  const lift=new Map();
  function release(){
    x=y=0;stickID=undefined;knob.style.transform='';
  }
  function stopInput(){
    release();lift.clear();dolly=0;
    for(const el of [$('rise'),$('descend')])el.classList.remove('held');
  }
  function toggle(on){
    if(on===!!state.free||button.disabled)return;
    stop();stopInput();sky.reset();
    if(on){
      // Detach at the current eye, not at the character's feet.
      const eye=camera.positionCartographic;
      // The right axis keeps its bearing even when looking straight up,
      // where Cesium's heading getter switches to the camera's up vector.
      const right=camera.rightWC,a=eye.longitude,b=eye.latitude;
      const east=right.y*Math.cos(a)-right.x*Math.sin(a);
      const north=right.z*Math.cos(b)-Math.sin(b)*(right.x*Math.cos(a)+right.y*Math.sin(a));
      const pose={lon:a/rad,lat:b/rad,altitude:eye.height,
        heading:Math.atan2(-north,east),pitch:camera.pitch,floor:0};
      look(pose,0,0);
      pose.clearance=Math.max(0,eye.height);pose.range=clamp(pose.clearance,MIN,MAX);
      camera.lookAtTransform(C.Matrix4.IDENTITY);
      state.free=pose;
    }else delete state.free;
    document.body.classList.toggle('flying',on);
    button.setAttribute('aria-pressed',String(on));
    button.title=on?'Volver al Errante (F)':'Cámara libre · DEV';
    button.setAttribute('aria-label',button.title);
    button.querySelector('span').textContent=on?'Errante':'Libre · DEV';
  }
  button.onclick=()=>toggle(!state.free);
  function turn(yaw,pitch){
    if(!state.free)return;
    sky.reset();
    look(state.free,yaw,pitch);
  }
  $('level').onclick=()=>{if(state.free)turn(0,-state.free.pitch);};
  function steer(e){
    if(e.pointerId!==stickID)return;
    const rect=stick.getBoundingClientRect();
    const dx=e.clientX-rect.left-rect.width/2,dy=e.clientY-rect.top-rect.height/2;
    const radius=rect.width*.32,distance=Math.hypot(dx,dy);
    const r=Math.max(radius,distance);
    const strength=clamp((distance/radius-.08)/.92,0,1)**1.5;
    x=dx/Math.max(1,distance)*strength;y=-dy/Math.max(1,distance)*strength;
    knob.style.transform='translate('+dx/r*radius+'px,'+dy/r*radius+'px)';
  }
  stick.onpointerdown=e=>{
    if(stickID!==undefined)return;
    stickID=e.pointerId;stick.setPointerCapture(stickID);steer(e);
  };
  stick.onpointermove=steer;
  stick.onpointercancel=stick.onpointerup=stick.onlostpointercapture=e=>{
    if(e.pointerId===stickID)release();
  };
  for(const [id,dir] of [['rise',1],['descend',-1]]){
    const el=$(id);
    function nudge(){
      if(state.free){
        delete state.free.initialAGL;
        state.free.altitude+=dir*Math.max(1,state.free.clearance*.12);
      }
    }
    el.onpointerdown=e=>{
      el.setPointerCapture(e.pointerId);
      lift.set(e.pointerId,{dir,stepped:false});el.classList.add('held');
    };
    el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{
      // A quick tap can begin and end between two rendered frames.
      if(e.type==='pointerup'&&lift.get(e.pointerId)?.stepped===false)nudge();
      lift.delete(e.pointerId);el.classList.remove('held');
    };
    el.onclick=e=>{if(!e.detail)nudge();};
  }
  function step(dt,boost){
    const p=state.free;
    const yaw=axis('arrowright','arrowleft'),pitch=axis('arrowup','arrowdown');
    if(yaw||pitch)turn(yaw*dt*1.85,pitch*dt*1.35);
    let up=clamp(axis('e','q')+axis(' ','c'),-1,1);
    for(const input of lift.values()){up+=input.dir;input.stepped=true;}
    const amount=dolly*(1-Math.exp(-18*dt));
    dolly-=amount;if(Math.abs(dolly)<.0001)dolly=0;
    fly(p,axis('w','s')+y,axis('d','a')+x,up,dt,boost,amount);
  }
  function place(height,elevation,waterDepth){
    const p=state.free;
    if(elevation!==undefined)p.pitch=clamp(elevation,-limit,limit);
    if(p.initialAGL!==undefined&&Number.isFinite(height))p.altitude=height+p.initialAGL;
    constrain(p,height,waterDepth);
    C.Cartesian3.fromDegrees(p.lon,p.lat,p.altitude,C.Ellipsoid.WGS84,point);
    camera.setView({destination:point,orientation:{heading:p.heading,pitch:p.pitch,roll:0}});
    const angle=Math.round(p.pitch/rad);
    const label=compass(p.heading)+' · '+(angle>0?'+':'')+angle+'°';
    if($('bearingFree').value!==label)$('bearingFree').value=label;
    const heightLabel=p.immersion>0?p.immersion.toFixed(1)+' m bajo el agua':(p.clearance>=1000?(p.clearance/1000).toFixed(1)+' km':Math.round(p.clearance)+' m')+' sobre suelo';
    if($('clearance').value!==heightLabel)$('clearance').value=heightLabel;
  }
  return {toggle,stopInput,turn,step,place,dolly:n=>{dolly=clamp(dolly+n,-2,2);}};
}
