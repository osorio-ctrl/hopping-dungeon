// Port of AnyWater's OceanSim to CesiumJS 1.127. All passes share the globe's
// context. No additional renderer, ocean mesh or changes to terrain heights.
import {N,LOG_N,LENGTHS,LOOP,jonswap,INIT_FRAG,EVOLVE_FRAG,FFT_FRAG,ASSEMBLE_FRAG} from './fft.js';

const names=['uDisp0','uDisp1','uDisp2','uSlope0','uSlope1','uSlope2','uSlope3'];
export function seaUniforms(C){
  const samplers=Object.fromEntries(names.map(k=>[k,C.Material.DefaultImageId]));
  return {...samplers,awLive:0,uTime:0,awCamera:new C.Cartesian2(),awEast:new C.Cartesian3(),awSouth:new C.Cartesian3()};
}
function simulation(C,context){
  const lengths=new C.Cartesian4(...LENGTHS);
  const repeat=new C.Sampler({wrapS:C.TextureWrap.REPEAT,wrapT:C.TextureWrap.REPEAT,
    minificationFilter:C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR});
  function target(height,outputs=2,mips=false){
    const colorTextures=Array.from({length:outputs},()=>new C.Texture({
      context,width:N,height,pixelFormat:C.PixelFormat.RGBA,
      pixelDatatype:outputs===1&&!mips?C.PixelDatatype.FLOAT:C.PixelDatatype.HALF_FLOAT,
      sampler:mips?repeat:C.Sampler.NEAREST
    }));
    return new C.Framebuffer({context,colorTextures});
  }
  const h0=target(N*4,1),ping=target(N*4),pong=target(N*4);
  // The fourth band contributes only slopes. It needs neither a history
  // buffer nor a displacement/foam attachment. Keep its entire spectrum.
  const ripples=target(N,1,true);
  const fields=LENGTHS.slice(0,3).map(()=>[target(N,2,true),target(N,2,true)]);
  const renderState=height=>C.RenderState.fromCache({viewport:new C.BoundingRectangle(0,0,N,height)});
  function pass(source,uniformMap,height=N*4){
    return context.createViewportQuadCommand(source,{uniformMap,renderState:renderState(height)});
  }
  const draw=(cmd,framebuffer)=>{cmd.framebuffer=framebuffer;cmd.execute(context);};
  const wind=jonswap(11,150),swell=jonswap(7,900),rad=Math.PI/180;
  const specA=[new C.Cartesian4(1,20*rad,.85,.25),new C.Cartesian4(.7,-15*rad,1,1)];
  const specB=[wind,swell].map(s=>new C.Cartesian4(s.alpha,s.peakOmega,3.3,.04));
  const cut=new C.Cartesian4(...LENGTHS.slice(1).map(l=>12*Math.PI/l),0);
  const init=pass(INIT_FRAG,{uSpecA:()=>specA,uSpecB:()=>specB,uLength:()=>lengths,uCut:()=>cut,uCapFade:()=>.08});
  // Inverse FFT and positive time phase propagate towards -k.
  // Texture axes are east and south. Let the swell lag behind local gusts.
  let heading,speed,next=-Infinity;
  function steer(air,t){
    if(t<next)return;
    const target=Math.atan2(-air.v,air.u)+Math.PI;
    const first=heading===undefined||t-next>3;
    const delta=first?0:target-heading;
    heading=first?target:heading+.22*Math.atan2(Math.sin(delta),Math.cos(delta));
    speed=first?air.speed:speed+.16*(air.speed-speed);
    specA[0].y=heading;
    specA[1].y=heading-.36;
    const s=jonswap(Math.min(23,5+speed*.87),150);
    specB[0].x=s.alpha;specB[0].y=s.peakOmega;
    specA[0].x=Math.min(1.6,.32+speed*.095);
    draw(init,h0);next=t+.55;
  }
  let time=0,src=ping,dst=pong,sub,dir,dt,layer,parity=0;
  const inputs={uIn0:()=>src.getColorTexture(0),uIn1:()=>src.getColorTexture(1)};
  const evolve=pass(EVOLVE_FRAG,{uH0:()=>h0.getColorTexture(0),uTime:()=>time,uLength:()=>lengths});
  const fft=pass(FFT_FRAG,{...inputs,uSub:()=>sub,uVertical:()=>dir});
  const assemble=pass(ASSEMBLE_FRAG,{...inputs,uCascade:()=>layer,uLambda:()=>.85,
    uFoamRecovery:()=>.7,uDt:()=>dt,uPrev:()=>fields[layer][parity].getColorTexture(0)},N);
  const slopeOnly=pass('#define SLOPE_ONLY\n'+ASSEMBLE_FRAG,
    {...inputs,uCascade:()=>3,uLambda:()=>.85},N);
  for(const [framebuffer] of fields){
    new C.ClearCommand({framebuffer,color:C.Color.BLACK}).execute(context);
    framebuffer.getColorTexture(0).generateMipmap();
  }
  function step(seconds,delta){
    time=seconds%LOOP;dt=delta;
    draw(evolve,ping);
    src=ping;dst=pong;
    for(dir=0;dir<2;dir++)for(let i=1;i<=LOG_N;i++){
      sub=1<<i;
      draw(fft,dst);
      [src,dst]=[dst,src];
    }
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
  return {step,steer,texture:i=>i===6?ripples.getColorTexture(0):fields[i>=3?i-3:i][parity].getColorTexture(i>=3?1:0)};
}

export function ocean(C,scene,material,mobile){
  const context=scene.context,u=material.uniforms;
  let sim,last=-Infinity,origin,key;
  const info={supported:context.webgl2&&context.colorBufferFloat,frames:0};
  // Cesium's normal material updater destroys replaced textures. These seven
  // textures belong to the FFT framebuffers, so bind them by reference.
  for(const [i,name] of names.entries()){
    const id=Object.keys(material._uniforms).find(k=>k.startsWith(name+'_'));
    if(!id)throw Error('Missing AnyWater sampler '+name);
    material._uniforms[id]=()=>sim?sim.texture(i):context.defaultTexture;
  }
  function tick({lon,lat,range,air},height,t){
    u.awLive=0;
    if(!info.supported||range>6200||height>Math.max(80,range*1.5))return;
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
    if(t-last>=1000/(mobile?20:30)){
      sim??=simulation(C,context);
      u.uTime=t/1000;
      info.wind=[air.u,air.v];
      sim.steer(air,t/1000);
      sim.step(u.uTime,Math.min((t-last)/1000,.1));
      last=t;info.frames++;
    }
    u.awLive=1;
  }
  return {tick,info};
}
