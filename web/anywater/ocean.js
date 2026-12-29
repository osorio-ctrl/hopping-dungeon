// Port of AnyWater's OceanSim to CesiumJS 1.127. All passes share the globe's
// context. No additional renderer, ocean mesh or changes to terrain heights.
import {N,LOG_N,LENGTHS,LOOP,jonswap,INIT_FRAG,EVOLVE_FRAG,FFT_FRAG,ASSEMBLE_FRAG} from './fft.js';

const names=['uDisp0','uDisp1','uDisp2','uSlope0','uSlope1','uSlope2','uSlope3'];
export function seaUniforms(C){
  const samplers=Object.fromEntries(names.map(k=>[k,C.Material.DefaultImageId]));
  return {...samplers,awLive:0,liveSwell:new C.Cartesian4(),longPhase:0,parcelWeight:0,liveOrigin:new C.Cartesian2(),uTime:0,awCamera:new C.Cartesian2(),awEast:new C.Cartesian3(),awSouth:new C.Cartesian3()};
}
// The first three bands end at bins 42.36, 42.5 and 34.29. A 128 grid
// retains all of them and the high-frequency band has exponential rolloff.
function simulation(C,context,compact){
  const size=compact?128:N,stages=compact?7:LOG_N;
  const lengths=new C.Cartesian4(...LENGTHS);
  const repeat=new C.Sampler({wrapS:C.TextureWrap.REPEAT,wrapT:C.TextureWrap.REPEAT,
    minificationFilter:C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR});
  function target(height,outputs=2,mips=false){
    const colorTextures=Array.from({length:outputs},()=>new C.Texture({
      context,width:size,height,pixelFormat:C.PixelFormat.RGBA,
      pixelDatatype:outputs===1&&!mips?C.PixelDatatype.FLOAT:C.PixelDatatype.HALF_FLOAT,
      sampler:mips?repeat:C.Sampler.NEAREST
    }));
    return new C.Framebuffer({context,colorTextures});
  }
  const h0=target(size*4,1),ping=target(size*4),pong=target(size*4);
  // The fourth band contributes only slopes. It needs neither a history
  // buffer nor a displacement/foam attachment. Keep its entire spectrum.
  const ripples=target(size,1,true);
  const fields=LENGTHS.slice(0,3).map(()=>[target(size,2,true),target(size,2,true)]);
  const renderState=height=>C.RenderState.fromCache({viewport:new C.BoundingRectangle(0,0,size,height)});
  function pass(source,uniformMap,height=size*4){
    return context.createViewportQuadCommand(source.replace("#define N "+N,"#define N "+size),{uniformMap,renderState:renderState(height)});
  }
  const draw=(cmd,framebuffer)=>{cmd.framebuffer=framebuffer;cmd.execute(context);};
  const wind=jonswap(11,150),swell=jonswap(7,900),rad=Math.PI/180;
  const specA=[new C.Cartesian4(1,20*rad,.85,.25),new C.Cartesian4(.7,-15*rad,1,1)];
  const specB=[wind,swell].map(s=>new C.Cartesian4(s.alpha,s.peakOmega,3.3,.04));
  const cut=new C.Cartesian4(...LENGTHS.slice(1).map(l=>12*Math.PI/l),0);
  const init=pass(INIT_FRAG,{uSpecA:()=>specA,uSpecB:()=>specB,uLength:()=>lengths,uCut:()=>cut,uCapFade:()=>.08});
  // Inverse FFT and positive time phase propagate towards -k.
  // Texture axes are east and south. Let the swell lag behind local gusts.
  let heading,speed;
  function steer(air){
    // Quantize the spectrum inputs, avoiding a GPU rebuild for every footstep.
    const east=Math.round(air.u*100)*.01,north=Math.round(air.v*100)*.01;
    const magnitude=Math.hypot(east,north);
    const target=Math.atan2(-north,east)+Math.PI;
    if(heading===target&&speed===magnitude)return;
    heading=target;
    speed=magnitude;
    specA[0].y=heading;
    specA[1].y=heading-.36;
    const s=jonswap(Math.min(23,5+speed*.87),150);
    specB[0].x=s.alpha;specB[0].y=s.peakOmega;
    specA[0].x=Math.min(1.6,.32+speed*.095);
    draw(init,h0);
  }
  let time=0,src=ping,dst=pong,sub,dir,dt,layer,parity=0;
  const inputs={uIn0:()=>src.getColorTexture(0),uIn1:()=>src.getColorTexture(1)};
  const evolve=pass(EVOLVE_FRAG,{uH0:()=>h0.getColorTexture(0),uTime:()=>time,uLength:()=>lengths});
  const fft=pass(FFT_FRAG,{...inputs,uSub:()=>sub,uVertical:()=>dir});
  const assemble=pass(ASSEMBLE_FRAG,{...inputs,uCascade:()=>layer,uLambda:()=>.85,
    uFoamRecovery:()=>.7,uDt:()=>dt,uPrev:()=>fields[layer][parity].getColorTexture(0)},size);
  const slopeOnly=pass('#define SLOPE_ONLY\n'+ASSEMBLE_FRAG,
    {...inputs,uCascade:()=>3,uLambda:()=>.85},size);
  for(const [framebuffer] of fields){
    new C.ClearCommand({framebuffer,color:C.Color.BLACK}).execute(context);
    framebuffer.getColorTexture(0).generateMipmap();
  }
  // Split the two FFT axes from assembly. The globe reads only the
  // completed parity, even when the next update spans multiple frames.
  function step(phase,seconds,delta){
    if(phase===0){
      time=seconds%LOOP;dt=delta;
      draw(evolve,ping);
      src=ping;dst=pong;
    }
    dir=phase;
    if(phase<2)for(let i=1;i<=stages;i++){
      sub=1<<i;
      draw(fft,dst);
      [src,dst]=[dst,src];
    }
    if(phase<2)return;
    for(layer=0;layer<fields.length;layer++){
      const next=fields[layer][parity^1];
      draw(assemble,next);
      next.getColorTexture(0).generateMipmap();
      next.getColorTexture(1).generateMipmap();
    }
    draw(slopeOnly,ripples);
    ripples.getColorTexture(0).generateMipmap();
    parity^=1;
  }
  return {step,steer,get direction(){return [-Math.cos(heading),Math.sin(heading)];},texture:i=>i===6?ripples.getColorTexture(0):fields[i>=3?i-3:i][parity].getColorTexture(i>=3?1:0)};
}

