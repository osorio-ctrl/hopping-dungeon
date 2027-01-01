import {whaleLight} from '../leviatham/shadow.js';
// Rays, density and lighting are evaluated in Earth-fixed kilometres.
// The scaled ellipsoid keeps the shell above the poles at the same altitude.
export const common=`
uniform sampler2D depthTexture;
uniform sampler2D turbulence;
uniform vec4 solarDisk;
uniform vec4 lunarDisk;
uniform vec3 upperTint;
uniform vec3 horizonTint;
uniform vec3 towardTint;
uniform vec3 awayTint;
uniform vec3 rimTint;
uniform vec3 litTint;
uniform vec3 shadeTint;
uniform vec3 skyEye;
uniform vec4 beam; // ECEF light direction and irradiance for sun or moon
uniform vec4 band;
uniform vec4 weather;
in vec2 v_textureCoordinates;
const float radius=6378.137;
const vec3 scaleEarth=vec3(1.,1.,1.00336409);
vec3 viewingRay(){
  vec4 q=czm_inverseProjection*vec4(v_textureCoordinates*2.-1.,0.,1.);
  return normalize(czm_inverseViewRotation*q.xyz);
}
// Equal-area sky disk for the water pass. Refraction can point outside
// the camera frustum, so a screen-space cloud buffer cannot cover it.
mat3 seaSkyFrame(vec3 up){
  vec3 east=normalize(cross(abs(up.z)<.9999?vec3(0.,0.,1.):vec3(1.,0.,0.),up));
  return mat3(east,cross(up,east),up);
}
vec2 seaSkyUV(vec3 ray,vec3 up){
  vec3 p=ray*seaSkyFrame(up);
  return .5+.49*p.xy*inversesqrt(1.+max(0.,p.z));
}
float pathLimit(){
  float z=texture(depthTexture,v_textureCoordinates).r;
  if(z>=.9999999||z<=0.)return 1.e6;
  vec4 q=czm_windowToEyeCoordinates(gl_FragCoord.xy,z);
  return length(q.xyz/q.w)*.001;
}
// Shared by the reduced cloud pass and the full-resolution composite.
// x = cloud base, y = thickness, z = transition to orbital weather.
vec3 cloudBand(float alt){
  float farView=smoothstep(28.,155.,alt);
  return vec3(mix(band.xy,vec2(2.,6.),farView),farView);
}
// The closest approach of the *visible* ray segment to the ellipsoid.
// A sample from a neighbouring sky pixel must not cover a nearer object.
bool beforeClouds(vec3 o,vec3 ray,float distanceKm,float top){
  vec3 v=ray*scaleEarth;
  float t=clamp(-dot(o,v)/dot(v,v),0.,distanceKm);
  vec3 closest=o+v*t;
  float r=radius+top;
  return dot(closest,closest)>r*r;
}
float field3(vec3 p){
  vec3 i=mod(floor(p),256.),f=fract(p);f=f*f*(3.-2.*f);
  vec2 v=textureLod(turbulence,(i.xy+vec2(37.,17.)*i.z+f.xy+.5)/256.,0.).rg;
  return mix(v.r,v.g,f.z);
}
float sat(float x){return clamp(x,0.,1.);}
vec3 atmosphere(vec3 rd,vec3 up,float sun){
  float h=sat(dot(rd,up));
  float glow=sat(dot(rd,solarDisk.xyz)*.5+.5);
  float twilight=smoothstep(-.2,-.04,sun)*(1.-smoothstep(.03,.32,sun));
  float daylight=smoothstep(-.14,.23,sun);
  vec3 zenith=mix(vec3(.014,.021,.073),vec3(.12,.39,.78),daylight);
  vec3 horizon=mix(vec3(.075,.104,.18),vec3(.76,.87,.97),daylight);
  float side=pow(glow,3.);
  float band=exp(-abs(h-.14)*6.);
  vec3 fire=mix(vec3(.54,.43,.68),vec3(.93,.41,.285),side);
  fire=mix(fire,vec3(1.35,.9,.34),exp(-h*14.)*side);
  zenith=mix(zenith,vec3(.17,.255,.49),twilight*.72);
  horizon=mix(horizon,fire,twilight*(.5+.5*side));
  vec3 col=mix(horizon*horizonTint,zenith*upperTint,pow(h,.37));
  col+=twilight*band*(vec3(.21,.074,.13)+side*vec3(.23,.072,.022));
  col+=smoothstep(-.16,.02,sun)*pow(glow,15.)*vec3(.20,.17,.105);
  col+=max(0.,dot(up,lunarDisk.xyz))*pow(.5+.5*dot(rd,lunarDisk.xyz),18.)*.1;
  return col*mix(awayTint,towardTint,smoothstep(.17,.91,glow));
}`;
const cloudMedium=common+`
uniform vec3 driftLow;
uniform vec3 driftMiddle;
uniform vec3 driftHigh;
uniform float detail;
uniform float immersionDepth;
uniform float wakeOn,arcPower;
uniform vec3 arcStart,arcEnd;
uniform vec3 wake0,wake1,wake2,wake3,wake4;
void nearestWake(vec3 p,vec3 a,vec3 b,float fromAge,float toAge,inout vec4 best){
  vec3 axis=b-a;
  float u=clamp(dot(p-a,axis)/max(.00001,dot(axis,axis)),0.,1.);
  vec3 radial=p-(a+axis*u);
  if(dot(radial,radial)<dot(best.xyz,best.xyz))best=vec4(radial,mix(fromAge,toAge,u));
}
float density(vec3 p,float h,float k,float cover){
  float z=sat(h);
  vec3 adv=k<3.5?driftLow:k<6.5?driftMiddle:driftHigh;
  if(k>9.5)adv=mix(driftLow,driftHigh,z*z);
  // Evaluated before noise advection so the passage remains anchored
  // to the real flight path. Both the volume and its shadow use this field.
  float cavity=0.,lip=0.;
  if(wakeOn>.5&&dot(p-wake1,p-wake1)<1900.){
    vec4 trail=vec4(60.,0.,0.,1.);
    nearestWake(p,wake0,wake1,0.,.08,trail);
    nearestWake(p,wake1,wake2,.08,.32,trail);
    nearestWake(p,wake2,wake3,.32,.58,trail);
    nearestWake(p,wake3,wake4,.58,1.,trail);
    float age=trail.w;
    float radiusKm=1.76+age*1.4;
    float r=length(trail.xyz)/radiusKm;
    float fade=1.-smoothstep(.13,1.,age);
    cavity=(1.-smoothstep(.55,1.15,r))*fade;
    lip=smoothstep(.69,1.,r)*(1.-smoothstep(1.,1.53,r))*fade;
    vec3 swirl=cross(normalize(wake0-wake1),trail.xyz);
    p-=trail.xyz*(.36*cavity+.12*lip)+swirl*lip*.22;
  }
  if(arcPower>.01){
    vec4 radialArc=vec4(60.,0.,0.,1.);
    nearestWake(p,arcStart,arcEnd,0.,1.,radialArc);
    float dArc=length(radialArc.xyz);
    float swept=arcPower*(1.-smoothstep(.14,1.28,dArc));
    cavity=max(cavity,swept);
    lip=max(lip,swept*smoothstep(.25,.72,dArc));
    p-=radialArc.xyz*swept*.63;
  }
  p-=adv;
  // Rotate the noise lattice so there is no privileged geographic axis.
  vec3 a=mat3(.0,.8,.6,-.8,.36,-.48,-.6,-.48,.64)*p*.51;
  float shape=4.*z*(1.-z);
  float optical=1.;
  float envelope=.32;
  if(k<1.5){a*=.53;envelope=.14;}
  else if(k<2.5){a*=1.67;envelope=.25;}
  else if(k<3.5){a*=1.68;shape=smoothstep(.03,.21,z)*(1.-smoothstep(.33,.94,z));envelope=.39;}
  else if(k<4.5){a*=.26;optical=1.8;envelope=.18;}
  else if(k<5.5){a*=.41;optical=.46;envelope=.19;}
  else if(k<6.5){a*=1.9;a.y+=.25*a.x;optical=.7;}
  else if(k<7.5){a*=.27;optical=.11;envelope=.15;}
  else if(k<8.5){
    a*=1.31;a+=.29*field3(a*.72);
    a-=.9*vec3(.80,.48,.36)*dot(a,vec3(.80,.48,.36));
    optical=.22;
  }else if(k<9.5){a*=4.1;optical=.43;envelope=.26;}
  else{
    a*=.245;
    a*=1.-(z*3.8+3.*smoothstep(.66,.86,z))/radius;
    shape=.83+.36*smoothstep(.61,.86,z)-.56*smoothstep(.91,1.,z);
    optical=1.35;
  }
  float macro=field3(a*.47);
  a+=.36*field3(a*1.87);
  float q=.16*macro+.43*field3(a)+.21*field3(a*2.21+17.)+.13*field3(a*5.17)+.07*field3(a*11.6);
  // A moist core and thinner wisps sampled in the same advected frame.
  float liquid=.35+1.21*smoothstep(.18,.84,.64*macro+.36*field3(a*1.33+8.));
  float f=q-.518+(cover-.5)*.6-envelope*(1.-shape);
  return (1.-.985*cavity)*smoothstep(-.045,.142,f+.23*lip)*smoothstep(.0,.10,z)*(1.-smoothstep(.91,1.,z))*optical*liquid;
}
`;
export const volumeSource=cloudMedium+whaleLight+`
vec2 hits(float height,float proj,float eye2){
  float r=radius+height;
  float disc=proj*proj+r*r-eye2;
  if(disc<=0.)return vec2(1.e6,-1.e6);
  float root=sqrt(disc);
  return vec2(-proj-root,-proj+root);
}
void main(){
  out_FragColor=vec4(0.);
  if(weather.x<=0.)return;
  vec3 rd=viewingRay(),o=skyEye*scaleEarth;
  float limit;
  if(immersionDepth>.001){
    vec2 p=(v_textureCoordinates-.5)/.49;
    float r2=dot(p,p);
    if(r2>1.025||immersionDepth>=165.)return;
    vec3 up=normalize(o);
    rd=seaSkyFrame(up)*vec3(p*sqrt(2.-r2),1.-r2);
    // Discard directions that cannot refract into the viewport. Allow
    // extra angular room for the moving surface normal and filtering.
    vec3 view=czm_viewRotation*refract(rd,-up,.75);
    if(view.z>.25||any(greaterThan(abs(view.xy),-view.z/vec2(czm_projection[0][0],czm_projection[1][1])+.35)))return;
    // Solid occlusion belongs to the *incident* ray in the composite.
    limit=1.e6;
  }else limit=pathLimit()*length(rd*scaleEarth);
  vec3 v=normalize(rd*scaleEarth);
  float proj=dot(o,v),eye2=dot(o,o),alt=length(o)-radius;
  if(limit<.04||alt+limit<band.x)return;
  vec3 layerBounds=cloudBand(alt);
  if(layerBounds.z>=1.)return;
  float base=layerBounds.x,width=layerBounds.y,farView=layerBounds.z;
  vec2 outer=hits(base+width,proj,eye2),inner=hits(base,proj,eye2);
  // Always stop at the first opaque hit. For sky pixels pathLimit()
  // already returns infinity, so the far limb still bounds the volume.
  float start=max(0.,outer.x),end=min(outer.y,limit);
  if(inner.x<0.&&inner.y>0.)start=max(start,inner.y);
  if(inner.x>=0.)end=min(end,inner.x);
  end=min(end,start+mix(95.,580.,farView));
  if(start>=end)return;
  vec3 center=normalize(o+v*(start+.45*(end-start)));
  float cover=band.z;
  float count=floor(mix(detail,8.,farView)+.5);
  float stepKm=(end-start)/count;
  float adapt=(1.-farView)*smoothstep(.22,1.9,stepKm)*.81;
  float jitter=immersionDepth>.001?.5:fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float T=1.;
  vec3 light=vec3(0.);
  float mu=max(dot(rd,beam.xyz),0.);
  float kind=band.w;
  for(int i=0;i<int(min(38.,count));i++){
    if(T<.018)break;
    float u=(float(i)+.13+.74*jitter)/count;
    float t=start+(end-start)*mix(u,u*u,adapt);
    float ds=stepKm*mix(1.,2.*u,adapt);
    vec3 p=o+v*t;
    float height=length(p)-radius,z=(height-base)/width;
    vec3 up=normalize(p);
    float sun=dot(up,solarDisk.xyz);
    float rho=density(p,z,kind,cover);
    if(rho<.002)continue;
    float optical=rho*min(ds,1.4)*2.1;
    // Keep the foreground translucent only in the follow camera.
    // The bank behind the animal and the light transport are unchanged.
    if(wakeOn>1.5)optical*=mix(.032,1.,smoothstep(.86,1.06,t/max(.1,length(o-(wake0+wake1)*.5))));
    float opacity=1.-exp(-optical);
    float shadow=density(p+beam.xyz*.31,z+dot(up,beam.xyz)*.31/width,kind,cover);
    float blocked=whaleShade(p/scaleEarth);
    float direct=exp(-2.48*shadow-.98*rho)*(1.-blocked);
    float solarHeight=sun+sqrt(max(0.,2.*height/radius));
    float day=smoothstep(-.115,.19,solarHeight);
    float dusk=smoothstep(-.135,-.025,solarHeight)*(1.-smoothstep(.018,.27,solarHeight))*(1.-.82*farView);
    vec3 cool=mix(vec3(.026,.036,.078),vec3(.35,.425,.565),day);
    cool=mix(cool,vec3(.208,.168,.345),dusk*.86);
    vec3 warm=mix(vec3(1.34,.50,.23),vec3(1.06,1.04,1.),smoothstep(.01,.235,solarHeight));
    warm=mix(vec3(.12,.145,.23),warm,smoothstep(-.11,.006,solarHeight));
    float rim=(1.-farView)*pow(mu,20.)*(.06+direct*.67)*beam.w;
    warm+=vec3(.31,.42,.62)*(1.-day)*beam.w;
    float illumination=sat(.05+.48*z+.96*direct-.23*rho+rim);
    vec3 c=mix(cool*shadeTint,warm*litTint,illumination);
    c+=dusk*vec3(.48,.24,.075)*(.075+direct)*(.52+mu)*litTint;
    c+=day*rim*vec3(.73,.60,.38);
    c*=mix(vec3(1.),rimTint,sat(direct+.48*rim));
    c=mix(c,atmosphere(rd,up,sun),(.87-.87*farView)*(1.-exp(-t*.052)));
    // Attenuate the illuminated volume, preserving ambient scatter
    // and the existing density/opacity of the cloud itself.
    c*=1.-.58*blocked;
    light+=T*opacity*c;
    T*=1.-opacity;
  }
  out_FragColor=vec4(light,1.-T);
}`;

