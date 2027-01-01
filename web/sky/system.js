import {coverStage} from '../mage/cover.js';
import {courseVector} from '../leviatham/footing.js';
import {geo} from '../leviatham/battle.js';
import {lensSource,focusSettings} from './lens.js';
import {whaleLighting} from '../leviatham/shadow.js';
import {wakePath} from '../leviatham/migration.js';
import {localLights} from '../magic/radiance.js';
import {bytes} from '../assets.js';
import {clamp} from '../world.js';
import {controls} from './controls.js';
import {cloudTransport} from './transport.js';
import {profile,thermalBias,noiseTable,types} from './weather.js';
import {sourceLight} from './scatter.js';
import {volumeSource,transmissionSource} from './volume.js';
import {lightSource} from './light.js';

export async function installSky(C,scene,mat,state,climate,query,mobile,setSpin,forest){
  const [ui,moon]=await Promise.all([controls(C,scene,state,query,mobile,setSpin),bytes('sky/moon.bin')]);
  const texture=(arrayBufferView,width,height)=>new C.Texture({context:scene.context,flipY:false,
    source:{arrayBufferView,width,height},sampler:new C.Sampler({wrapS:C.TextureWrap.REPEAT,wrapT:C.TextureWrap.REPEAT})});
  const V=C.Cartesian3,D=C.Cartesian4;
  const shared={beam:new D(),band:new D(),weather:new D(),turbulence:texture(noiseTable(),256,256),skyEye:new V(),solarDisk:new D(),lunarDisk:new D(),
    upperTint:new V(),horizonTint:new V(),towardTint:new V(),awayTint:new V(),
    litTint:new V(),shadeTint:new V(),rimTint:new V()};
  const wake=Array.from({length:5},()=>new V());
  const cloud={arcStart:new V(),arcEnd:new V(),arcPower:0,immersionDepth:0,wakeOn:0,wake0:wake[0],wake1:wake[1],wake2:wake[2],wake3:wake[3],wake4:wake[4],band:shared.band,weather:shared.weather,driftLow:new V(),driftMiddle:new V(),driftHigh:new V(),
    detail:22};
  const light={cloudField:mat.uniforms.airMap,moonMap:texture(new Uint8Array(moon),512,256),moonAxis:new V(),sunAxis:new V(),
    selectedBody:new D(),selectedLight:new V(),clockInfo:new D()};
  const planets=[1,2,4,5,6,7,8];
  for(const i of planets)light['wanderer'+i]=new V();
  const link=obj=>Object.fromEntries(Object.keys(obj).map(k=>[k,()=>obj[k]]));
  const whale=whaleLighting(C,scene);
  const volume=new C.PostProcessStage({name:'HDClouds',fragmentShader:volumeSource,
    textureScale:mobile?.43:.52,uniforms:{...link(shared),...link(cloud),...whale.uniforms}});
  const transmission=new C.PostProcessStage({name:'HDTransmission',fragmentShader:transmissionSource,
    textureScale:mobile?.24:.29,uniforms:{...link(shared),...link(cloud)}});
  scene.localLights=localLights(C,scene);
  // Sample the actual articulated centreline, including bank and pitch.
  // The moving passenger chart differs from the migration trail.
  const spinePoints=Array.from({length:7},()=>new V());
  const receivers=Object.fromEntries(spinePoints.map((p,i)=>['caster'+i,()=>p]));
  const lakeNormal=new V();
  const composite=new C.PostProcessStage({name:'HoppingPixel',fragmentShader:(mobile?'#define HD_LIGHT_MOBILE\n':'')+lightSource,
    uniforms:{
      hdSamples:new D(8,mobile?3:4,mobile?4:5,12),
      inRoom:()=>!!(state.deck?.v7?.hub||state.deck?.v7?.room||state.deck?.crown?.room),
      mountDistance:()=>state.deck?.mount?.riding?state.deck.arm||0:state.scout?.giant?state.scout.range||0:0,
      insideHull:()=>!!scene.v7Hidden,...receivers,...whale.uniforms,...link(shared),...link(light),...link(scene.localLights.uniforms),...link(forest),bubbleMap:()=>scene.bubbleMap||scene.context.defaultTexture,caveAmbient:()=>scene.caves?.dark??0,waterSlope:()=>scene.waterSlope,diveDepth:()=>scene.waterEffects?.immersion===false?0:scene.diveDepth||0,combatWater:()=>scene.combatWater||0,deepView:()=>scene.boss?.tracking?1:0,
      hullUp:()=>{
        const q=state.deck,f=q?.frame;
        return f&&Number.isFinite(q.lake)?V.fromElements(f[8],f[9],f[10],lakeNormal):V.ZERO;
      },magicLight:()=>scene.spellEmission||0,vapor:'HDClouds',cloudLight:'HDTransmission'},sampleMode:C.PostProcessStageSampleMode.LINEAR});
  scene.postProcessStages.add(new C.PostProcessStageComposite({name:'HoppingSky',
    stages:[coverStage(C,scene,mat.uniforms,state),volume,transmission,composite],inputPreviousStageTexture:false}));
  const focalPlane=new D();
  let nightStrength=0;
  const lens=new C.PostProcessStage({name:'HDLens',
    fragmentShader:'#define HD_LENS_SAMPLES '+(mobile?5:8)+'\n'+lensSource,
    sampleMode:C.PostProcessStageSampleMode.LINEAR,
    uniforms:{
      hdCover:()=>scene.obstacleCover,
      hdBody:()=>scene.mageOcclusionBody,
      focalPlane:()=>focusSettings(focalPlane,mat.uniforms.mageWindow,
        scene.drawingBufferWidth,scene.drawingBufferHeight,state.range,
        !scene.abyssStudy&&!state.free&&!state.map&&!state.scout&&!scene.boss?.tracking),
      lensStrength:()=>scene.diveDepth||mat.uniforms.airOverlay||state.map||(state.free?.range??state.range)>600?0:1,
      nightStrength:()=>nightStrength
    }});
  lens.enabled=!query.has('nolens');
  scene.postProcessStages.add(lens);
  for(const element of [scene.sun,scene.moon,scene.skyAtmosphere])if(element)element.show=false;
  scene.sunBloom=false;

  const model=climate.info.model,transport=cloudTransport(model);
  const info={cloud,light,shared,transport,focalPlane,whale:whale.uniforms};
  let last,dt,bias,nextRead=0;
  function start(t){
    dt=last===undefined?0:Math.min(1,(t-last)/1000);last=t;
    return ui.update(t,dt);
  }
  function tick(t,p,observer){
    const {lon,lat}=observer,{astro,lens}=p,{apparent}=astro;
    const air=[model.at(lon,lat),model.at(lon,lat,1),model.at(lon,lat,2)];
    // Surface spells modify only the local wind grid. Clouds use regional air.
    // Approximate the diurnal heating anomaly at constant dew point.
    // Water and heavy cloud cover damp surface temperature swings.
    const elevation=V.dot(V.normalize(scene.camera.positionWC,new V()),V.fromArray(apparent[0].direction));
    nightStrength=clamp(.5-elevation*3,0,1);
    const heating=(clamp(elevation,-.4,1)-.15)*(air[0].z<=1?1.3:5)*(1-air[0].cloud*.006);
    // Only the user-controlled thermal bias has memory. Never carry a
    // previous location's height, weather or accumulated wind to a new place.
    bias=thermalBias(bias,p.bias,dt);
    const band=profile(p.mode,air,p.amount,bias+heating);
    transport.advance(dt*p.rate);
    const flow={offset:transport.sample(lon,lat),bottom:band.bottom,thickness:band.depth};
    info.profile=band;
    cloud.wakeOn=scene.boss?.visible?(scene.boss.tracking?2:1):0;
    const battle=scene.boss?.battle,arena=scene.boss?.arena;
    const plume=arena?.entities.find(b=>b.power>.1&&(b.kind==='funnel'||b.kind==='spire'));
    const ray=battle?.beam;
    cloud.arcPower=ray?battle.strength:plume?.power||0;
    if(cloud.arcPower){
      const fixed=(q,v)=>{
        V.fromDegrees(q.lon,q.lat,q.z,C.Ellipsoid.WGS84,v);
        V.multiplyByScalar(v,.001,v);v.z*=1.00336409;
      };
      fixed(ray?battle.mouth:plume.at,cloud.arcStart);
      fixed(ray?geo(scene.boss.pose,ray.to):{...plume.at,z:plume.top||8400},cloud.arcEnd);
    }
    if(cloud.wakeOn){
      const trace=wakePath(scene.boss.utc);
      if(battle?.mouth){
        trace[0]=battle.mouth;
        trace[1]=geo(scene.boss.pose,[-6600*Math.sin(scene.boss.pose.heading),-6600*Math.cos(scene.boss.pose.heading),0]);
      }
      for(let i=0;i<trace.length;i++){
        const q=trace[i],v=wake[i];
        V.fromDegrees(q.lon,q.lat,q.z,C.Ellipsoid.WGS84,v);
        V.multiplyByScalar(v,.001,v);v.z*=1.00336409;
      }
    }
    V.multiplyByScalar(scene.camera.positionWC,.001,shared.skyEye);
    V.fromArray(apparent[0].direction,0,mat.uniforms.sunWorld);
    D.fromElements(...apparent[0].direction,apparent[0].angle,shared.solarDisk);
    D.fromElements(...apparent[9].direction,apparent[9].angle,shared.lunarDisk);
    const moonDirection=V.fromArray(apparent[9].direction);
    const lunar=V.dot(V.normalize(scene.camera.positionWC,new V()),moonDirection);
    const phase=.5-.5*V.dot(moonDirection,mat.uniforms.sunWorld);
    const source=sourceLight(elevation,lunar,phase);
    D.fromElements(...apparent[source.moon?9:0].direction,source.power,shared.beam);
    whale.update(shared.beam);
    const boss=scene.boss;
    if(boss?.visible&&boss.spine&&boss.chart)for(let i=0;i<spinePoints.length;i++){
      const k=12+i*12*16,p=spinePoints[i];
      V.fromArray(courseVector(boss.pose,boss.spine.subarray(k,k+3)),0,p);
      C.Matrix4.multiplyByPoint(boss.chart,p,p);
      V.multiplyByScalar(p,.001,p);
    }
    info.source=source;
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
    // The refracted sky uses a lower sampling rate. Deep dives never
    // sample the sky or its cloud shadow, but the weather keeps moving.
    cloud.immersionDepth=scene.waterEffects?.immersion===false?0:scene.diveDepth||0;
    const reduced=scene.seaDetailReduction||0;
    cloud.detail=Math.min(p.detail,cloud.immersionDepth?(mobile||reduced?5:8):reduced===2?11:reduced?16:p.detail);
    D.fromElements(flow.bottom,flow.thickness,band.cover,band.kind,cloud.band);
    D.fromElements(!scene.v7Hidden&&cloud.immersionDepth<165&&p.amount>0&&!mat.uniforms.airOverlay?1:0,
      p.mode?0:1,p.amount,query.has('noao')?1:0,cloud.weather);
    const gathering=Math.max(battle?.charge||0,cloud.arcPower);
    if(gathering>0){
      cloud.band.z=Math.min(1,cloud.band.z+.22*gathering);
      shared.rimTint.z+=.42*gathering;
      shared.shadeTint.x*=1-.45*gathering;
      shared.shadeTint.y*=1-.3*gathering;
    }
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
