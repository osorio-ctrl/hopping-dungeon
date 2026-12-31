// The orbital pass works in the scaled Earth frame (kilometres). Use the
// same weather as the local volume, without marching a 6 km shell from space.
export const orbitalSource=`
uniform sampler2D cloudField;

// Cubic B-spline reconstruction of the 360 x 181 GFS nodes in four
// bilinear reads. Longitude wraps, both pole rows are texel centres.
float synopticCover(vec3 n){
  vec2 p=vec2(180.+atan(n.y,n.x+1.e-8)*57.29578,
              90.-asin(clamp(n.z,-1.,1.))*57.29578);
  vec2 f=fract(p),a=1.-f;
  vec2 lo=a*a*a/6.,hi=f*f*f/6.;
  vec2 w=(1.+3.*f+3.*f*f-2.*f*f*f)/6.;
  vec2 u=floor(p)+.5-lo/(1.-w),v=floor(p)+1.5+hi/w;
  vec2 size=vec2(360.,181.);
  u=vec2(u.x,max(.5,u.y))/size;
  v=vec2(v.x,min(180.5,v.y))/size;
  return mix(mix(textureLod(cloudField,u,0.).a,textureLod(cloudField,vec2(v.x,u.y),0.).a,w.x),
             mix(textureLod(cloudField,vec2(u.x,v.y),0.).a,textureLod(cloudField,v,0.).a,w.x),w.y);
}
float filteredCloud(vec3 p,float footprint){
  return mix(field3(p)-.5,0.,smoothstep(.32,1.2,footprint));
}
vec4 orbitalCloud(vec3 o,vec3 v,float limit,float pixelAngle){
  float along=-dot(o,v);
  vec3 closest=o+along*v;
  float r=radius+5.,disc=r*r-dot(closest,closest);
  if(weather.x<.5||disc<=0.||along<=0.)return vec4(0.);
  float root=sqrt(disc),t=along-root;
  if(t>=limit)return vec4(0.);
  vec3 n=(closest-v*root)/r;
  float footprint=t*pixelAngle/max(.28,root/r);
  // Deform in 3D before looking up latitude. No seam or planar tiles.
  vec3 p=n*radius;
  vec3 bend=vec3(field3(p*.0019),field3(p*.0023+19.),field3(p*.0021-32.))-.5;
  vec3 warped=p+bend*218.;
  float cover=band.z;
  if(weather.y>0.){
    float g=synopticCover(normalize(warped));
    cover=mix(cover,sat(.71*g+weather.z-.365),weather.y);
  }
  vec3 q=mat3(.0,.8,.6,-.8,.36,-.48,-.6,-.48,.64)*warped;
  q+=54.*vec3(field3(q*.009),field3(q*.008+31.),field3(q*.011-13.));
  float front=field3(q*.004)-.5;
  float billow=filteredCloud(q*.012,footprint*.012);
  float fleck=filteredCloud(q*.031,footprint*.031);
  float haze=filteredCloud(q*.073,footprint*.073);
  float mass=cover+.59*front+.47*billow+.32*fleck+.19*haze;
  float bank=smoothstep(.33,1.08,mass);
  float veil=smoothstep(.18,.74,mass+.22*fleck);
  float opacity=(.75*bank+.17*veil)*smoothstep(0.,.11,weather.z);
  opacity*=smoothstep(0.,max(.25,t*pixelAngle),disc/(2.*r));
  float sun=dot(n,solarDisk.xyz)+.04;
  float day=smoothstep(-.10,.20,sun);
  float sunset=exp(-abs(sun-.025)*15.);
  vec3 shade=mix(vec3(.036,.060,.12),vec3(.68,.79,.93),day)*shadeTint;
  vec3 lit=mix(vec3(.09,.13,.22),vec3(1.,.99,.965),day)*litTint;
  vec3 color=mix(shade,lit,sat(.38+.51*bank+.63*fleck+.32*haze));
  color=mix(color,vec3(1.,.63,.36)*rimTint,sunset*.48);
  return vec4(color*opacity,opacity);
}
// SpaceTime scene.frag: phase function and grazing light on the Earth,
// exponential falloff beyond the limb. Evaluate sunlight at the tangent,
// independently of the observer's local time or latitude.
vec3 orbitalAir(vec3 col,vec3 o,vec3 v,float pixelAngle,float limit){
  float along=-dot(o,v);
  // limit is the first opaque hit in scaled kilometres. The full limb
  // integral belongs to the globe and clear sky, never the near scene.
  if(along<=0.||limit<=.5)return col;
  float visibility=smoothstep(0.,.05*length(o),along);
  if(limit<99999.){
    float altitude=length(o+v*limit)-radius;
    visibility*=smoothstep(.5,4.,limit)*(1.-smoothstep(9.,12.,altitude));
    if(visibility<=0.)return col;
  }
  vec3 tangent=o+v*along;
  float impact=length(tangent),height=max(0.,impact-radius);
  if(height>650.)return col;
  float chord=sqrt(max(0.,radius*radius-impact*impact));
  vec3 n=normalize(tangent-v*chord);
  float sun=dot(n,solarDisk.xyz),mu=clamp(dot(v,solarDisk.xyz),-1.,1.);
  float facing=sat(chord/radius);
  float rim=pow(1.-facing,3.);
  float width=max(1.,pixelAngle*along);
  float outer=smoothstep(-width,width,impact-radius);
  float glow=exp(-height/91.);
  float core=exp(-height/22.);
  float day=smoothstep(-.23,.38,sun);
  float mie=.006/pow(1.64-1.6*mu,1.5);
  float phase=.74+.30*mu*mu+.26*mie;
  vec3 blue=vec3(.048,.18,.43)*upperTint;
  vec3 air=blue*(.12+rim*1.34)*glow+vec3(.135,.32,.38)*rim*rim*core;
  float twilight=exp(-abs(sun+.01)*16.);
  air=air*phase*(.047+.953*day)+vec3(.64,.23,.088)*twilight*rim*core;
  float extinction=mix(.08+.59*rim,.62,outer)*glow;
  return mix(col,col*(1.-extinction)+air,visibility);
}
`;
