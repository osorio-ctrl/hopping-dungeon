import {underwater} from './underwater.js';
export const diveFunctions=underwater+`uniform sampler2D bubbleMap;
uniform vec3 hullUp;
// Trace an underwater sightline through a moving water/air interface.
// Use exactly the same ephemeris, lunar texture and premultiplied cloud
// buffer as the dry camera. Reproject the refracted direction into vapor.
vec3 outsideSea(vec3 rd,vec3 up,float sun,float phase){
  if(insideHull)return vec3(.046,.092,.115);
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
  vec2 uv=seaSkyUV(rd,up);
  // The reduced stage may have a nearest sampler. Interpolate explicitly.
  vec2 pxCloud=uv*vec2(textureSize(vapor,0))-.5;
  ivec2 base=ivec2(floor(pxCloud));
  vec2 f=fract(pxCloud);
  vec4 cloud=mix(mix(texelFetch(vapor,base,0),texelFetch(vapor,base+ivec2(1,0),0),f.x),
                 mix(texelFetch(vapor,base+ivec2(0,1),0),texelFetch(vapor,base+ivec2(1),0),f.x),f.y);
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
  for(int i=0;i<3;i++){
    vec3 p=start+d*(min(reach,26.)*(float(i)+.5)/3.);
    float a=field3(p*1.37+vec3(.28*t,-.23*t,.11*t));
    rays+=smoothstep(.35,.82,a);
  }
  vec3 e=normalize(cross(up,abs(up.z)<.98?vec3(0.,0.,1.):vec3(1.,0.,0.)));
  vec3 f=cross(e,up);
  vec2 uv=vec2(dot(d,e),dot(d,f))+.018*vec2(dot(start,e),dot(start,f));
  rays+=3.4*shafts(uv,t);
  float focus=pow(sat(dot(light,ray)),3.);
  return hue*(.32+.68*focus)*(.07+.31*rays)*smoothstep(0.,.17,height)
         *exp(-.034*diveDepth)*(1.-exp(-.21*reach));
}
`;
export const divePass=`  if(diveDepth>.001&&!inRoom){
    float t=clockInfo.x;
    vec2 uv=diveWarp(v_textureCoordinates,t,diveDepth);
    vec2 bend=(uv-v_textureCoordinates)*300.;
    vec3 raw=texture(colorTexture,uv).rgb;
    // Fade in local light below the open lake. Keep a finite visibility
    // distance even at the heart so the sky and distant walls stay hidden.
    bool aboard=dot(hullUp,hullUp)>.5;
    vec3 waterUp=aboard?normalize(hullUp):up;
    float interior=aboard?smoothstep(2.,46.,diveDepth):0.;
    float z=texture(depthTexture,uv).r;
    vec4 q=czm_windowToEyeCoordinates(uv*czm_viewport.zw,z);
    float distanceEye=z>=.9999999||z<=0.?1.e6:length(q.xyz/q.w);
    // Ribs and organs are hundreds of metres apart. Expand the optical
    // range only below the inlet, independently of the combat camera.
    // Keep real eye distance for the surface, bubble and near-light tests.
    float cavity=aboard?smoothstep(40.,180.,diveDepth):0.;
    float scale=mix(1.,.00125,aboard?0.:deepView)*mix(1.,mix(.04,.42,interior),combatWater);
    // Preserve close-up colour absorption around the diver and reefs.
    // Past the first few metres, taper to 1 optical metre per 20 real ones.
    float cavityPath=distanceEye*(.05+19./(20.+distanceEye));
    float metres=min(400.,mix(distanceEye*scale,cavityPath,cavity));
    // The eye may sit hundreds of metres behind a giant. Preserve the
    // foreground up to the mount without revealing the remote seabed.
    if(mountDistance>0.)metres=min(metres,distanceEye*min(1.,16./max(220.,mountDistance+130.)));
    float incidence=dot(ray,waterUp);
    float daylight=.43+.57*smoothstep(-.16,.3,sun);
    float energy=daylight*(.08+.92*exp(-diveDepth*.014))+.16*deepView+.25*combatWater;
    vec3 fog=blueScatter(diveDepth,incidence,daylight)*(1.-.76*caveAmbient);
    fog=mix(fog,vec3(.026,.21,.30)*(.85+.25*incidence),interior);
    fog+=cavity*vec3(.012,.095,.13)*(.85+.45*incidence);
    fog=max(fog,vec3(.029,.133,.205)*(.9+.1*incidence));
    energy=max(energy,.53);
    vec3 transmission=exp(-metres*vec3(.029,.020,.015)*mix(1.,.44,interior));
    // The enclosed lake has a longer sightline than open water. Both
    // converge to fog before a distant scene can leak through.
    transmission*=1.-smoothstep(42.+51.*interior,62.+98.*interior,metres);
    // Follow the whale's roll. Stop transmission at the waterline even
    // for shallow upward rays outside the refracted sky window.
    if(aboard&&incidence>0.)
      transmission*=1.-smoothstep(-.12,.08,distanceEye*incidence-diveDepth);
    float deep=smoothstep(32.,98.,diveDepth);
    float beam=1.-smoothstep(.19,.72,length(uv-vec2(.5,.47)));
    float nearLight=(.14+.21*deep+.24*beam)*(1.-smoothstep(5.,38.,mix(metres,distanceEye,cavity)));
    vec3 c=raw*vec3(.91,1.,1.)*(.24+.76*energy+.6*nearLight)*transmission+fog*(1.-transmission);
    // Close-range illumination is independent of time of day inside
    // the whale. Attenuate it in the same water as the ordinary light.
    c+=interior*transmission*(raw*vec3(.38,.43,.42)+vec3(.018,.051,.064));
    // Diffuse light on distant anatomy, without blowing out the swimmer.
    c+=cavity*smoothstep(6.,75.,distanceEye)*transmission*sqrt(max(raw,vec3(0.)))
       *vec3(.32,.33,.31)*max(vec3(0.),1.-c);
    // Lift shadow detail around the swimmer without whitening open water.
    c+=nearLight*transmission*(vec3(.18,.30,.43)*sqrt(max(raw,vec3(0.))))*max(vec3(0.),1.-c);
    vec3 direction=normalize(ray+.012*vec3(bend,0.));
    float rim=smoothstep(.65,.99,incidence)*exp(-.036*diveDepth);
    float glints=field3(direction*31.+t*.51);
    c+=rim*energy*vec3(.10,.20,.23)*(.78+.22*glints)*smoothstep(3.,24.,metres);
    float phase=sat(.5-.5*dot(lunarDisk.xyz,solarDisk.xyz));
    float nightPower=phase*(1.-smoothstep(-.14,.12,sun));
    float reach=min(metres,diveDepth/max(.001,incidence));
    if(incidence>.36&&diveDepth<incidence*distanceEye+.025&&diveDepth<165.){
      float path=diveDepth/incidence;
      vec3 east=seaSkyFrame(waterUp)[0],north=cross(waterUp,east);
      vec2 st=vec2(dot(ray,east),dot(ray,north))*path;
      vec2 ripple=vec2(sin(dot(st,vec2(5.,8.))+1.7*t),cos(dot(st,vec2(9.,-5.))-2.3*t));
      vec2 slope=.016*ripple+.42*clamp(waterSlope,vec2(-.4),vec2(.4))*exp(-path*.1);
      vec3 normal=normalize(waterUp-east*slope.x-north*slope.y);
      vec3 rd=refract(ray,-normal,1.333);
      float weight=smoothstep(.36,.64,incidence)*smoothstep(-.025,.28,distanceEye-path);
      vec3 through=fog*(.62+.15*glints);
      if(dot(rd,rd)>.5&&dot(rd,up)>0.){
        float fresnel=.02+.98*pow(1.-sat(dot(rd,normal)),5.);
        through=mix(through,outsideSea(rd,up,sun,phase),(1.-fresnel)*smoothstep(0.,.27,dot(rd,normal)));
      }
      vec3 atten=exp(-path*vec3(.084,.049,.032));
      c=mix(c,through*atten+fog*(1.-atten),weight);
    }
    float direct=(weather.x>0.?transmittance(vec2(0.)):1.)*(1.-caveAmbient);
    c+=direct*seaBeam(ray,waterUp,solarDisk.xyz,vec3(.38,.65,.67),reach,t);
    if(nightPower>.001)c+=direct*nightPower*seaBeam(ray,waterUp,lunarDisk.xyz,vec3(.14,.28,.52),reach,t);
    // Suspended particles drift at different rates in the local current.
    vec2 drift=uv*vec2(53.,35.)+vec2(.16,.53)*t;
    vec2 cell=floor(drift);
    float rnd=fract(52.982*fract(dot(cell,vec2(.06711,.00584))));
    float fleck=1.-smoothstep(.008,.055,length(fract(drift)-vec2(rnd,fract(rnd*13.))));
    c+=vec3(.21,.41,.42)*fleck*smoothstep(.81,.96,rnd)*energy;
    vec4 air=texture(bubbleMap,uv);
    float front=64.*(air.r+air.g/255.);
    float solid=distanceEye>99999.?1.e6:-q.z/q.w;
    if(air.a>0.&&front<64.&&front<solid){
      float d=front/max(.01,-(czm_viewRotation*ray).z);
      float coverage=air.a*exp(-.026*d)*(1.-smoothstep(42.,62.,d));
      vec3 shell=mix(vec3(.24,.67,.86),vec3(.94,1.,1.),air.b);
      c=mix(c,shell*(.32+.68*energy),coverage);
    }
    vec3 fill=sqrt(max(raw,vec3(0.)))*vec3(.52,.69,.79);
    c=max(c,mix(fog*.78,fill,transmission));
    out_FragColor=vec4(c,1.);return;
  }
`;
