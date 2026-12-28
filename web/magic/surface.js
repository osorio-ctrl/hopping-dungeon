import {N,offset} from './field.js';
export function uniforms(C){
 return {spellMap:C.Material.DefaultImageId,spellEast:new C.Cartesian3(),spellNorth:new C.Cartesian3(),
   spellEye:new C.Cartesian3(),spellWave:new C.Cartesian4(),spellLamp:new C.Cartesian4(),spellTint:new C.Cartesian3()};
}
export const groundColor=`
  if(spellEye.z>0.){
    vec2 sp=spellEye.xy-vec2(dot(eyeWorld,spellEast),dot(eyeWorld,spellNorth));
    if(max(abs(sp.x),abs(sp.y))<126.){
      vec4 cells=textureLod(spellMap,(sp+128.5)/256.,0.);
      float ash=cells.g, water=cells.b;
      float ember=max(0.,cells.a*2.-1.02), ice=max(0.,1.-2.*cells.a);
      float stone=abs(cells.r*255.-96.);
      float noise=fract(52.982*fract(dot(floor(sp*6.),vec2(.06711,.00584))));
      color=mix(color,vec3(.36,.25,.19)*(.4+noise*.38+max(0.,dot(normal,sunWorld))*.55),smoothstep(1.,9.,stone));
      color=mix(color,vec3(.058,.039,.065)*(.62+noise),ash*ash);
      color=mix(color,color*vec3(.4,.64,.84)+vec3(.028,.074,.106),water*.86);
      color=mix(color,vec3(.42,.81,1.)*(.8+.3*noise),ice);
      color+=vec3(1.3,.24,.024)*ember*(noise*.65+.48+.16*sin(surfTime*9.+noise*3.));
      color+=spellTint*spellLamp.w*exp(-dot(sp-spellLamp.xy,sp-spellLamp.xy)/max(.2,spellLamp.z));
    }
  }`;
export const plants=`
 uniform sampler2D spellMap;
 uniform vec3 spellFocus;
 vec4 traceSpell(vec2 p){
   vec2 sp=p+spellFocus.xy;
   if(spellFocus.z<.5||max(abs(sp.x),abs(sp.y))>126.)return vec4(0.);
   vec4 s=textureLod(spellMap,(sp+128.5)/256.,0.);
   return vec4((s.r*255.-96.)*.125,s.gba);
 }`;
export const plantUniforms=u=>({spellMap:()=>u.spellMap,spellFocus:()=>u.spellFocus});
export function terrainEffects(C,scene,mat,field){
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
 return function sync(observer,lamp,splash){
   u.spellWave.w=0;
   if(splash){
     const [x,y]=offset(field.anchor,splash.target);
     C.Cartesian4.fromElements(x,y,splash.age-splash.hit,splash.splash,u.spellWave);
   }
   const active=observer.range<4000&&(field.edits.length||lamp||splash);
   u.spellFocus.z=u.spellEye.z=active?1:0;
   if(!active)return;
   if(version!==field.revision){
     version=field.revision;u.spellMap.copyFrom({source});
     frame=C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(field.anchor.lon,field.anchor.lat));
     V.fromElements(frame[0],frame[1],frame[2],u.spellEast);
     V.fromElements(frame[4],frame[5],frame[6],u.spellNorth);
   }
   const a=C.Matrix4.multiplyByPoint(C.Matrix4.inverseTransformation(frame,new C.Matrix4()),scene.camera.positionWC,new V());
   [u.spellFocus.x,u.spellFocus.y]=offset(field.anchor,observer);
   u.spellEye.x=a.x;u.spellEye.y=a.y;u.spellLamp.w=0;
   if(lamp){
     const [x,y]=offset(field.anchor,lamp.q);
     C.Cartesian4.fromElements(x,y,lamp.size,lamp.strength,u.spellLamp);
     V.fromArray(lamp.rgb,0,u.spellTint);
   }
 };
}
