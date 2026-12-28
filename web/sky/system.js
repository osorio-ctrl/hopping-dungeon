import {bytes} from '../assets.js';
import {clamp} from '../world.js';
import {controls} from './controls.js';
import {profile,advection,noiseTable,types} from './weather.js';
import {volumeSource} from './volume.js';
import {lightSource} from './light.js';

export async function installSky(C,scene,mat,state,climate,query,mobile,setSpin,forest){
  const [ui,moon]=await Promise.all([controls(C,scene,state,query,mobile,setSpin),bytes('sky/moon.bin')]);
  const texture=(arrayBufferView,width,height)=>new C.Texture({context:scene.context,flipY:false,
    source:{arrayBufferView,width,height},sampler:new C.Sampler({wrapS:C.TextureWrap.REPEAT,wrapT:C.TextureWrap.REPEAT})});
  const V=C.Cartesian3,D=C.Cartesian4;
  const shared={turbulence:texture(noiseTable(),256,256),skyEye:new V(),solarDisk:new D(),lunarDisk:new D(),
    upperTint:new V(),horizonTint:new V(),towardTint:new V(),awayTint:new V(),
    litTint:new V(),shadeTint:new V(),rimTint:new V()};
  const cloud={band:new D(),weather:new D(),driftLow:new V(),driftMiddle:new V(),driftHigh:new V(),
    detail:22,cloudField:mat.uniforms.airMap};
  const light={moonMap:texture(new Uint8Array(moon),512,256),moonAxis:new V(),sunAxis:new V(),
    selectedBody:new D(),selectedLight:new V(),clockInfo:new D()};
  const planets=[1,2,4,5,6,7,8];
  for(const i of planets)light['wanderer'+i]=new V();
  const link=obj=>Object.fromEntries(Object.keys(obj).map(k=>[k,()=>obj[k]]));
  const volume=new C.PostProcessStage({name:'HDClouds',fragmentShader:volumeSource,
    textureScale:mobile?.56:.67,uniforms:{...link(shared),...link(cloud)}});
  const composite=new C.PostProcessStage({name:'HoppingPixel',fragmentShader:lightSource,
    uniforms:{...link(shared),...link(light),...link(forest),vapor:'HDClouds'},sampleMode:C.PostProcessStageSampleMode.LINEAR});
  scene.postProcessStages.add(new C.PostProcessStageComposite({name:'HoppingSky',
    stages:[volume,composite],inputPreviousStageTexture:false}));
  for(const element of [scene.sun,scene.moon,scene.skyAtmosphere])if(element)element.show=false;
  scene.sunBloom=false;

  const advance=advection(),model=climate.info.model;
  const info={cloud,light,shared};
  let last,dt,prevMode,nextRead=0;
  function start(t){
    dt=last===undefined?0:Math.min(1,(t-last)/1000);last=t;
    return ui.update(t,dt);
  }
  function tick(t,p,observer){
    const {lon,lat,range}=observer,{astro,lens}=p,{apparent}=astro;
    const air=[observer.air,model.at(lon,lat,1),model.at(lon,lat,2)];
    // Approximate the diurnal heating anomaly at constant dew point.
    // Water and heavy cloud cover damp surface temperature swings.
    const elevation=V.dot(V.normalize(scene.camera.positionWC,new V()),V.fromArray(apparent[0].direction));
    const heating=(clamp(elevation,-.4,1)-.15)*(observer.lake||air[0].z<=1?1.3:5)*(1-air[0].cloud*.006);
    const band=profile(p.mode,air,p.amount,p.bias+heating);
    const flow=advance(air,lon,lat,dt*p.rate,band,prevMode!==p.mode);
    prevMode=p.mode;
    V.multiplyByScalar(scene.camera.positionWC,.001,shared.skyEye);
    V.fromArray(apparent[0].direction,0,mat.uniforms.sunWorld);
    D.fromElements(...apparent[0].direction,apparent[0].angle,shared.solarDisk);
    D.fromElements(...apparent[9].direction,apparent[9].angle,shared.lunarDisk);
    const colors=[shared.upperTint,shared.horizonTint,shared.towardTint,shared.awayTint,shared.litTint,shared.shadeTint,shared.rimTint];
    for(let i=0;i<colors.length;i++)V.fromArray(p.tint[i],0,colors[i]);
    V.fromArray(astro.moonPole,0,light.moonAxis);
    V.fromArray(astro.solarPole,0,light.sunAxis);
    for(const i of planets)V.fromArray(apparent[i].direction,0,light['wanderer'+i]);
    if(lens>=0){
      D.fromElements(...apparent[lens].direction,lens===6?.086:.134,light.selectedBody);
      V.fromArray(apparent[lens].light,0,light.selectedLight);
    }else light.selectedBody.w=0;
    D.fromElements(t*.001,astro.spin,astro.theta,lens,light.clockInfo);
    cloud.detail=p.detail;
    D.fromElements(flow.bottom,flow.thickness,band.cover,band.kind,cloud.band);
    D.fromElements(p.amount>0&&!mat.uniforms.airOverlay?1:0,
      p.mode?0:clamp((range-40000)/150000,0,1),p.amount,0,cloud.weather);
    V.fromArray(flow.offset[0],0,cloud.driftLow);
    V.fromArray(flow.offset[1],0,cloud.driftMiddle);
    V.fromArray(flow.offset[2],0,cloud.driftHigh);
    info.utc=p.utc;info.astro=astro;
    if(t>nextRead&&!document.getElementById('skyPanel').hidden){
      nextRead=t+200;
      const wind=air[band.layer];
      document.getElementById('skyRead').textContent=p.amount?
        types[band.kind][1]+' · base '+Math.round(flow.bottom*1000)+' m · '+Math.hypot(wind.u,wind.v).toFixed(1)+' m/s':'Despejado';
    }
  }
  return {start,tick,ui,info};
}
