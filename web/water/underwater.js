// Independent underwater pass. Strength depends on eye depth and the length
// of the visible water column; the opaque depth stops rays at the first hit.
export const underwater=`
vec2 diveWarp(vec2 uv,float t,float metres){
 vec2 p=uv*vec2(28.,34.);
 vec2 q=sin(p.yx+vec2(1.8,-1.32)*t+.48*cos(p*.73-t));
 q+=.44*cos(p*1.76+q+t*1.43);
 return clamp(uv+q*.00135*smoothstep(0.,.65,metres),.001,.999);
}
vec3 blueScatter(float d,float vertical,float energy){
 float up=smoothstep(-.72,.88,vertical);
 vec3 tint=mix(vec3(.014,.072,.224),vec3(.025,.526,.816),up);
 return vec3(.001,.006,.024)+energy*tint*exp(-d*vec3(.029,.019,.014));
}
float shafts(vec2 q,float t){
 float a=q.x+.075*sin(q.y+t*.32)+.033*sin(6.*q.x+t*.64);
 float stripe=.51+.26*sin(13.*a+.45*t)+.15*cos(29.*a-.66*t)+.08*sin(71.*a+t*.89);
 return pow(max(stripe,0.),3.);
}
vec3 galleryBlue(vec3 raw,vec2 uv,float t,float d,float night){
 vec3 light=mix(vec3(.56,.85,.98),vec3(.19,.39,.82),night);
 vec2 p=uv-.5;float beam=shafts(vec2((p.x-.34*p.y)/(1.24-uv.y*.55),p.y),t);
 float v=exp(-.022*d);
 vec3 fog=blueScatter(d,p.y*1.75,1.-.43*night);
 return mix(fog,raw*vec3(.76,.94,1.)*(.42+.58*v),.76)+light*v*beam*(.055+.23*uv.y);
}
`;
