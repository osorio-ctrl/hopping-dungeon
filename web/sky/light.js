import {whaleLight} from '../leviatham/shadow.js';
import {pointSource} from '../magic/radiance.js';
import {scatterSource} from './scatter.js';
import {woodlandSource} from '../flora/light.js';
import {common} from './volume.js';
// Port of SpaceTime shaders/scene.frag photosphere and planet branches.
// Surface models are evaluated only inside their projected sphere.
export const lightSource=common+whaleLight+`
uniform sampler2D colorTexture;
uniform float diveDepth;
uniform vec2 waterSlope;
uniform float deepView;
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
// Trace an underwater sightline through a moving water/air interface.
// Use exactly the same ephemeris, lunar texture and premultiplied cloud
// buffer as the dry camera. Reproject the refracted direction into vapor.
vec3 outsideSea(vec3 rd,vec3 up,float sun,float phase){
  float px=max(.00001,2.67/(czm_projection[1][1]*czm_viewport.w));
  float night=1.-smoothstep(-.16,-.035,sun);
  vec3 sky=atmosphere(rd,up,sun)+night*nightSky(rd,px);
  float ds=length(rd-solarDisk.xyz),dm=length(rd-lunarDisk.xyz);
  if(sun>0.){
    sky+=vec3(1.,.76,.45)*(.55*exp(-ds*19.)+.92*exp(-ds*85.));
    sky=body(sky,rd,solarDisk,sunAxis,solarDisk.xyz,0,px);
  }
  if(dot(up,lunarDisk.xyz)>0.){
    sky+=vec3(.36,.58,1.)*night*phase*.55*exp(-dm*19.);
    sky=mix(sky,body(sky,rd,lunarDisk,moonAxis,solarDisk.xyz,9,px),.42+.58*night);
  }
  vec4 projected=czm_projection*vec4(czm_viewRotation*rd,0.);
  vec2 uv=.5+.5*projected.xy/max(.0001,projected.w);
  vec2 edge=min(uv,1.-uv);
  float valid=step(.001,projected.w)*smoothstep(0.,.055,min(edge.x,edge.y));
  vec4 cloud=textureLod(vapor,clamp(uv,.001,.999),0.)*valid;
  return sky*(1.-cloud.a)+cloud.rgb;
}
// Incoming sunlight and moonlight bend toward the surface normal. Sample
// the wave pattern along each ray, limited by the nearest solid surface.
vec3 seaBeam(vec3 ray,vec3 up,vec3 axis,vec3 hue,float reach,float t){
  float height=dot(axis,up);
  if(height<=0.||reach<.02||diveDepth>160.)return vec3(0.);
  vec3 light=-refract(-axis,up,.75);
  vec3 d=ray-light*(dot(ray,up)/max(.6,dot(light,up)));
  vec3 start=light*(diveDepth/max(.6,dot(light,up)));
  float rays=0.;
  for(int i=0;i<4;i++){
    vec3 p=start+d*(min(reach,26.)*(float(i)+.5)*.25);
    float a=field3(p*1.37+vec3(.28*t,-.23*t,.11*t));
    rays+=smoothstep(.35,.82,a);
  }
  float focus=pow(sat(dot(light,ray)),9.);
  return hue*(.06+.94*focus)*(.22+.32*rays)*smoothstep(0.,.17,height)
         *exp(-.032*diveDepth)*(1.-exp(-.21*reach));
}
void main(){
  vec3 ray=viewingRay(),o=skyEye*scaleEarth,up=normalize(o);
  float alt=length(o)-radius,sun=dot(up,solarDisk.xyz);
  float space=smoothstep(10.,100.,alt);
  if(diveDepth>.001){
    float t=clockInfo.x;
    vec2 uv=v_textureCoordinates;
    vec2 bend=vec2(sin(uv.y*33.+t*1.73)+.48*cos(uv.x*38.-t),cos(uv.x*25.+t*1.25)+.45*sin(uv.y*47.+t));
    uv=clamp(uv+.0026*bend*smoothstep(.0,.55,diveDepth),.001,.999);
    vec3 raw=texture(colorTexture,uv).rgb;
    float z=texture(depthTexture,uv).r;
    vec4 q=czm_windowToEyeCoordinates(uv*czm_viewport.zw,z);
    float distanceEye=z>=.9999999||z<=0.?1.e6:length(q.xyz/q.w);
    float metres=min(400.,distanceEye*mix(1.,.00125,deepView));
    float incidence=dot(ray,up);
    float daylight=.43+.57*smoothstep(-.16,.3,sun);
    float energy=daylight*(.34+.66*exp(-diveDepth*.011))+.26*deepView;
    vec3 fog=mix(vec3(.018,.105,.213),vec3(.035,.49,.59),smoothstep(-.6,.85,incidence))*energy;
    vec3 transmission=exp(-metres*vec3(.039,.022,.017));
    // Dissolve the finite seafloor into the same scattering colour as
    // open water before its shortest edge can enter the view.
    transmission*=1.-smoothstep(42.,62.,metres);
    float deep=smoothstep(32.,98.,diveDepth);
    float beam=1.-smoothstep(.19,.72,length(uv-vec2(.5,.47)));
    float nearLight=(.45+.34*deep+.45*beam)*(1.-smoothstep(5.,38.,metres));
    vec3 c=raw*vec3(.91,1.,1.)*(.6+.76*energy+.57*nearLight)*transmission+fog*(1.-transmission);
    // Lift shadow detail around the swimmer without whitening open water.
    c+=nearLight*transmission*(vec3(.31,.52,.57)*sqrt(max(raw,vec3(0.))))*max(vec3(0.),1.-c);
    vec3 direction=normalize(ray+.012*vec3(bend,0.));
    float rim=smoothstep(.65,.99,incidence)*exp(-.036*diveDepth);
    float glints=field3(direction*31.+t*.51);
    c+=rim*energy*vec3(.10,.20,.23)*(.78+.22*glints)*smoothstep(3.,24.,metres);
    float phase=sat(.5-.5*dot(lunarDisk.xyz,solarDisk.xyz));
    float nightPower=phase*(1.-smoothstep(-.14,.12,sun));
    float reach=min(metres,diveDepth/max(.001,incidence));
    if(incidence>.36&&diveDepth<incidence*distanceEye+.025&&diveDepth<165.){
      float path=diveDepth/incidence;
      vec3 east=normalize(vec3(-up.y,up.x,0.)),north=cross(up,east);
      vec2 st=vec2(dot(ray,east),dot(ray,north))*path;
      vec2 ripple=vec2(sin(dot(st,vec2(5.,8.))+1.7*t),cos(dot(st,vec2(9.,-5.))-2.3*t));
      vec2 slope=.016*ripple+.42*clamp(waterSlope,vec2(-.4),vec2(.4))*exp(-path*.1);
      vec3 normal=normalize(up-east*slope.x-north*slope.y);
      vec3 rd=refract(ray,-normal,1.333);
      float weight=smoothstep(.36,.64,incidence);
      vec3 through=fog*(.62+.15*glints);
      if(dot(rd,rd)>.5&&dot(rd,up)>0.){
        float fresnel=.02+.98*pow(1.-sat(dot(rd,normal)),5.);
        through=mix(through,outsideSea(rd,up,sun,phase),1.-fresnel);
      }
      vec3 atten=exp(-path*vec3(.067,.033,.024));
      c=mix(c,through*atten+fog*(1.-atten),weight);
    }
    float direct=weather.x>0.?transmittance(vec2(0.)):1.;
    c+=direct*seaBeam(ray,up,solarDisk.xyz,vec3(.38,.48,.4),reach,t);
    if(nightPower>.001)c+=direct*nightPower*seaBeam(ray,up,lunarDisk.xyz,vec3(.09,.18,.34),reach,t);
    // Suspended particles drift at different rates in the local current.
    vec2 drift=uv*vec2(53.,35.)+vec2(.16,.53)*t;
    vec2 cell=floor(drift);
    float rnd=fract(52.982*fract(dot(cell,vec2(.06711,.00584))));
    float fleck=1.-smoothstep(.008,.055,length(fract(drift)-vec2(rnd,fract(rnd*13.))));
    c+=vec3(.21,.41,.42)*fleck*smoothstep(.81,.96,rnd)*energy;
    out_FragColor=vec4(c,1.);return;
  }
  float distanceKm=pathLimit();
  vec4 layer=texture(colorTexture,v_textureCoordinates);
  vec3 col=layer.rgb;
  // Only the pixels covered by spell particles bypass night grading.
  vec3 incandescent=col*magicLight*smoothstep(.02,.65,1.-layer.a);
  vec3 hit=ray*distanceKm;
  vec3 plane=cross(dFdx(hit),dFdy(hit));
  if(distanceKm>99999.){
    float px=max(.00001,2./(czm_projection[1][1]*czm_viewport.w));
    float visibility=mix(1.-smoothstep(-.16,-.035,sun),1.,space);
    vec3 sky=atmosphere(ray,up,sun);
    float limb=length(cross(o,ray))-radius;
    float edge=step(dot(up,ray),0.)*exp(-max(0.,limb)/22.);
    col=mix(sky,vec3(.007,.012,.03),space*(1.-edge));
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
    // The global ocean follows the WGS84 zero-height surface. Apply
    // before haze and cloud composition, never to the sky or the falls.
    if(whaleOrigin.w>0.){
      vec3 surface=skyEye+hit;
      float height=length(surface*scaleEarth)-radius;
      float sea=1.-smoothstep(.002,.008,abs(height));
      if(sea>0.)col*=1.-sea*whaleShade(surface);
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
  float direct;
  col=aerialLight(col,cloud,ray,distanceKm,alt,direct);
  col=shafts(col,ray,distanceKm*1000.,sun,direct);
  float d=float((int(gl_FragCoord.x)%2)*2+(int(gl_FragCoord.y)%2)-1)*.10;
  col=max(col,incandescent*.96);
  // Preserve gradients in the blue end of the night palette.
  float levels=mix(83.,31.,smoothstep(-.1,.16,sun));
  out_FragColor=vec4(floor(clamp(col,0.,1.)*levels+.5+d)/levels,1.);
}`;
