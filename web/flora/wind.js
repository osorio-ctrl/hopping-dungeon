// Coordinates in both plant renderers are lateral, longitudinal, up here.
// Return false only for a windborne fragment outside its lifetime.
export const plantWind=`
bool swayPlant(inout vec3 p,float part,float angle,float size,float seconds,vec2 wind){
  float phase=angle*1.27+seconds*.78;
  float magnitude=length(wind);
  vec2 direction=wind/max(.06,magnitude);
  float speed=sqrt(min(1.,magnitude*.16));
  float gust=.54+.54*sin(phase+1.5*p.z)+.19*sin(phase*1.81+.9*p.z);
  float flex=min(.13/size,mix(.085,.012,smoothstep(1.,5.,size)));
  vec2 side=vec2(-direction.y,direction.x);
  p.xy+=speed*flex*p.z*p.z*(direction*gust+side*(.28*cos(phase*.81)));
  if(part>.5){
    float flutter=speed*sin(phase*1.86+dot(p.xy,vec2(10.,7.)));
    p.xy+=side*flutter*.0025*max(0.,p.z);
    p.z+=flutter*.0016*max(0.,p.z);
    if(part>2.){
      float age=fract(seconds*.115+part*.031+angle);
      p.xy+=direction*age*3.*speed*min(10./size,1.)+vec2(sin(age*12.),cos(age*15.))*.012;
      p.z-=age*age*.82;
      if(speed<.095||age>.975)return false;
    }
  }
  return true;
}
`;
