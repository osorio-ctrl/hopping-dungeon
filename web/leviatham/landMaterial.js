import {plantWind} from '../flora/wind.js';
import {optics as leafOptics} from '../flora/optics.js';
import {shadeHeader,shadeSource} from '../mage/shadows.js';
import {apertureHeader} from '../mage/visibility.js';
import {scarShader} from './scars.js';
import {foamVolume} from '../water/aeration.js';
import {openings,glazing} from './glazing.js';
import {brickwork} from './brickwork.js';
import {optics} from '../water/coast.js';
// Same surface and botanical materials in WebGL and Cesium. Only the
// projection and the packing of the articulated spine differ.
import {count} from './motion.js';

export const attributes={site:0,tone:1,spray:2,base:3,placement:4,carForward:5,carUp:6};
export function landVertex(globe){
 return `
 ${plantWind}
 ${globe?'uniform vec2 deckWind;uniform bool plantFlex;':'const vec2 deckWind=vec2(2.1,.7);'}
 in vec3 site;
 in vec4 tone;
 in vec4 spray;
 in vec4 base;
 in vec4 placement;
 in vec3 carForward,carUp;
 ${globe?`out vec3 deckFromEye;
 uniform vec4 course;
 uniform vec3 centres[${count}],tangents[${count}],dorsals[${count}];
 uniform float clock;`:`layout(std140) uniform Spine{mat4 chain[${count}];};`}
 uniform sampler2D waterTile;
 out vec3 tint,chart,surfaceView;
 out vec4 detail;
 flat out int kind;
 void main(){
   kind=int(tone.w);
   float angle=placement.x;
   mat2 rotation=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
   vec3 p=site;
   if(kind<3||kind==6)p=site.xzy;
   vec2 offset=vec2(0.);
   vec3 color=tone.rgb;
   detail=spray;
   if(kind<3||kind==6){
     p.xz=rotation*p.xz;
     vec3 local=p.xzy;
     if(kind==6){
       float phase=clock*2.1-dot(base.xz,vec2(.72,.38))+angle;
       local.xy+=deckWind/max(.06,length(deckWind))*sqrt(min(1.,length(deckWind)*.16))
         *pow(max(0.,p.y),1.4)*(.28+.29*sin(phase));
     }else{
       swayPlant(local,float(kind),angle,base.w,clock,deckWind);
       detail.xy=rotation*spray.xy;
     }
     ${globe?`if(plantFlex){
       if(kind==6){
         float bend=pow(max(0.,local.z),1.4);
         local.xy+=carUp.yz*bend;
         local.z*=1.-min(.88,length(carUp.yz)*.65)*bend;
       }else if(carUp.x>0.&&(kind>0||base.w<2.5)){
         float w=(1.-smoothstep(.18,1.,length(local*base.w-carForward)/carUp.x))*smoothstep(0.,.3,local.z*base.w);
         local.xy+=carUp.yz*w/base.w;
         local.z-=dot(carUp.yz,carUp.yz)*w*.85/base.w;
       }
     }`:''}
     p=local.xzy;
     p=base.xyz+base.w*p;
   }else if(kind==5){
     p.z+=spray.y*(1.3*sin(p.x*1.78-clock*3.)+.6*sin(p.y*.2+clock*4.));
   }
   if(kind==33){
     if(spray.z<0.){
       // RGB24 fits exactly in a single float input.
       float rgb=spray.z==-1.?placement.z:placement.w;
       color=mod(floor(rgb/vec3(65536.,256.,1.)),256.)/255.;
     }
     if(spray.z==5.){
       float a=base.w;
       p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*(p.yz-spray.xy)+spray.xy;
     }
     vec3 side=cross(carUp,carForward);
     p=base.xyz+mat3(side,carUp,carForward)*p;
     detail.x=placement.x;detail.y=placement.y;
   }
   if(kind==4){
     p.y+=.08*sin(p.x*.062+clock*.82)+.035*sin(p.z*.11-clock*1.05);
     detail.z=1.;
   }
   chart=p;
   float x=clamp(placement.y<0.?p.x:placement.y,0.,14400.);
   int n=min(${count-2},int(x*.005));
   float f=x*.005-float(n);
   ${globe?`
   vec3 dir=normalize(mix(tangents[n],tangents[n+1],f));
   vec3 lateral=normalize(cross(dir,mix(dorsals[n],dorsals[n+1],f)));
   mat3 frame=mat3(dir,cross(lateral,dir),lateral);
   vec3 origin=mix(centres[n],centres[n+1],f);
   vec3 back=vec3(-course.xy,0.);
   vec3 X=back*course.w-vec3(0.,0.,course.z);
   vec3 Y=back*course.z+vec3(0.,0.,course.w);
   mat3 basis=mat3(X,Y,cross(X,Y));
   vec3 cam=transpose(basis)*czm_inverseModelView[3].xyz;`:`
   mat4 bone=chain[n]*(1.-f)+chain[n+1]*f;
   vec3 dir=normalize(bone[0].xyz),lateral=normalize(cross(dir,bone[1].xyz));
   mat3 frame=mat3(dir,cross(lateral,dir),lateral);
   vec3 origin=bone[3].xyz,cam=eye;`}
   vec3 world=kind>=30?p:origin+frame*vec3(p.x-x,p.yz);
   if(kind==31){
     offset=spray.yz;
     detail.yz=sign(offset);
   }
   surfaceView=transpose(frame)*(cam-world);
   tint=color;
   ${globe?`
   #ifdef WHALE_CAST
   gl_Position=projectCaster(basis*world);
   #else
   deckFromEye=mat3(czm_model)*basis*(world-cam);
   vec4 ec=czm_modelView*vec4(basis*world,1.);
   ec.xy+=offset;
   gl_Position=czm_projection*ec;
   #endif`:`
   vec3 v=world-eye+right*offset.x+up*offset.y;
   float depth=dot(v,look),nearZ=max(.65,range*.0004);
   gl_Position=vec4(dot(v,right)*size.y/size.x/zoom,dot(v,up)/zoom,depth*(1.+nearZ/66000.)-2.*nearZ,depth);`}
 }`;
}

