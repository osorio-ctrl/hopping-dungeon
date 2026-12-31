// Position in the moving chart, in metres. The inverse of the pulse
// lets a weapon strike the same surface that the player sees.
export const heart={x:4320,y:-390,z:64};
export function heartScale(clock){
 const phase=clock*.69%1;
 return 1.038-.118*(Math.exp(-(((phase-.18)*14)**2))+.46*Math.exp(-(((phase-.36)*19)**2)));
}
export function heartBearing(q,heading){
 const dx=heart.x-q.x,dy=heart.y-q.y,dz=heart.z-q.z;
 const turn=Math.round((Math.atan2(dx,-dz)-heading)*4/Math.PI);
 const compass='↑↗→↘↓↙←↖'[(turn%8+8)%8];
 return '♥ '+compass+' '+Math.round(Math.hypot(dx,dy,dz))+' m'+(Math.abs(dy)<20?'':dy>0?' · subir':' · bajar');
}
// Shared vertex operations for the globe and bestiary.
export const organs=` float pulse=fract(clock*.69);
 float contraction=exp(-pow(abs(pulse-.18)*14.,2.))+.46*exp(-pow(abs(pulse-.36)*19.,2.));
 if(layer==4){
   vec3 core=vec3(${heart.x},${heart.y},${heart.z});
   p=core+(p-core)*(1.038-.118*contraction);
 }else if(layer==5){
   float breath=sin(clock*1.13);
   p.y+=(p.y-250.)*.093*breath;
   p.z*=1.+.044*breath;
 }
`;
export const fins=` if(attach.y!=0.){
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
 if(layer==1)light+=vec3(.045,.68,.76)*(.52+.75*fres+.08*sin(clock*1.7));
`;
