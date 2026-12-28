import {interiors} from './interior.js';
import {traits} from './materials.js';
import {N,offset,point} from './field.js';
export function uniforms(C){
 return {wallMap:C.Material.DefaultImageId,wallCount:0,fireOne:new C.Cartesian4(),fireTwo:new C.Cartesian4(),fireThree:new C.Cartesian4(),
   spellMap:C.Material.DefaultImageId,spellEast:new C.Cartesian3(),spellNorth:new C.Cartesian3(),
   spellEye:new C.Cartesian3(),spellWave:new C.Cartesian4(),spellLamp:new C.Cartesian4(),spellTint:new C.Cartesian3()};
}
// A bounded set of moving and burning light sources, in metres relative
// to the terrain edits. The fourth component is radiant intensity.
export const fireSource=`
float fireFalloff(vec2 p,vec4 source){
  vec2 d=p-source.xy;
  return source.w/(1.+(dot(d,d)+source.z*source.z)*.24);
}
vec3 fireLight(vec2 p){
  float f=fireFalloff(p,fireOne)+fireFalloff(p,fireTwo)+fireFalloff(p,fireThree);
  return vec3(1.,.32,.055)*f;
}`;
export const lightUniforms=u=>({fireOne:()=>u.fireOne,fireTwo:()=>u.fireTwo,fireThree:()=>u.fireThree});
const fireUniforms=`
 uniform vec4 fireOne,fireTwo,fireThree;
 ${fireSource}`;
export const groundColor=`
  if(spellEye.z>0.){
    vec2 sp=spellEye.xy-vec2(dot(eyeWorld,spellEast),dot(eyeWorld,spellNorth));
    if(max(abs(sp.x),abs(sp.y))<126.){
      vec4 cells=textureLod(spellMap,(sp+128.5)/256.,0.);
      float ash=cells.g, water=cells.b;
      float ember=max(0.,cells.a*2.-1.02), ice=max(0.,1.-2.*cells.a);
      float stone=abs(cells.r*255.-96.);
      float noise=fract(52.982*fract(dot(floor(sp*6.),vec2(.06711,.00584))));
      // Preserve the terrain's triplanar rock shading on raised and cut faces.
      color*=1.-.16*smoothstep(1.,9.,stone);
      color=mix(color,vec3(.058,.039,.065)*(.62+noise),ash*ash*(1.-.76*smoothstep(1.,7.,stone)));
      color=mix(color,color*vec3(.4,.64,.84)+vec3(.028,.074,.106),water*.86);
      color=mix(color,vec3(.42,.81,1.)*(.8+.3*noise),ice);
      color+=vec3(1.3,.24,.024)*ember*(noise*.65+.48+.16*sin(surfTime*9.+noise*3.));
      vec3 warmth=fireLight(sp);
      color+=warmth*(.27+.42*color)*(1.-cover);
      if(water>.01){
        float light=max(dot(normal,sunWorld),0.);
        vec3 R=reflect(-eyeDir,normal);
        float sunGlint=pow(max(0.,dot(R,sunWorld)),48.)*light;
        float fresnel=.02+.98*pow(1.-clamp(dot(normal,eyeDir),0.,1.),5.);
        vec2 uv=sp*3.+surfTime*vec2(.85,-.54);
        float focus=pow(max(0.,1.-abs(sin(uv.x+sin(uv.y))+sin(uv.y*.81))),5.);
        color+=water*(vec3(.24,.45,.66)*fresnel+vec3(1.,.91,.7)*sunGlint*.6
          +(.14*light+warmth*.56)*focus);
      }
      color+=spellTint*spellLamp.w*exp(-dot(sp-spellLamp.xy,sp-spellLamp.xy)/max(.2,spellLamp.z));
    }
  }`;
export const plants=`
 ${fireUniforms}
 uniform sampler2D spellMap;
 uniform vec3 spellFocus;
 vec4 traceSpell(vec2 p){
   vec2 sp=p+spellFocus.xy;
   if(spellFocus.z<.5||max(abs(sp.x),abs(sp.y))>126.)return vec4(0.);
   vec4 s=textureLod(spellMap,(sp+128.5)/256.,0.);
   return vec4((s.r*255.-96.)*.125,s.gba);
 }`;
