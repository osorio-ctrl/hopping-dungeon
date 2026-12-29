// Shared vertex operations for the globe and bestiary.
export const organs=` float pulse=fract(clock*.69);
 float contraction=exp(-pow(abs(pulse-.18)*14.,2.))+.46*exp(-pow(abs(pulse-.36)*19.,2.));
 if(layer==4){
   vec3 core=vec3(4320,-390,64);
   p=core+(p-core)*(1.038-.118*contraction);
 }else if(layer==5){
   float breath=sin(clock*1.13);
   p.y+=(p.y-250.)*.093*breath;
   p.z*=1.+.044*breath;
 }
`;
export const fins=` if(abs(attach.y)>1.5){
   float k=abs(attach.y);
   p.y+=130.*sin(clock*.73+k)+50.*cos(clock*1.72-center.x*.006);
   p.x+=250.*sin(k+clock*.42);
   p.z+=255.*cos(clock*.52+k);
 }else if(attach.y!=0.){
   float span=clamp((abs(p.z)-1180.)/3530.,0.,1.);
   p.y+=span*span*(670.*sin(beat*.71-1.5*span+attach.y*.17)+165.);
   p.x+=span*270.*cos(beat*.71-span);
 }
`;
export const lighting=` vec3 key=normalize(vec3(-.43,.83,.32)),rim=normalize(vec3(.24,.42,-.9));
 float fres=pow(1.-abs(dot(normalize(v),N)),3.);
 vec3 lit=vec3(.4,.465,.625)+vec3(.69,.72,.68)*max(0.,dot(N,key))+vec3(.05,.35,.39)*max(0.,dot(N,rim));
 light=pigment.rgb*lit+vec3(.034,.125,.16)*fres;
 if(layer==6)light=pigment.rgb*(vec3(.61,.565,.70)+vec3(.55,.50,.44)*max(0.,dot(N,key)))+.048*fres;
 if(pigment.a>0.)light=mix(light,pigment.rgb*(.79+.28*pigment.a),min(pigment.a*1.65,1.));
 if(layer!=6&&attach.x>=0.&&pigment.a==0.)light*=.76+.19*max(0.,N.y);
 if(layer!=6&&attach.x<0.&&pigment.a==0.&&center.y>0.)light*=.93;
`;
