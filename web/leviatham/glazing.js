// Sky reflection and grazing-angle transmission shared between the
// panes on the island and the distant windows in the specimen viewer.
export const glazing=`
vec4 londonGlass(vec3 base,float cosine,float sky,float stripe){
 float edge=pow(1.-clamp(abs(cosine),0.,1.),3.);
 vec3 reflected=mix(vec3(.12,.26,.41),vec3(.72,.93,1.),clamp(.58+sky*.72,0.,1.));
 float streak=1.-smoothstep(.026,.085,abs(fract(stripe)-.24));
 return vec4(mix(base,reflected,.46+.41*edge)+streak*.15,.22+.45*edge+streak*.07);
}
`;
export const openings=`
if(kind==10&&length(chart.xz-roomEye.xz)<39.&&abs(chart.y-roomEye.y)<7.8){
 float floorY=chart.y-detail.z;
 float u=abs(mod(abs(N.x)>.5?chart.z:chart.x,5.)-2.5);
 float v=abs(mod(floorY,8.)-4.);
 bool wide=detail.x>5.5;
 bool door=detail.w>.5&&floorY<8.;
 if(floorY>=-.02){
   if(door&&floorY<5.01&&u<1.7)discard;
   if(!door&&floorY>0.&&detail.y-detail.z-floor(floorY/8.)*8.>5.3&&
      u<(wide?2.2:1.675)&&v<(wide?3.2:2.2))discard;
   // Warm pools of light around the suspended fixtures.
   vec2 cell=mod(chart.xz,5.)-2.5;
   col+=vec3(.38,.23,.10)*max(0.,1.-dot(cell,cell)*.068)*smoothstep(1.,7.,mod(floorY,8.));
 }
}
`;
export const surfaceLight=`
if(layer>=14){
 float shine=max(0.,dot(normalize(basis*faceNormal),normalize(vec3(-.32,.84,.39))));
 vec3 warm=vec3(1.,.835,.64);
 vec3 local=vec3(mod(p.x,5.)-2.5,mod(p.y,8.)-4.,mod(p.z,5.)-2.5);
 float pool=1./(1.+dot(local.xz,local.xz)*.19);
 light=pigment.rgb*(vec3(.53,.52,.56)+shine*.27+warm*pool*.47);
 if(layer==15)light=vec3(1.,.87,.53)+pigment.rgb*.26;
 if(layer==16)light=mix(vec3(.08,.62,.88),vec3(.83,1.,1.),.5+.5*sin(p.y*15.+clock*9.+p.x*1.8));
 if(layer==17)light=vec3(.13,.51,.67)+vec3(.46,.36,.18)*(.5+.5*sin(clock*1.64+p.y*2.6+p.x+p.z));
 if(layer==18||layer==20){
   vec3 view=normalize(v);
   vec4 pane=londonGlass(pigment.rgb,dot(N,view),dot(reflect(view,N),spine[1]),(p.x+p.z)*.09+p.y*.063);
   light=pane.rgb;alpha=pane.a;
 }
}
`;