export const plantUniforms=u=>({...lightUniforms(u),spellMap:()=>u.spellMap,spellFocus:()=>u.spellFocus});
export function terrainEffects(C,scene,mat,field,height){
 const u=mat.uniforms,V=C.Cartesian3;
 const sources=scene.globe._surfaceShaderSet.baseVertexShaderSource.sources;
 const marker='gl_Position = getPosition(position, height, textureCoordinates);';
 const i=sources.findIndex(s=>s.includes(marker));
 const names=['spellMap','spellEye','spellEast','spellNorth'].map(id=>Object.keys(mat._uniforms).find(k=>k.startsWith(id+'_')));
 if(i<0||names.includes(undefined))throw Error('El material de terreno no admite desplazamiento');
 const [map,eye,east,north]=names;
 sources[i]='uniform highp sampler2D '+map+';\nuniform vec3 '+names.slice(1).join(',')+';\n'+sources[i].replace(marker,`
    if(${eye}.z>.5){
      vec3 rel=czm_inverseViewRotation*(u_modifiedModelView*vec4(position,1.)).xyz;
      vec2 xy=${eye}.xy+vec2(dot(rel,${east}),dot(rel,${north}));
      if(max(abs(xy.x),abs(xy.y))<126.){
        float dh=(textureLod(${map},(xy+128.5)/256.,0.).r*255.-96.)*.125;
        position+=ellipsoidNormal*dh;
        position3DWC+=ellipsoidNormal*dh;
        height+=dh;
      }
    }
    ${marker}`);
 const source={arrayBufferView:field.pixels,width:N,height:N};
 u.spellMap=new C.Texture({context:scene.context,source,flipY:false});
 u.spellFocus=new V();
 let version=-1,frame;
 const walls=interiors(C,scene,u,field,height);
 const lights=[u.fireOne,u.fireTwo,u.fireThree];
 return function sync(observer,lamp,splash,casts,shield,simulation,time){
   for(const light of lights)light.w=0;
   let n=0;
   function add(q,z,power){
     if(n===lights.length||power<=0)return;
     const [x,y]=offset(field.anchor,q);
     if(Math.hypot(x,y)>129)return;
     C.Cartesian4.fromElements(x,y,z,power*.24*(.95+.05*Math.sin(time*17+x)),lights[n++]);
   }
   if(shield&&traits(shield.spell).fire)add(observer,1.5,1.9);
   for(const e of casts){
     if(e.wall||!traits(e.spell).fire||e.struck)continue;
     const b=e.ball,p=b||e.lastPoint;
     if(p&&simulation.anchor)add(point(simulation.anchor,p.x,p.y),1.8,1.4+.68*e.level);
     else add(e.origin||observer,1.4,e.progress*3);
   }
   for(let i=field.edits.length-1;i>=0&&n<lights.length;i--){
     const e=field.edits[i];
     if(e.burn>0&&!e.wall)add(e,1.1,e.burn*Math.min(3,e.r*.39)*(1-(field.cell(e).wet||0)));
   }
   u.spellWave.w=0;
   if(splash){
     const [x,y]=offset(field.anchor,splash.target);
     C.Cartesian4.fromElements(x,y,splash.age-splash.hit,splash.splash,u.spellWave);
   }
   const active=observer.range<4000&&(field.edits.length||field.damp||n||lamp||splash);
   u.spellFocus.z=u.spellEye.z=active?1:0;
   if(!active){u.wallCount=0;return}
   if(version!==field.revision){
     version=field.revision;u.spellMap.copyFrom({source});
     frame=C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(field.anchor.lon,field.anchor.lat));
     V.fromElements(frame[0],frame[1],frame[2],u.spellEast);
     V.fromElements(frame[4],frame[5],frame[6],u.spellNorth);
   }
   walls(frame,time);
   const a=C.Matrix4.multiplyByPoint(C.Matrix4.inverseTransformation(frame,new C.Matrix4()),scene.camera.positionWC,new V());
   [u.spellFocus.x,u.spellFocus.y]=offset(field.anchor,observer);
   u.spellEye.x=a.x;u.spellEye.y=a.y;u.spellLamp.w=0;
   if(lamp){
     const [x,y]=offset(field.anchor,lamp.q);
     C.Cartesian4.fromElements(x,y,lamp.size,lamp.strength*.18,u.spellLamp);
     V.fromArray(lamp.rgb,0,u.spellTint);
   }
 };
}
