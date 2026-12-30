// Unwrap a cone around the projected direction of travel. Each angular cell
// has a drifting, stretched noise sample and a second, thinner brush mark.
// Integer cell counts keep both sides of the polar seam continuous.
export const speedLines=`
vec3 strokeNoise(vec2 key){
 vec3 p=fract(vec3(key.xyx)*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.xxy+p.yzz)*p.zyx);
}
float streaks(float angle,float radius,float flow,float cells,float period,float density){
 float lane=angle*cells;
 vec3 seed=strokeNoise(vec2(floor(lane),cells));
 float s=radius*(.73+.4*seed.y)-flow+seed.x;
 vec3 n=strokeNoise(vec2(floor(lane),mod(floor(s),period)));
 float amount=smoothstep(n.z-.05,n.z+.05,density);
 if(amount==0.)return 0.;
 float u=(fract(s)-.5)*2.;
 float taper=max(0.,1.-abs(u)/(.24+.58*n.y));
 float x=fract(lane)-.28-.38*n.x-.032*u;
 float width=(.032+.119*seed.z*seed.z)*taper;
 float aa=clamp(cells/(6.283185*max(1.,radius*czm_viewport.w)),.009,.28);
 float pen=1.-smoothstep(width-aa,width+aa,abs(x));
 float hair=1.-smoothstep(width*.34-aa,width*.34+aa,abs(x-.19));
 return amount*(pen+step(.58,seed.y)*hair*.72)*min(1.,width/aa)*(.48+.52*seed.x);
}
float speedMask(vec2 uv,vec2 focus,float flow,float power,float guard){
 vec2 aspect=vec2(czm_viewport.z/czm_viewport.w,1.);
 vec2 p=(uv-focus)*aspect;
 float r=length(p);
 float rim=smoothstep(.40,.98,2.*max(abs(uv.x-.5),abs(uv.y-.5)));
 if(r<=guard||rim<=0.||power<=.001)return 0.;
 float angle=atan(p.y,p.x)*.159154943+.5;
 float fine=streaks(angle,r,flow,237.,100.,.34+.38*power);
 float broad=streaks(angle,r,flow*.69,101.,69.,.14+.26*power);
 return min(1.,fine+broad)*rim*smoothstep(guard,guard+.19,r)*power;
}
vec3 airInk(vec3 sceneColor,vec2 uv,float mask){
 if(mask<=0.)return sceneColor;
 // Two flat color stops, tinted by the actual sky and terrain in this view.
 vec3 backdrop=texture(colorTexture,vec2(.5,mix(.12,.88,step(.5,uv.y)))).rgb;
 vec3 pale=mix(vec3(.85,.98,1.),backdrop,.34);
 vec3 dark=mix(vec3(.08,.23,.36),backdrop,.47);
 vec3 ink=mix(pale,dark,step(.74,dot(sceneColor,vec3(.21,.72,.07))));
 return mix(sceneColor,ink,mask*.86);
}
`;
