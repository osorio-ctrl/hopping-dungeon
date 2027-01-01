import {divePass,diveFunctions} from '../water/divePass.js';
import {whaleLight} from '../leviatham/shadow.js';
import {pointSource} from '../magic/radiance.js';
import {scatterSource} from './scatter.js';
import {woodlandSource} from '../flora/light.js';
import {orbitalSource} from './orbit.js';
import {common} from './volume.js';
// Port of SpaceTime shaders/scene.frag photosphere and planet branches.
// Surface models are evaluated only inside their projected sphere.
export const lightSource=common+whaleLight+`
uniform sampler2D colorTexture;
// Runtime ray counts avoid driver expansion of nested texture reads.
uniform vec4 hdSamples;
uniform float diveDepth,caveAmbient;
uniform bool insideHull,inRoom;
uniform float mountDistance;
uniform vec3 caster0,caster1,caster2,caster3,caster4,caster5,caster6;
float segmentDistance(vec3 p,vec3 a,vec3 b){
 vec3 v=b-a,d=p-a;
 d-=v*clamp(dot(d,v)/max(dot(v,v),.00001),0.,1.);
 return dot(d,d);
}
float externalReceiver(vec3 p){
 float d=min(segmentDistance(p,caster0,caster1),segmentDistance(p,caster1,caster2));
 d=min(d,segmentDistance(p,caster2,caster3));
 d=min(d,segmentDistance(p,caster3,caster4));
 float tail=min(segmentDistance(p,caster4,caster5),segmentDistance(p,caster5,caster6));
 return smoothstep(5.76,8.41,d)*smoothstep(2.56,4.,tail);
}
uniform vec2 waterSlope;
uniform float deepView;
uniform float combatWater;
uniform float magicLight;
uniform sampler2D vapor;
uniform sampler2D moonMap;
uniform vec3 moonAxis;
uniform vec3 sunAxis;
uniform vec4 selectedBody;
uniform vec3 selectedLight;
uniform vec4 clockInfo;
uniform vec3 wanderer1,wanderer2,wanderer4,wanderer5,wanderer6,wanderer7,wanderer8;
${pointSource}
${woodlandSource}
${scatterSource}
${orbitalSource}
float fbm(vec3 p){return .55*field3(p)+.28*field3(p*2.1)+.17*field3(p*4.43);}
vec3 photosphere(vec3 n,float facing,float spin,float dx){
  float t=mod(clockInfo.x*.19,90.);
  n.xz=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*n.xz;
  vec3 cell=n*13.+vec3(0.,t,3.);
  float plume=mix(fbm(cell+fbm(cell*.54+t)),.5,smoothstep(.005,.032,dx));
  float hot=mix(fbm(n*35.+vec3(0.,plume*4.,-t)),.5,smoothstep(.001,.012,dx));
  vec3 tint=mix(vec3(1.,.20,.052),vec3(1.,.80,.48),hot);
  vec3 nm=vec3(620.,530.,460.);
  vec3 emission=pow(530./nm,vec3(5.))/(exp(1.43878e7/(nm*5772.))-1.);
  tint=mix(tint,emission/max(max(emission.r,emission.g),emission.b),.8);
  float limb=.27+.73*sqrt(facing);
  float cells=field3(n*128.+vec3(0.,t*.7,0.));
  float granules=mix(.74+.52*cells,1.,smoothstep(.004,.04,dx));
  return tint*vec3(1.35,.84,.52)*limb*(.25+6.*pow(.52*hot+.48*plume,2.))*granules;
}
vec3 moonColor(vec3 p,vec3 n,vec3 light){
  vec2 uv=vec2(.5-atan(p.z,p.x)/6.2831853,.5-asin(clamp(p.y,-1.,1.))/3.14159265);
  vec2 d=vec2(1./512.,0.);
  vec4 rock=textureLod(moonMap,uv,0.);
  float dx=textureLod(moonMap,uv+d,0.).a-textureLod(moonMap,uv-d,0.).a;
  float dy=textureLod(moonMap,uv+2.*d.yx,0.).a-textureLod(moonMap,uv-2.*d.yx,0.).a;
  vec3 e=normalize(cross(moonAxis,n));
  vec3 normal=normalize(n-.65*(dx*e-dy*cross(n,e)));
  float day=sat(dot(normal,light));
  return rock.rgb*(.10+1.44*sqrt(day))+day*.14;
}
vec3 body(vec3 col,vec3 rd,vec4 disk,vec3 pole,vec3 light,int id,float px){
  float dist=length(rd-disk.xyz),size=disk.w;
  if(dist>size*2.5+px)return col;
  vec3 ex=normalize(cross(disk.xyz,pole)),ey=cross(ex,disk.xyz);
  vec2 q=vec2(dot(rd,ex),dot(rd,ey))/size;
  float r=length(q);
  if(id==6){
    vec2 ring=mat2(.94,.342,-.342,.94)*q;
    float ringR=length(ring*vec2(1.,3.6));
    if(ringR>1.22&&ringR<2.24&&(r>1.||ring.y<0.))
      return vec3(.81,.73,.61)*(.72+.11*sin(ringR*74.)-.45*exp(-abs(ringR-1.92)*94.));
  }
  if(r>1.+.5*px/size)return col;
  float z=sqrt(max(0.,1.-r*r));
  vec3 n=normalize(q.x*ex+q.y*ey-z*disk.xyz),p=normalize(vec3(z,q.y,q.x));
  float aa=sat(.5+(1.-r)*size/px);
  vec3 albedo;
  if(id==0)albedo=photosphere(p,z,clockInfo.y,px/size)*(size>.02?.71:2.5);
  else if(id==9)albedo=moonColor(p,n,light);
  else{
    float hills=fbm(p*6.),grain=fbm(p*44.);
    albedo=vec3(.59,.55,.48)*(.39+.55*hills+.28*grain);
    if(id==2)albedo=vec3(.8,.59,.34)*(.5+hills*.45+grain*.3);
    if(id==4){
      albedo=mix(vec3(.13,.046,.024),vec3(.56,.24,.105),hills)*(.52+grain);
      albedo=mix(albedo,vec3(.61),smoothstep(.92,.99,abs(p.y)+grain*.05));
    }
    if(id>=5&&id<=8){
      float lat=p.y+.031*(hills-.5)+.006*(grain-.5);
      float stripes=.58+.28*sin(lat*37.)+.14*sin(lat*91.);
      vec3 base=id==5?vec3(.57,.32,.17):id==6?vec3(.68,.52,.29):id==7?vec3(.22,.57,.61):vec3(.065,.16,.55);
      albedo=mix(base*.56,base+.13,stripes);
      float eye=length((p.xy-vec2(.27,-.35))*vec2(6.,12.));
      if(id==5)albedo=mix(albedo,vec3(.63,.206,.102),1.-smoothstep(.57,1.23,eye));
    }
    albedo*=.095+1.55*sqrt(sat(dot(light,n)));
  }
  return mix(col,albedo,aa);
}
float dotStar(vec3 ray,vec3 star,float px){
  return 1.-smoothstep(.1*px,1.6*px,length(star-ray));
}
vec3 nightSky(vec3 ray,float px){
  float a=clockInfo.z;
  vec3 p=ray;
  p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;
  vec3 q=p*318.;
  float s=textureLod(turbulence,(floor(q.xy)+vec2(37.,17.)*floor(q.z)+.5)/256.,0.).r;
  float point=smoothstep(.988,1.,s)*(1.-smoothstep(.06,.49,length(fract(q)-.5)));
  float planets=.71*dotStar(ray,wanderer1,px)+1.8*dotStar(ray,wanderer2,px)+
    dotStar(ray,wanderer4,px)+1.37*dotStar(ray,wanderer5,px)+.74*dotStar(ray,wanderer6,px)+
    .26*dotStar(ray,wanderer7,px)+.19*dotStar(ray,wanderer8,px);
  float dust=exp(-abs(dot(p,vec3(-.87,-.2,.45)))*8.)*fbm(p*9.);
  return vec3(.10,.115,.18)*dust+vec3(.87,.92,1.)*point+vec3(1.,.86,.65)*planets;
}
${diveFunctions}
void main(){
  vec3 ray=viewingRay(),o=skyEye*scaleEarth,up=normalize(o);
  float alt=length(o)-radius,sun=dot(up,solarDisk.xyz);
  float space=smoothstep(10.,100.,alt);
  float px=max(.00001,2./(czm_projection[1][1]*czm_viewport.w));
${divePass}
  float distanceKm=pathLimit();
  vec4 layer=texture(colorTexture,v_textureCoordinates);
  vec3 col=layer.rgb;
  // Only the pixels covered by spell particles bypass night grading.
  vec3 incandescent=col*magicLight*smoothstep(.02,.65,1.-layer.a);
  vec3 hit=ray*distanceKm;
  vec3 plane=cross(dFdx(hit),dFdy(hit));
  if(insideHull&&inRoom&&distanceKm>99999.){
    // A distant seam or the lake opening is outside the local draw range.
    col=vec3(.046,.092,.115);
  }else if(distanceKm>99999.){
    float visibility=mix(1.-smoothstep(-.16,-.035,sun),1.,space);
    vec3 sky=atmosphere(ray,up,sun);
    float limb=length(cross(o,normalize(ray*scaleEarth)))-radius;
    float edge=smoothstep(0.,.05,-dot(up,normalize(ray*scaleEarth)))*exp(-max(0.,limb)/22.);
    col=mix(sky,vec3(.007,.012,.03),space*(1.-edge*(1.-space)));
    col+=visibility*nightSky(ray,px);
    float a=length(ray-solarDisk.xyz);
    col+=vec3(1.,.67,.36)*(.45*exp(-a*21.)+.72*exp(-a*85.));
    col=body(col,ray,solarDisk,sunAxis,solarDisk.xyz,0,px);
    vec3 lunar=body(col,ray,lunarDisk,moonAxis,solarDisk.xyz,9,px);
    col=mix(col,lunar,.42+.58*visibility);
    if(selectedBody.w>.01){
      vec3 pole=clockInfo.w==9.?moonAxis:clockInfo.w==0.?sunAxis:vec3(0.,0.,1.);
      if(clockInfo.w==0.)col+=vec3(1.,.6,.15)*exp(-abs(a-selectedBody.w)*41.);
      col=body(col,ray,selectedBody,pole,selectedLight,int(clockInfo.w),px);
    }
  }else{
    vec3 here=normalize(o+ray*distanceKm*scaleEarth);
    float elevation=dot(here,solarDisk.xyz);
    float ao=weather.w<.5?ambientVisibility(distanceKm,ray):1.;
    float metres=distanceKm*1000.;
    vec3 n=plane/max(length(plane),1.e-14);
    if(dot(n,ray)>0.)n=-n;
    float facing=max(0.,dot(n,beam.xyz));
    float occlusionSun=sunContact(hit*1000.,metres,facing);
    float nearField=(1.-smoothstep(160.,1700.,metres))*(1.-space);
    float skyAccess=clamp(.5+.5*dot(n,here),0.,1.);
    col=forestHills(col,(skyEye+ray*distanceKm)*1000.,distanceKm*1000.,abs(dot(plane,here))/max(1.e-14,length(plane)));
    // Apply the animated light-space depths to visible land as well as
    // open water. A receiver above the whale cannot be occluded by it.
    if(whaleOrigin.w>0.){
      vec3 surface=skyEye+hit;
      // Exclude high-altitude flybys: the kilometre-scale map is too
      // coarse to use for contact shadows on a moving street.
      if(length(surface*scaleEarth)-radius<10.){
        float receiver=externalReceiver(surface);
        if(receiver>0.)col*=1.-receiver*whaleShade(surface);
      }
    }
    vec3 baseColor=col;
    float day=smoothstep(-.16,.14,elevation);
    float gold=exp(-abs(elevation-.044)*8.)*day;
    float moon=max(0.,dot(here,lunarDisk.xyz))*(.5-.5*dot(lunarDisk.xyz,solarDisk.xyz));
    // Separate diffuse sky, warm low-angle sun and floor bounce. Materials
    // keep their own directional shading. Ambient light fills unlit faces.
    vec3 night=vec3(.215,.275,.455)+moon*vec3(.245,.285,.38);
    vec3 warm=mix(vec3(1.09,1.025,.925),vec3(1.34,.89,.60),gold);
    vec3 cool=vec3(.78,.855,1.06);
    float key=smoothstep(.03,.87,facing)*(1.-occlusionSun);
    vec3 sunlight=mix(cool,warm,.28+.72*key);
    vec3 moonlight=night*mix(vec3(.91,.94,1.06),vec3(1.23,1.24,1.32),key);
    vec3 tint=mix(moonlight,sunlight,day);
    vec3 reflectedSky=mix(vec3(.098,.125,.235),vec3(.125,.155,.203),day);
    vec3 bounce=mix(vec3(.092,.083,.16),vec3(.194,.113,.061),day);
    vec3 fill=mix(bounce,reflectedSky,skyAccess);
    vec3 local=col*tint+sqrt(max(col,vec3(0.)))*fill*(1.-.66*key);
    local+=vec3(.014,.021,.052)*(1.-day)*skyAccess;
    local*=mix(vec3(1.),vec3(.60,.685,.81),occlusionSun);
    local*=mix(vec3(ao),vec3(ao*ao,ao,1.-.69*(1.-ao)),.48);
    vec3 distant=col*mix(night,vec3(1.),day)*mix(vec3(1.),vec3(1.18,.80,.61),gold);
    col=mix(distant,local,nearField);
    // Keep signs, warm lanterns and spell cores luminous after night grading.
    float ember=smoothstep(.72,1.,baseColor.r)*smoothstep(.17,.53,baseColor.r-baseColor.b);
    col=max(col,baseColor*(1.-day)*ember*.87);
    if(localCount>.5&&distanceKm<.30){
      vec3 incident=nearbyLight(hit*1000.,plane);
      vec3 reflected=(.12+baseColor*.87)*incident;
      col+=(1.-clamp(col,0.,1.))*(1.-exp(-reflected));
    }
    float mist=(1.-exp(-max(0.,metres-18.)*.0021))*(1.-space)*(1.-deepView);
    vec3 veil=mix(vec3(.103,.142,.278),mix(vec3(.67,.765,.88),vec3(1.,.787,.59),gold),day);
    col=mix(col,veil,mist*.34*(1.-smoothstep(1.4,7.,distanceKm)));
    float haze=(1.-exp(-distanceKm*.054))*(1.-space);
    col=mix(col,atmosphere(ray,up,sun),haze*mix(.72,.28,deepView));
  }
  if(!insideHull&&!inRoom){
  // Bilinear reconstruction of the low-resolution, premultiplied volume.
  vec2 grid=vec2(textureSize(vapor,0)),texel=v_textureCoordinates*grid-.5;
  vec2 uv=(floor(texel)+.5)/grid,delta=1./grid,f=fract(texel);
  vec4 cloud=mix(mix(texture(vapor,uv),texture(vapor,uv+vec2(delta.x,0.)),f.x),
                 mix(texture(vapor,uv+vec2(0.,delta.y)),texture(vapor,uv+delta),f.x),f.y);
  // Reject bilinear leakage across silhouettes using this pixel's own
  // depth. Keep clouds in front of the terrain or a descending animal.
  if(distanceKm<99999.&&alt>band.x){
    vec3 bounds=cloudBand(alt);
    if(alt>bounds.x+bounds.y&&beforeClouds(o,ray,distanceKm,bounds.x+bounds.y))cloud=vec4(0.);
  }
  float orbit=cloudBand(alt).z;
  vec3 v=normalize(ray*scaleEarth);
  if(orbit>0.)cloud=mix(cloud,orbitalCloud(o,v,distanceKm*length(ray*scaleEarth),px),orbit);
  float direct;
  col=aerialLight(col,cloud,ray,distanceKm,alt,direct);
  if(space>0.)col=mix(col,orbitalAir(col,o,v,px,distanceKm*length(ray*scaleEarth)),space);
  col=shafts(col,ray,distanceKm*1000.,sun,direct*(1.-caveAmbient));
  }
  col*=mix(vec3(1.),vec3(.76,.73,.77),caveAmbient);
  float d=float((int(gl_FragCoord.x)%2)*2+(int(gl_FragCoord.y)%2)-1)*.10;
  col=max(col,incandescent*.96);
  // Cabinet materials already include their own daylight and lamp bake.
  if(inRoom&&distanceKm<1.)col=max(col,layer.rgb*.92);
  // Preserve gradients in the blue end of the night palette.
  float levels=mix(83.,31.,smoothstep(-.1,.16,sun));
  vec3 graded=floor(clamp(col,0.,1.)*levels+.5+d)/levels;
  out_FragColor=vec4(mix(graded,clamp(col,0.,1.),space),1.);
}`;
