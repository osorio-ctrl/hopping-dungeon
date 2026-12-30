// Shared between the Cesium and WebGL renderers. Pixel coordinates use
// metres on the rest mesh so the windows do not swim as the whale turns.
export const brickwork=`
float brickNoise(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
vec3 londonBlocks(vec3 p,vec3 N,vec3 tint,int matKind,vec4 spec,vec3 sun,vec3 V){
 vec2 plane=abs(N.y)>.6?p.xz:vec2(abs(N.x)>.6?p.z:p.x,p.y);
 vec3 col=tint;
 float scale=max(length(dFdx(plane)),length(dFdy(plane)));
 float fine=1.-smoothstep(.16,1.25,scale);
 float lit=clamp(dot(N,sun),0.,1.);
 float lamp=0.;
 if(matKind==10){
   float bay=plane.x/5.;
   float story=(p.y-spec.z)/8.;
   vec2 uv=fract(vec2(bay,story));
   vec2 id=floor(vec2(bay,story));
   // A single stable seed per bay, including faces on a 5 m boundary.
   float rnd=brickNoise(id+floor((abs(N.x)>.6?p.x:p.z)*.2+.5));
   vec2 frame=abs(uv-.5);
   bool glass=spec.x>5.5;
   float top=spec.y-p.y;
   float edge=glass?.463:.366;
   float height=glass?.423:.30;
   float grout=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
   col*=.89+.16*brickNoise(id)+.09*step(.5,uv.y);
   col*=.72+.28*smoothstep(.021,.055,grout);
   if(uv.y>.90)col=mix(col,vec3(1.,.79,.61),.32);
   if(spec.w>.5&&story>=0.&&story<.63&&frame.x<.34){
     col=vec3(.47,.245,.15);
   }else if(top<.64){
     col=top<1.6?vec3(.27,.24,.37):vec3(.99,.79,.58);
   }else if(frame.x<edge&&frame.y<height){
     col=vec3(.14,.135,.235);
     if(frame.x<edge-.054&&frame.y<height-.043){
       bool warm=rnd>.674;
       col=warm?mix(vec3(1.,.56,.245),vec3(1.,.88,.49),step(.51,uv.y)):
         mix(vec3(.135,.226,.366),vec3(.35,.67,.76),.23+.69*uv.y);
       vec4 pane=londonGlass(col,dot(N,V),reflect(-V,N).y,plane.x*.09+p.y*.063);
       col=mix(col,pane.rgb,pane.a);
       if(!glass&&(frame.x<.032||abs(uv.y-.61)<.023))col*=.47;
       else if(warm)lamp=1.;
     }
   }else if(!glass&&frame.x<edge+.077&&uv.y<.5-height&&uv.y>.423-height)col=vec3(.99,.84,.69);
   col=mix(tint*vec3(.81,.83,.92),col,fine);
   col*=.72+.28*smoothstep(1120.,1168.,p.y);
 }else{
   vec2 block=plane/(matKind==11?5.:matKind==12?2.5:3.);
   vec2 uv=abs(fract(block)-.5);
   float noise=brickNoise(floor(block));
   if(matKind==12)col=vec3(.256,.243,.33);
   if(matKind==13)col=vec3(.75,.63,.57);
   col*=1.+fine*(.17*(noise-.5)-.115*smoothstep(.453,.491,max(uv.x,uv.y))+.06*smoothstep(.4,.44,uv.y));
 }
 vec3 shade=vec3(.57,.535,.665)+vec3(.54,.49,.40)*lit+vec3(.08,.1,.14)*max(0.,N.y);
 return mix(col*shade,col*1.19,lamp*fine);
}`;