export function landFragment(globe){
 return `
 uniform sampler2D waterTile;
 ${globe?'uniform sampler2D riverSlopes;uniform float rippleStrength;':''}
 ${globe?shadeHeader+shadeSource+'in vec3 deckFromEye;uniform float clock;':'out vec4 frag;'}
 in vec3 tint,chart,surfaceView;
 in vec4 detail;
 flat in int kind;
 ${optics}
 ${foamVolume}
 ${glazing}
 ${globe?'uniform vec3 roomEye;uniform bool treeBatch,forestDeck;'+scarShader+apertureHeader:''}
 ${brickwork}
 void main(){
   ${globe?'if(kind<30&&kind!=4&&kind!=5&&missingCity(chart))discard;':''}
   vec3 col=tint;
   vec3 sun=normalize(vec3(-.48,.82,.38));
   vec3 V=normalize(surfaceView);
   float crestAlpha=.95;
   if(kind<3||kind==6){
     vec3 face=cross(dFdx(chart),dFdy(chart));
     vec3 N=face*inversesqrt(max(dot(face,face),1e-18));
     if(dot(V,N)<0.)N=-N;
     float sky=kind==6?1.:clamp(-detail.w-1.+dot(detail.xy,sun.xz),0.,1.);
     float passLight=kind==1||kind==2?(1.-${leafOptics.skin})*exp(-mix(${leafOptics.thin},${leafOptics.dense},detail.z)):0.;
     float diffuse=dot(N,sun);
     if(kind==1)col*=mix(vec3(.76,.95,1.05),vec3(1.16,1.09,.83),sky);
     float scatter=passLight*(${leafOptics.scatter}*max(0.,-diffuse)+.43*pow(max(0.,dot(-V,sun)),3.));
     col*=vec3(.55,.61,.67)+.24*sky+vec3(1.,.93,.71)*(.53*max(0.,diffuse)*(.38+.62*sky)+scatter);
   }else if(kind==3||(kind>=8&&kind<30)){
     vec3 face=cross(dFdx(chart),dFdy(chart));
     vec3 N=face*inversesqrt(max(dot(face,face),1e-18));
     if(dot(V,N)<0.)N=-N;
     if(kind==10||kind==11){
       // Survey walls lie on a metre grid. Select the material plane
       // from the face, without feeding tiny derivative errors into UVs.
       vec3 a=abs(N);
       N=a.x>max(a.y,a.z)?vec3(sign(N.x),0,0):a.z>a.y?vec3(0,0,sign(N.z)):vec3(0,sign(N.y),0);
     }
     if(kind==3){
     vec3 weight=pow(abs(N),vec3(4.));
     weight/=dot(weight,vec3(1.));
     float grain=dot(weight,vec3(texture(waterTile,chart.zy/22.).r,
          texture(waterTile,chart.xz/21.).r,texture(waterTile,chart.xy/23.).r))
          +.52*texture(waterTile,(chart.xz+chart.y*vec2(.3,-.7))/6.).r;
     float light=.5+.69*max(0.,dot(N,sun))+.12*N.y;
     col*=light*(.68+.47*grain);
     // Exposed risers show soil and strata instead of stretching the turf.
     float wall=1.-smoothstep(.12,.74,abs(N.y));
     float strata=.92+.08*fract(sin(floor(chart.y*1.6)*27.4)*183.19);
     col=mix(col,vec3(.285,.225,.193)*light*strata*(.78+.28*grain),wall*.82);
     col+=vec3(.024,.032,.048)*(1.-N.y);
     }else{
       if(kind>=10)col=londonBlocks(chart,N,col,kind,detail,sun,V);
       else col*=.59+.49*max(0.,dot(sun,N))+.08*max(0.,N.y);
     }
     ${globe?openings:''}
   }else if(kind==4){
     if(detail.z<.02)discard;
     col=coastSurface(chart.xz*.013,clock,vec3(0,1,0),V,sun,2.8,vec3(.52,.67,.6),.31*(1.-smoothstep(.02,.65,detail.w)),1.);
   }else if(kind==5){
     vec2 uv=vec2(detail.x*1.3,detail.y*1.5-clock*.64);
     float flow=texture(waterTile,uv).r+.34*texture(waterTile,uv*2.8).r;
     if(detail.y>.8&&flow<(detail.y-.8)*1.4)discard;
     col=coastTint(col,2.45,.24*flow,.18*flow,.14,flow);
   }else if(kind==33){
     vec3 face=cross(dFdx(chart),dFdy(chart));
     vec3 N=face*inversesqrt(max(1e-17,dot(face,face)));
     float key=max(0.,dot(N,sun));
     col*=detail.w*(vec3(.84,.81,.92)+vec3(.28,.27,.21)*key);
     if(detail.z==1.)col=tint*1.36;
     if(detail.z==2.)col=tint*(.68+detail.x*.97);
     if(detail.z==3.||detail.z==4.)col=tint*(.54+1.32*step(.52,fract(detail.y*2.85+detail.z*.5)));
     if(detail.z==6.)col=tint;
     if(detail.z>=7.){
       float phase=mod(detail.y,16.);
       float activeLamp=phase<8.5?9.:phase<9.5?8.:7.;
       col=tint*(activeLamp==detail.z?1.36:.17);
     }
   }else if(kind==30){
     float slope=length(vec2(dFdx(detail.y),dFdy(detail.y)));
     float bubbles=texture(waterTile,chart.xz/403.+clock*.025).r;
     float cap=smoothstep(.18,1.27,detail.x+.004*slope+.41*bubbles);
     vec3 normal=normalize(cross(dFdx(chart),dFdy(chart)));
     float lighting=.5+.5*dot(normal*sign(normal.y),sun);
     float breakup=texture(waterTile,chart.xz/162.+detail.y*.002-clock*.071).r;

     col=coastSurface(chart.xz*.0015,clock,normal*sign(normal.y),V,sun,9.,vec3(.43,.67,.62),cap,1.);
     ${globe?`
     // Displaced basin water and froth around the moving hull.
     float activity=max(detail.x,smoothstep(1.5,24.,detail.y));
     crestAlpha=.82*smoothstep(.04,.55,activity)*detail.w*(.32+.68*cap);
     if(crestAlpha<.015)discard;
     col=mix(col,vec3(.90,.98,1.),cap*.8);`:''}
   }else if(kind==32){
     vec2 uv=vec2(chart.x*.006,detail.y*.00092+clock*.23);
     float flow=texture(waterTile,uv).r+.38*texture(waterTile,uv*2.6).r;
     float edge=abs(detail.x);
     if(flow<.18+.52*edge*edge)discard;
     col=coastTint(vec3(.38,.65,.62),2.2,smoothstep(.3,1.15,flow),.09,.18,flow);
   }else if(kind==31){
     if(dot(detail.yz,detail.yz)>=1.)discard;
     vec4 cloud=foamVolume(detail.yz,clock*.7+dot(chart.xz,vec2(.008,.039)));
     float mist=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
     if(mist>cloud.a)discard;
     col=cloud.rgb;
   }else if(kind==7)col+=vec3(.25,.22,.15)*sin(detail.w*26.-clock*9.);
   float opacity=kind==4?.92:kind==5||kind==32?.91:kind==30?crestAlpha:1.;
   ${globe?`
   if(treeBatch?(forestDeck&&hdForeground(mageWindow)):((kind==3||kind==33)&&hdBlocker(mageWindow,false)))discard;
   if(kind<30)col*=groundShadow(deckFromEye);
   out_FragColor=vec4(col,opacity);`:`
   float fog=clamp((length(surfaceView)-range*.8)/max(480.,range*.78),0.,1.);
   col=mix(col,vec3(.084,.274,.319),fog*.59);
   frag=vec4(col,opacity);`}
 }`;
}