// Orthographic transmittance texture on the plane through mean sea level.
// Sample the *same* 3D density at six depths along the actual light ray.
export const transmissionSource=cloudMedium+`
void main(){
  out_FragColor=vec4(1.);
  // Underwater light shafts sample only the four central texels. Leave a
  // one-pixel guard on either side for odd buffer sizes and filtering.
  if(immersionDepth>0.&&any(greaterThan(abs(gl_FragCoord.xy-.5*czm_viewport.zw),vec2(2.))))return;
  vec3 o=skyEye*scaleEarth,up=normalize(o),l=normalize(beam.xyz*scaleEarth);
  float cosine=dot(up,l);
  if(weather.x==0.||beam.w<.001||length(o)>radius+45.||cosine<.025)return;
  vec3 east=normalize(vec3(-up.y,up.x,0.)),north=cross(up,east);
  vec2 xy=(v_textureCoordinates-.5)*24.;
  vec3 start=radius*up+east*xy.x+north*xy.y;
  float ds=band.y/(6.*max(.07,cosine));
  float optical=0.;
  for(int j=0;j<6;j++){
    float z=(float(j)+.5)/6.;
    vec3 p=start+l*((band.x+band.y*z)/max(.07,cosine));
    optical+=density(p,(length(p)-radius-band.x)/band.y,band.w,band.z)*min(ds,1.4)*2.1;
  }
  out_FragColor=vec4(vec3(exp(-optical)),1.);
}`;
