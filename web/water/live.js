import {frameBudget} from './budget.js';
import {oceanMesh} from './mesh.js';
import {contacts} from './contact.js';
import {waterFlags} from './coast.js';
import {surfaceCoupling} from './immersion.js';
import {waveField,size,cell,mid,span} from './waves.js';
import {point,offset} from '../magic/coordinates.js';
import {aeration,drawAir} from './aeration.js';

// The SPH grid supplies data only. No second surface, depth mask or
// independent draw command can cover the globe or reveal the grid.
export function liveOcean(C,scene,material,ground,lakes,shore,runoff,mobile){
  const u=material.uniforms,context=scene.context;
  scene.waterSlope=new C.Cartesian2();
  u.liveSwell??=new C.Cartesian4();
  const flags=scene.waterEffects=waterFlags(),contact=scene.waterContact=contacts(disturb);
  let mesh=null;
  const waves=waveField(),air=aeration(Math.random,mobile?430:850),mist=drawAir(C,scene,air,mobile);
  let sample=0,texture,frame,windOrigin,spinUp=0,active=false,then,lastUpload=-Infinity,lastMask=-Infinity,prior;
  const budget=frameBudget();
  const info={performance:budget.stats,supported:true,frames:0,mode:'Gerstner + SPH',contact:contact.info,cell,particles:waves.particles.capacity};
  const sampler=Object.keys(material._uniforms).find(k=>k.startsWith('uDisp0_'));
  material._uniforms[sampler]=()=>mesh?.texture??texture??context.defaultTexture;
  scene.primitives.add({update(){},isDestroyed:()=>false,destroy(){mesh?.destroy();texture?.destroy()}});
  function locate(a){
    frame=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(a.lon,a.lat,a.h??0));
    C.Cartesian3.fromElements(frame[0],frame[1],frame[2],u.awEast);
    C.Cartesian3.fromElements(-frame[4],-frame[5],-frame[6],u.awSouth);
  }
  function height(q){
    if(active)return waves.height(q);
    return windOrigin?waves.sea.sample(...offset(windOrigin,q)):0;
  }
  function disturb(q,m3,u=0,v=0,w=0,depth=0,spray=true){
    if(!m3)return;
    const speed=Math.hypot(u,v,w);
    if(!Number.isFinite(speed+depth+m3))return;
    const pool=runoff().at(q);
    const gain=surfaceCoupling(depth);
    if(pool&&gain)runoff().stir(q,m3,u*gain,v*gain,w*gain);
    else if(!pool&&active&&gain)waves.impulse(q,m3,Math.max(speed,Math.sqrt(9.81*Math.abs(m3)))*gain,u,v);
    if(flags.bubbles&&spray&&speed>.045&&lastFocus&&Math.hypot(...offset(lastFocus,q))<24){
      const base=pool?.level??(lakes.contains?.(q.lon,q.lat)?ground(q.lon,q.lat):0);
      air.entrain(q,base+(pool?0:height(q)),depth,Math.min(.12,Math.abs(m3)*speed)*(typeof spray==="number"?spray:1),u,v,w);
    }
  }
  let lastFocus;
  function tick(state,h,t){
    lastFocus=state;contact.begin(state,t);
    const {lon,lat,range,lake}=state,dt=then==null?0:Math.min(.15,(t-then)*.001);
    then=t;scene.waterSlope.x=scene.waterSlope.y=0;
    const surface=lake?h:0;
    const close=range<130&&Number.isFinite(h)&&!state.map;
    const sea=lake||h<.2||shore.shoreDistance(state)<span;
    const level=scene.seaDetailReduction=budget.update(t,close&&sea);
    const wasActive=active;
    const dive=scene.diveDepth||0;
    // Keep the near solver warm for resurfacing. Hysteresis avoids
    // repeatedly resetting the field at the transition depth.
    active=close&&sea&&dive<(wasActive?1.8:1.35);
    windOrigin=!active&&close&&sea?{lon,lat}:null;
    info.solving=active;
    // Both components are velocities toward east/north. Offshore wind
    // sustains long swell while a local gust steers the shorter waves.
    const local=state.air,offshore=lake?local:(state.offshore??local);
    const wind={u:.72*local.u+.28*offshore.u,v:.72*local.v+.28*offshore.v};
    u.awLive=active?2:3;u.uTime=t*.001;
    if(active){
      if(!wasActive)waves.reset();
      const changed=waves.center(state,surface,q=>{
        const z=ground(q.lon,q.lat);
        return Number.isFinite(z)&&(lake?lakes.contains(q.lon,q.lat)&&Math.abs(z-surface)<.6:z<.2);
      },t-lastMask>850);
      if(changed)lastMask=t;
      waves.step(dt,state,state.windAt,lake,lake?null:shore.sampleFlow,wind,level===2?2:3);
      if(flags.bubbles&&!scene.diveDepth&&air.particles.length<380){
        for(let i=0;i<128;i++){
          sample=(sample+6563)%waves.h.length;
          const strength=waves.foam[sample]-.14;
          if(strength<=0||waves.wet[sample]<.6)continue;
          const x=(sample%size-mid)*cell,y=(Math.floor(sample/size)-mid)*cell;
          if(x*x+y*y>=144)continue;
          const q=point(waves.anchor,x,y);
          air.entrain(q,surface+height(q),.03,strength*dt*1.7,
            .18*state.air.u,.18*state.air.v,waves.v[sample]);
        }
      }
      // The globe discards the water surface during immersion. Upload
      // the first visible frame immediately, even on a rapid crossing.
      const write=!dive&&(changed||!texture||t-lastUpload>=(mobile||level===2?40:24));
      if(dive)lastUpload=-Infinity;
      if(changed||!frame)locate(waves.anchor);
      if(write){
        const source={arrayBufferView:waves.encode(),width:size,height:size};
        if(texture)texture.copyFrom({source});
        else texture=new C.Texture({context,source,flipY:false});
        if(context.webgl2)mesh??=oceanMesh(C,context,mobile);
        mesh?.draw(texture,waves.sea.state,t*.001,lake);
      }
      const i=waves.index(state);
      if(i>=0&&scene.diveDepth){
        scene.waterSlope.x=(waves.h[i+1]-waves.h[i-1])/(2*cell);
        scene.waterSlope.y=(waves.h[i+size]-waves.h[i-size])/(2*cell);
      }
      if(write){lastUpload=t;info.frames++}
    }else{
      waves.sea.advance(dt,state,wind,lake);
      locate({lon,lat});
      if(dive){
        const sea=waves.sea;
        scene.waterSlope.x=(sea.sample(cell,0)-sea.sample(-cell,0))/(2*cell);
        scene.waterSlope.y=(sea.sample(0,cell)-sea.sample(0,-cell))/(2*cell);
      }
    }
    C.Matrix4.getTranslation(frame,scratch);
    C.Cartesian3.subtract(scene.camera.positionWC,scratch,scratch);
    u.awCamera.x=C.Cartesian3.dot(scratch,u.awEast);
    u.awCamera.y=C.Cartesian3.dot(scratch,u.awSouth);
    const swell=waves.sea.state;
    u.liveOrigin.x=swell.ox;u.liveOrigin.y=swell.oy;
    u.longPhase=swell.c;
    // A new set of parcels starts flat. Fade in the solved perturbations
    // only after they have had time to take up the wind forcing.
    spinUp=active?Math.min(1,spinUp+dt*1.25):0;
    const blend=spinUp*Math.min(1,Math.max(0,(130-range)/60));
    u.parcelWeight=blend*blend*(3-2*blend);
    C.Cartesian4.fromElements(swell.u,swell.v,swell.a,swell.b,u.liveSwell);
    info.swell=[swell.u,swell.v,swell.height];
    const player=close&&state.body,depth=player?.depth||0;
    const feet=player&&runoff().at(state);
    const wet=!!player&&((lake||h<.2)&&Number.isFinite(state.walkZ)&&state.walkZ<surface+height(state)+.09||!!player.swimming)||!!(feet&&feet.depth>.016&&feet.ice<.02);
    if(prior&&dt>0&&player&&(wet||prior.wet)){
      const [x,y]=offset(prior,state),s=Math.hypot(x,y)/dt;
      if(s<35&&Math.abs(depth-prior.depth)<2){
        const rise=(prior.depth-depth)/dt,exit=!wet&&prior.wet;
        if(exit||s>.08||Math.abs(rise)>.1){
          const m=exit?.09:dt*(.058+.048*Math.min(s,6));
          disturb(exit?prior:state,feet?Math.min(m,feet.depth*.12):m,x/dt,y/dt,exit?Math.max(2,rise):rise,depth,true);
        }
      }
    }
    prior=player?{lon,lat,wet,depth}:null;
    if(!flags.bubbles){air.particles.length=air.currents.length=0;air.reset()}
    else air.tick(dt,state,state.air,q=>runoff().at(q)?.level??(active||sea?surface+height(q):NaN));
    mist(close&&flags.bubbles&&!!context.webgl2);info.air=air.particles.length;info.wind=[state.air.u,state.air.v];
  }
  const scratch=new C.Cartesian3();
  return {tick,info,height,disturb,waves,air,riverSlopes:()=>context.defaultTexture,rippleStrength:()=>0};
}
