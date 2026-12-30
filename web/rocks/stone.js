// Reuse the globe's periodic Earth-fixed noise. Filter joints and grain
// independently so they dissolve before the pixel footprint exceeds their width.
export const mineralSource=`
vec3 hdStone(vec3 p,vec3 n,vec3 up,float h,float px,vec3 eye,float iron,float wall){
  float coarse=hdDetail(p,32u,px),chips=hdDetail(p,512u,px);
  if(px>.24){
    float lit=.36+.57*max(0.,dot(n,sunWorld));
    vec3 rock=mix(vec3(.57,.54,.56),vec3(.71,.39,.27),iron);
    float snow=hdIce(up,h,1.-dot(n,up),chips);
    return mix(rock,vec3(.84,.89,.97),snow)*lit*(.84+.23*coarse+.11*chips);
  }
  float chips2=hdDetail(p,4096u,px);
  float fleck=hdDetail(p,32768u,px);
  float silt=hdDetail(p,131072u,px);
  float grain=hdDetail(p,524288u,px);
  float bed=h*.008+coarse*.56+hdDetail(p,8u,px)*2.1+chips*.036+chips2*.007;
  float layers=smoothstep(.42,.62,fract(bed))*(1.-smoothstep(.89,1.,fract(bed)));
  float planes=1.-smoothstep(.04,.2,abs(coarse+.32*chips-.59));
  float joint=abs(chips+.065*chips2+.005*fleck-.49);
  float crack=(1.-smoothstep(.001,.009+px*.015,joint))*(1.-smoothstep(.04,.43,px))*(.29+.71*planes);
  float small=(1.-smoothstep(.002,.02,abs(chips2+.09*fleck+.012*silt-.56)))*
    smoothstep(.36,.58,chips)*(1.-smoothstep(.016,.13,px));
  float dust=abs(fleck-.52)+.7*abs(grain-.5);
  vec3 base=mix(vec3(.635,.591,.54),vec3(.74,.394,.282),iron);
  float dark=layers*(.24+.73*planes)*(1.-smoothstep(3.,21.,px));
  base*=.77+.26*coarse+.21*chips-.13*dark+.095*planes;
  base+=vec3(.11,.082,.036)*(1.-.68*wall)*smoothstep(.48,.69,chips2);
  base*=1.-.32*crack-.22*small-.17*dust+.13*(silt-.5);
  // Reconstruct a perturbed surface gradient from fine mineral relief.
  float relief=.024*chips2+.006*fleck+.0018*silt+.00056*grain-.046*crack-.009*small;
  vec3 dx=dFdx(p),dy=dFdy(p),a=cross(dy,n),b=cross(n,dx);
  float det=dot(dx,a);
  vec3 gradient=sign(det)*(dFdx(relief)*a+dFdy(relief)*b)/max(abs(det),1.e-8);
  vec3 m=normalize(n-gradient*(1.-smoothstep(.25,1.2,px)));
  float rough=clamp(.76+.38*(silt-.5)+.31*(grain-.5)+.15*small,.31,.99);
  float incidence=dot(m,sunWorld);
  float daylight=.055+.51*smoothstep(.04,.46,incidence)+.52*max(0.,incidence);
  float shine=pow(max(0.,dot(reflect(-sunWorld,m),eye)),mix(92.,6.,rough));
  vec3 shadow=mix(vec3(.17,.19,.275),vec3(.225,.19,.315),iron);
  float top=dot(m,up);
  // Light bounced off the ground still reveals bedding on the shaded side.
  shadow*=.68+.18*planes+.34*coarse+.18*chips-.14*dark;
  vec3 c=mix(shadow,base*vec3(1.12,1.03,.93),daylight);
  c+=vec3(.078,.091,.086)*max(.0,top)+.15*shine*(1.-rough)*max(.0,incidence);
  c*=1.-.15*crack-.09*small;
  float moss=smoothstep(.58,.84,top-.27+.63*chips2+.16*(fleck-.5))*(1.-iron);
  c=mix(c,c*vec3(.64,.92,.49),moss*.62);
  float snow=hdIce(up,h,1.-top,chips);
  return mix(c,vec3(.66,.79,.91)*(.73+.36*daylight),snow);
}
`;
