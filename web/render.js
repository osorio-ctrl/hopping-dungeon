import {shadeUniforms,shadeSource} from './mage/shadows.js';
import {volumeSource} from './magic/interior.js';
import {aperture} from './mage/visibility.js';
import {uniforms,groundColor,fireSource} from './magic/surface.js';
import {wallSource} from './rocks/walls.js';
import {mineralSource} from './rocks/stone.js';
import {skySource} from './weather/view.js';
import {joinSource} from './joins.js';
import {shoreSource} from './shore.js';
import {landPixels} from './land.js';
import {groundSource,coverSource} from './grass/ground.js';
import {waterSource} from './anywater/surface.js';
import {seaUniforms} from './anywater/ocean.js';
// The base terrain stays intact. Only shared edges use a draw-time correction.
export function appearance(C,scene,atlas,data,rocks=false,walls=false){
  const canvas=document.createElement('canvas');
  canvas.width=3600;canvas.height=1800;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(atlas,0,0);
  const pixels=landPixels(ctx.getImageData(0,0,3600,1800).data,data);
  canvas.width=canvas.height=1;
  const palette=new C.Texture({context:scene.context,flipY:true,
    sampler:new C.Sampler({wrapS:C.TextureWrap.REPEAT,
      magnificationFilter:C.TextureMagnificationFilter.LINEAR,
      minificationFilter:C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR}),
    source:{arrayBufferView:new Uint8Array(pixels.buffer),width:3600,height:1800}});
  palette.generateMipmap();
  const material=new C.Material({
    translucent:false,
    fabric:{type:'HoppingSurface',uniforms:{
      ...uniforms(C),...shadeUniforms(C),submerged:0,localSea:0,localLake:0,mageWindow:new C.Cartesian4(),mageFloor:new C.Cartesian2(),lakeMap:C.Material.DefaultImageId,lakeWindow:new C.Cartesian4(),surfTime:0,
      airWind:new C.Cartesian2(),airEye:new C.Cartesian2(),airOverlay:0,microWeight:0,
      airMap:C.Material.DefaultImageId,localMap:C.Material.DefaultImageId,
      coastFluid:C.Material.DefaultImageId,joinGrid:C.Material.DefaultImageId,atlas:C.Material.DefaultImageId,tuftAtlas:C.Material.DefaultImageId,sunWorld:new C.Cartesian3(1,0,0),meadows:1.0,grassTime:0.0,detailPhase:new C.Cartesian3(),coastStrength:0.,coastMap:C.Material.DefaultImageId,
      coastOffset:new C.Cartesian2(),coastEast:new C.Cartesian3(),coastNorth:new C.Cartesian3(),...seaUniforms(C)},source:`
${aperture}
${volumeSource}
${fireSource}
${scene.context._gl.getParameter(scene.context._gl.MAX_TEXTURE_IMAGE_UNITS)<18?'#define HD_COMPACT_SEA':''}
${waterSource}
${shadeSource}
${groundSource}
${rocks?mineralSource:''}
${rocks&&walls?wallSource:''}
${coverSource}
${skySource}
${shoreSource}
${joinSource}
czm_material czm_getMaterial(czm_materialInput inputData){
  czm_material m=czm_getDefaultMaterial(inputData);
  // Reject the underside before computing terrain normals or fetching maps.
  if(submerged>.001&&inputData.height<.2)discard;
  vec3 eye=inputData.positionToEyeEC;
  if(mageWindow.z>0.&&eye.z<mageWindow.w&&(mageFloor.y<0.||gl_FragCoord.y>mageFloor.x)){
    // Keep the round cutaway for foreground obstacles. At the actor's
    // depth, narrow it to the body so a step beside her cannot reveal sky.
    vec4 opening=mageWindow;
    if(mageFloor.y>=0.){
      float width=mix(.34,1.,smoothstep(1.25,4.,mageWindow.w-eye.z));
      opening.x=gl_FragCoord.x+(mageWindow.x-gl_FragCoord.x)/width;
    }
    if(betweenMageAndEye(-eye,opening))discard;
  }
  float dist=length(eye);
  vec3 world=(czm_inverseView * vec4(-eye,1.)).xyz;
  vec3 up=hdUp(world);
  vec3 dx=dFdx(eye),dy=dFdy(eye);
  float footprint=sqrt(max(dot(dx,dx),dot(dy,dy)));
  vec3 face=normalize(cross(dx,dy));
  vec3 normal=normalize(czm_inverseViewRotation*face);
  // Upright risers face the viewer. A near-zero dot must not flip half a wall.
  if(dot(normal,up)<-.08)normal=-normal;
  vec3 east=hdEast(up),north=cross(up,east);
  normal=hdJoined(normal,east,north,up,inputData.st);
  float h=inputData.height;
  vec3 eyeWorld=czm_inverseViewRotation*eye;
  vec2 pos=coastOffset-vec2(dot(eyeWorld,coastEast),dot(eyeWorld,coastNorth));
  float lake=0.;
  if(lakeWindow.w>0.){
    vec2 ll=(hdUV(up)-.5)*vec2(360.,180.)-lakeWindow.xy;
    ll.x-=360.*floor(ll.x/360.+.5);
    vec2 uv=ll*lakeWindow.z;
    float edge=max(abs(uv.x),abs(uv.y));
    if(edge<.49)lake=textureLod(lakeMap,vec2(.5,.25)+uv*vec2(1.,.5),0.).a;
    if(edge>.39&&lakeWindow.w<lakeWindow.z){
      vec2 wide=ll*lakeWindow.w;
      float farEdge=max(abs(wide.x),abs(wide.y));
      float farLake=farEdge<.49?textureLod(lakeMap,vec2(.5,.75)+wide*vec2(1.,.5),0.).a:0.;
      lake=mix(lake,farLake*(1.-smoothstep(.4,.49,farEdge)),smoothstep(.39,.49,edge));
    }
  }
  float guard=(1.-lake)*coastStrength*(1.-smoothstep(127.,187.,length(pos)));
  vec2 st=.5+pos/387.;
  vec3 bank=vec3(76.5);
  if(guard>0.&&h<100.)bank=textureLod(coastMap,st,0.).rgb*76.5;
  float strip=guard*(1.-smoothstep(13.,26.,bank.r+bank.g));
  float original=h<.2?1.:lake;
  if(submerged>.001&&original>.5)discard;
  // The independent water mesh needs opaque colour and depth behind it.
  if(localSea>0.&&original>.5&&abs(lake-localLake)<.5){
    vec2 local=awCamera-vec2(dot(eyeWorld,awEast),dot(eyeWorld,awSouth));
    if(length(local)<localSea)discard;
  }
  vec4 fluid=vec4(0.);
  float cover=original;
  if(strip>0.){
    fluid=textureLod(coastFluid,st,0.);
    // Reconstruct the wet line from the transported column. A thin
    // remnant darkens the sand without leaving a stationary sheet of sea.
    float front=smoothstep(.022,.055,fluid.r);
    float opacity=front*(.43+.57*(1.-exp(-fluid.r*3.35)));
    opacity*=1.-smoothstep(.45,1.6,h-fluid.a*4.+1.);
    cover=mix(original,opacity,strip);
  }
  vec3 color=vec3(0.);
  if(cover<.999){
    vec3 localPoint=detailPhase-eyeWorld;
    vec4 surface=hdLand(atlas,up,dist,footprint);
    color=hdGround(world,up,normal,surface.rgb,max(.2,h),dist,localPoint,footprint);
    if(meadows>.5&&dist<50000.&&h>1.4&&h<2950.){
      color*=mix(1.,hdCover(localPoint,up,normal,h,dist,grassTime,tuftAtlas,footprint),surface.a);
    }
    ${rocks?`float steep=1.-abs(dot(up,normal));
    if(steep>.069&&dist<65000.&&h>2.){
      float belt=smoothstep(.49,.58,abs(up.z))*(1.-smoothstep(.64,.82,abs(up.z)));
      float oxide=belt*smoothstep(380.,1300.,h)*(1.-smoothstep(2250.,3050.,h));
      float rust=.84*max(oxide,smoothstep(-.02,.116,surface.r-surface.g));
      vec3 pigment=hdStone(localPoint,normal,up,h,footprint,normalize(eyeWorld),rust,${walls?'smoothstep(.16,.44,steep)':'0.'});
      ${walls?'pigment=hdWall(pigment,localPoint,up,h,footprint,steep);':''}
      color=mix(color,pigment,smoothstep(.069,.198,steep)*(1.-smoothstep(35000.,65000.,dist)));
    }
    float haze=(1.-exp(-dist*.000153))*(1.-smoothstep(9000.,29000.,dist));
    color=mix(color,vec3(.41,.63,.85),haze*.85*smoothstep(380.,980.,h));`:''}
    // Small turf overhangs and square chips stay anchored to the tile UV grid.
    if(dist<1350.&&h>.3){
      vec2 cell=floor(inputData.st*64.);
      float grain=hdHash(floor(inputData.st*512.));
      float chip=hdHash(cell)*.12+.115*grain;
      float side=1.-smoothstep(.08,.5,abs(dot(normal,up)));
      float grass=smoothstep(.018,.105,surface.g-surface.r)*surface.a*
        smoothstep(3.,10.,h)*(1.-smoothstep(1650.,2550.,h));
      float light=.53+.55*max(0.,dot(normal,sunWorld));
      vec3 turf=surface.rgb*vec3(1.18,1.33,.86)*light;
      float cap=step(.74-.27*grain,fract(h*4.+.04))*smoothstep(.31,.67,hdHash(cell+floor(h*4.)));
      vec3 earth=mix(vec3(.46,.285,.183)*light,turf*.88,cap);
      vec3 block=mix(color,turf,grass*.64);
      block=mix(block,vec3(.64,1.13,.52)*color.g,.35*surface.a*(1.-side)*smoothstep(11.,22.,h)*(1.-smoothstep(2300.,2800.,h)));
      block=mix(block,earth,side*grass*.88);
      color=mix(color,block*(.89+chip),1.-smoothstep(380.,1350.,dist));
    }
    if(strip>0.)color=coastalBed(color,eyeWorld,h,pos,bank,fluid,strip);
  }
  if(cover>.001){
    vec3 breaker=vec3(0.);
    if(guard>0.&&bank.r<72.){
      vec2 delta=vec2(1./129.,0.);
      vec2 level=vec2(textureLod(coastFluid,st+delta,0.).a-textureLod(coastFluid,st-delta,0.).a,
        textureLod(coastFluid,st-delta.yx,0.).a-textureLod(coastFluid,st+delta.yx,0.).a);
      float weight=guard*(1.-smoothstep(10.,42.,bank.r));
      breaker=vec3(clamp(level*(4./6.),-.55,.55)*weight,weight);
    }
    float sprayCover=0.;
    if(awLive<1.5&&spellWave.w>0.&&spellEye.z>.5){
      vec2 impact=spellEye.xy-vec2(dot(eyeWorld,spellEast),dot(eyeWorld,spellNorth))-spellWave.xy;
      float radius=length(impact),front=radius-4.2*spellWave.z;
      float power=spellWave.w*exp(-front*front*.6-spellWave.z*1.1)*(1.-smoothstep(1.6,2.5,spellWave.z));
      breaker.xy+=vec2(impact.x,-impact.y)/max(.15,radius)*sin(front*6.)*power*.5;
      sprayCover=clamp(power*(.52+.42*cos(front*6.)),0.,.85);
    }

    float mu=clamp(dot(eyeWorld,up)/max(.01,dist),.18,1.);
    float depth=mix(19.,3.2,lake);
    if(guard>.001&&bank.r<55.)depth=mix(depth,max(.13,bank.r*.31),guard);
    if(strip>.0)depth=mix(depth,.055+fluid.r*2.,strip);
    vec3 bottom=mix(vec3(.69,.673,.576),vec3(.37,.52,.46),lake);
    vec3 sea=anyWater(eyeWorld,up,east,north,lake,breaker,depth/mu,bottom);
    sea=mix(sea,vec3(.67,.94,.99),sprayCover);
    color=mix(color,sea,cover);
  }
  if(strip>0.){
    vec2 worldXZ=awCamera-vec2(dot(eyeWorld,awEast),dot(eyeWorld,awSouth));
    float broken=hdNoise(worldXZ*.94+vec2(.17,-.21)*surfTime);
    float lip=1.-smoothstep(.04,.16,fluid.r);
    float foam=smoothstep(.07,.88,fluid.g*(.22+.8*broken)+lip*min(.24,fluid.g*1.6));
    color=mix(color,vec3(.87,.9,.91),strip*foam*smoothstep(.018,.06,fluid.r));
  }
  color=mix(color,vec3(.60,.78,.89),smoothstep(2400.,30000.,dist)*.43*(1.-smoothstep(42000.,159000.,dist)));
  vec3 eyeDir=normalize(czm_inverseViewRotation*eye);
  float facing=max(0.,dot(eyeDir,up));
  float orbit=smoothstep(800000.,8000000.,dist);
  color*=1.-orbit*.41*(1.-facing);
  color=mix(color,vec3(.26,.75,1.),orbit*pow(1.-facing,3.)*.8);
  color=atmosphereColor(color,up,east,north,czm_inverseViewRotation*eye,orbit);
  ${groundColor}
  if(wallCount>.5){
    vec2 xy=spellEye.xy-vec2(dot(eyeWorld,spellEast),dot(eyeWorld,spellNorth));
    wallMaterial(color,vec3(xy,h),-1.,dot(up,normal),wallMap,wallCount,surfTime);
  }
  if(cover<.999)color*=mix(groundShadow(-eyeWorld),1.,cover);
  m.diffuse=clamp(color,0.,1.);
  m.alpha=1.;
  return m;
}`}
  });
  material.uniforms.atlas=palette;
  scene.globe.material=material;
  scene.postProcessStages.fxaa.enabled=false;
  return material;
}