export function ocean(C,scene,material,mobile){
  const context=scene.context,u=material.uniforms;
  let sim,last=-Infinity,origin,key,phase=0;
  const interval=1000/(mobile?20:30);
  const info={supported:context.webgl2&&context.colorBufferFloat,frames:0};
  // Cesium's normal material updater destroys replaced textures. These seven
  // textures belong to the FFT framebuffers, so bind them by reference.
  for(const [i,name] of names.entries()){
    const id=Object.keys(material._uniforms).find(k=>k.startsWith(name+'_'));
    if(!id)throw Error('Missing AnyWater sampler '+name);
    material._uniforms[id]=()=>sim?sim.texture(i):context.defaultTexture;
  }
  function tick({lon,lat,range,offshore:air,lake},height,t){
    u.awLive=0;
    if(!info.supported||range>6200||(!lake&&height>Math.max(80,range*1.5)))return;
    const x=Math.round(lon),y=Math.round(lat);
    if(key!==x+'/'+y){
      key=x+'/'+y;
      origin=C.Cartesian3.fromDegrees(x,y);
      const frame=C.Transforms.eastNorthUpToFixedFrame(origin);
      C.Cartesian3.fromElements(frame[0],frame[1],frame[2],u.awEast);
      C.Cartesian3.fromElements(-frame[4],-frame[5],-frame[6],u.awSouth);
    }
    const delta=C.Cartesian3.subtract(scene.camera.positionWC,origin,new C.Cartesian3());
    u.awCamera.x=C.Cartesian3.dot(delta,u.awEast);
    u.awCamera.y=C.Cartesian3.dot(delta,u.awSouth);
    const elapsed=t-last;
    if(elapsed>250)phase=0;
    const due=Math.min(3,Math.floor((elapsed+.25)*3/interval));
    if(due>phase){
      sim??=simulation(C,context,mobile);
      const stamp=Math.max(t,last+interval)/1000;
      if(phase===0){
        info.wind=[air.u,air.v];
        sim.steer(air);
        info.direction=sim.direction;
      }
      while(phase<due)sim.step(phase++,stamp,Math.min(.1,Math.max(interval,elapsed)/1000));
      if(phase===3){
        phase=0;last=t;u.uTime=t/1000;info.frames++;
      }
    }
    u.awLive=1;
  }
  return {tick,info,riverSlopes:()=>sim?.texture(5)??context.defaultTexture,
    rippleStrength:()=>u.awLive ? .94 : 0};
}
