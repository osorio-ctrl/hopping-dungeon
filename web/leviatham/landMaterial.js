import {spillVertex,spillFragment} from './spill.js';
import {scale as townScale} from './londonDeck.js';
import {reach} from './hills.js';
import {shadeHeader,shadeSource} from '../mage/shadows.js';
import {treeAperture} from '../mage/visibility.js';
import {scarShader} from './scars.js';
import {foamVolume} from '../water/aeration.js';
import {openings,glazing} from './glazing.js';
import {brickwork} from './brickwork.js';
import {optics} from '../water/coast.js';
// Same surface and botanical materials in WebGL and Cesium. Only the
// projection and the packing of the articulated spine differ.
import {plantWind} from '../flora/wind.js';
import {count} from './motion.js';

export const attributes={site:0,tone:1,spray:2,base:3,placement:4,carForward:5,carUp:6};
export function landVertex(globe,fixed=null){
 return `
 in vec3 site;
 in vec4 tone;
 in vec4 spray;
 in vec4 base;
 in vec4 placement;
 in vec3 carForward,carUp;
 ${globe?`out vec3 deckFromEye;
 uniform vec4 course;
 uniform vec3 centres[${count}],tangents[${count}],dorsals[${count}];
 uniform vec3 roomEye;
 uniform bool flatCity;
 uniform vec2 deckWind;
 uniform float clock,deckAltitude,deckDamp;`:`layout(std140) uniform Spine{mat4 chain[${count}];};`}
 uniform bool localDeckSea;
 uniform sampler2D waterTile;
 out vec3 tint,chart,surfaceView;
 out vec4 detail;
 flat out int kind;
 ${plantWind}
 void main(){
   kind=${fixed??"int(tone.w)"};
   if((kind==0||kind==9)&&base.w<0.){gl_Position=vec4(2.,2.,2.,1.);return;}
   float angle=placement.x;
   mat2 rotation=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
   vec3 p=site;
   if(kind<3)p=site.xzy;
   vec2 offset=vec2(0.);
   vec3 color=tone.rgb;
   detail=spray;
   if(kind<3||kind==6){
     p.xz=rotation*p.xz;
     float phase=angle+clock*1.73+dot(base.xz,vec2(.063,.082));
     float gust=sin(phase)+.32*sin(phase*2.12+p.z*8.);
     if(kind==0&&spray.y==-6.){
       vec3 plant=p.xzy;
       vec2 breeze=${globe?'deckWind':'vec2(1.,.36)'};
       if(!swayPlant(plant,spray.x,angle,max(base.w,.01),clock,breeze)){
         gl_Position=vec4(2.,2.,2.,1.);return;
       }
       p=plant.xzy;
     }else p.xz+=vec2(1.,.36)*p.y*p.y*gust*(kind==6?.21:.028);
     if(kind==1||kind==2){
       float roll=spray.z+gust*.09;
       offset=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*spray.xy*base.w;
       detail.xy=(vec2(mod(spray.w,4.),3.-floor(spray.w*.25))+sign(spray.xy)*.48+.5)*.25;
       color*=.66+.46*p.y+.14*p.x;
     }
     ${globe?`
     if(kind==0&&placement.y<=-19.&&roomEye.x>0.){
       bool tuft=placement.y< -200.;
       float edge=-placement.y-(tuft?200.:0.);
       float d=length(base.xz-roomEye.xz);
       float growth=1.-smoothstep(edge*(.61+.13*fract(angle*3.3)),edge,d);
       if(tuft)growth*=smoothstep(18.,30.,d);
       if(growth<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
       p*=growth;
     }`:''}
     p=base.xyz+base.w*p;
   }else if(kind==5){
     ${spillVertex}
   }
   if(kind==9&&spray.w<0.){
     if(spray.y>1.5&&spray.y<4.5)p.x+=.12*spray.x*spray.x*sin(clock*1.42+base.x*.7+base.z*.5);
     if(placement.y< -1.5)p.yz=vec2(-p.z,p.y);
     p.xz=rotation*p.xz;
     p=base.xyz+base.w*p;
   }else if(kind==35){
     color=mod(floor(placement.x/vec3(65536.,256.,1.)),256.)/255.;
     if(base.w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
     detail.w=1.-placement.y;
     p.y*=base.w;p+=base.xyz;kind=3;
   }
   if(kind==0&&spray.w==0.){
     color*=vec3(.77,.91,.71)*(.64+.42*site.z+.19*sin(angle*21.));
   }
   if(kind==36){
     // Rest-space fragments use the same spine interpolation as uncut roots.
     vec3 axis=carUp;
     vec3 side=vec3(-sin(placement.z),0.,cos(placement.z));
     vec3 right=normalize(cross(axis,side));
     vec3 forward=cross(right,axis);
     vec3 d=site*carForward;
     d.xy=rotation*d.xy;
     p=base.xyz+mat3(right,forward,axis)*d;
     color=mod(floor(base.w/vec3(65536.,256.,1.)),256.)/255.;
     kind=8;
   }
   if(kind==34){
     // London kit instance in metres. Pitch the long axis, then turn in XZ.
     p*=carForward;
     float material=placement.w;
     if(material<0.){
       // Offset the shared endpoints of both lanes and the ironwork.
       p.z+=carUp.z;
       p.x+=mix(carUp.x,carUp.y,site.x+.5)*p.z;
       p.y+=site.x*placement.z;
       material=-material-1.;
     }else{
       float c=cos(placement.z),s=sin(placement.z);
       p.xy=mat2(c,s,-s,c)*p.xy;
     }
     vec3 local=site*carForward/${townScale};
     vec2 faceUV=spray.x==1.?local.xz:vec2(spray.x==2.?local.x:local.z,local.y);
     vec2 label=vec2(spray.x==2.?site.x*sign(site.z):-site.z*sign(site.x),-site.y)+.5;
     detail=vec4(material>=8.?label:faceUV,material,7.);
     p.xz=rotation*p.xz;
     p+=base.xyz;
     color=mod(floor(base.w/vec3(65536.,256.,1.)),256.)/255.;
     kind=material==6.?9:8;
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
   ${globe?`
   if(flatCity){
     basis=mat3(vec3(1,0,0),vec3(0,0,1),vec3(0,-1,0));
     world=p;frame=mat3(1.);cam=transpose(basis)*czm_inverseModelView[3].xyz;
   }
   if(!flatCity&&roomEye.x>0.&&(kind==0||kind==3||kind==9)){
     float altitude=deckAltitude+(basis*world).z;
     float flood=1.-smoothstep(-1.,.12,altitude);
     if(kind==3){
       color*=mix(vec3(1.),vec3(.68,.8,.86),max(flood,deckDamp));
       if(flood>0.&&altitude>-45.)
         color+=vec3(.035,.09,.085)*flood*max(0.,sin(p.x*.81+p.z*1.26+clock*1.82));
     }else if(flood>0.){
       float root=max(0.,p.y-base.y);
       world+=frame[0]*min(1.4,.12*root)*sin(clock*1.32+base.x*.33+base.z*.25)*flood;
     }
   }`:''}
   if(kind==4){
     // Clip per fragment so a pitching whale can be partly submerged.
     detail.z=${globe?'deckAltitude+(basis*world).z':'world.y'};
     // A small inset behind the local wave pass leaves a watertight
     // fallback where the wave mask ends, including across LOD seams.
     if(localDeckSea)world-=frame[1]*(.42*(1.-smoothstep(40.,78.,length(cam-world))));
   }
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

export function landFragment(globe,fixed=null){
 return `
 uniform sampler2D leafSheet,waterTile,townSheet;
 uniform bool localDeckSea;
 uniform vec2 meadowCenter;
 ${globe?'uniform sampler2D riverSlopes;uniform float rippleStrength;':''}
 ${globe?shadeHeader+shadeSource+'in vec3 deckFromEye;uniform float clock;':'out vec4 frag;'}
 in vec3 tint,chart,surfaceView;
 in vec4 detail;
 ${fixed===0?'const int kind=0;':fixed===35?'const int kind=3;':'flat in int kind;'}
 ${optics}
 ${foamVolume}
 ${glazing}
 ${globe?'uniform vec3 roomEye;uniform bool insideLake;'+scarShader+'uniform vec4 mageWindow;'+treeAperture:''}
 ${brickwork}
 void main(){
   ${globe?'if(((kind>=8&&kind<=9&&detail.w==7.)||(kind>=10&&kind<30))&&missingCity(chart))discard;':''}
   // The coarse top is tagged 0 and its underside 1. The shared rim
   // interpolates between them. Near columns (2) already seal that drop.
   if(kind==3&&detail.w<.99999&&all(lessThan(abs(chart.xz-meadowCenter),vec2(${reach-.001}))))discard;
   vec3 col=tint;
   vec3 sun=normalize(vec3(-.48,.82,.38));
   vec3 V=normalize(surfaceView);
   float crestAlpha=.95;
   if(kind==1||kind==2){
     vec4 leaf=texture(leafSheet,detail.xy);
     if(leaf.a<.36)discard;
     col*=leaf.rgb*(kind==2?1.32:.87);
     col+=vec3(.52,.31,.04)*max(0.,leaf.r-leaf.b);
   }else if(kind==3||(kind>=8&&kind<30)){
     vec3 face=cross(dFdx(chart),dFdy(chart));
     vec3 N=face*inversesqrt(max(dot(face,face),1e-18));
     if(dot(V,N)<0.)N=-N;
     if(kind==3){
     vec3 weight=pow(abs(N),vec3(4.));
     weight/=dot(weight,vec3(1.));
     float grain=dot(weight,vec3(texture(waterTile,chart.zy/22.).r,
          texture(waterTile,chart.xz/21.).r,texture(waterTile,chart.xy/23.).r))
          +.52*texture(waterTile,(chart.xz+chart.y*vec2(.3,-.7))/6.).r;
     float light=.5+.69*max(0.,dot(N,sun))+.12*N.y;
     // Continue the meadow across distant treads with world-locked
     // patches. Only tint green survey samples, leaving rock faces alone.
     if(detail.w==0.)col*=.69;
     float meadow=smoothstep(.005,.085,col.g-col.b)*smoothstep(-.02,.04,col.g-col.r);
     float canopy=texture(waterTile,floor(chart.xz*1.5)/99.).r;
     vec3 sward=vec3(.095,.245,.113)*(.68+.57*canopy+.19*grain);
     col=mix(col,sward,meadow*(.46+.47*max(0.,N.y)));
     if(detail.w>2.5){
       // Half-metre setts, slate edging and brass inlays, anchored to
       // the whale rather than to the camera or an individual road.
       bool kerb=detail.w>3.5;
       vec2 grid=chart.xz*2.;
       vec2 cell=floor(grid);
       vec2 uv=abs(fract(grid)-.5);
       float seed=fract(sin(dot(cell,vec2(41.71,73.16)))*419.31);
       float line=max(uv.x,uv.y);
       float seam=smoothstep(.427,.493,line);
       float pearl=1.-smoothstep(.115,.16,abs(uv.x+uv.y-.48));
       float star=1.-smoothstep(.04,.085,abs(uv.x+uv.y-.29));
       vec3 stone=kerb?vec3(.25,.29,.33):mix(vec3(.56,.46,.38),vec3(.78,.68,.54),seed);
       if(kerb)stone=mix(stone,vec3(.96,.69,.31),pearl*.75);
       else if(mod(cell.x+cell.y,4.)==0.)stone=mix(stone,vec3(.33,.39,.41),star*.92);
       stone=mix(stone,vec3(.16,.15,.15),seam);
       float nearPattern=1.-smoothstep(.085,.56,max(fwidth(grid.x),fwidth(grid.y)));
       col=mix(vec3(.39,.34,.30),mix(kerb?vec3(.32,.32,.3):vec3(.65,.55,.45),stone,nearPattern),abs(N.y));
     }
     col*=light*(.68+.47*grain);
     col+=vec3(.04,.065,.091)*(1.-N.y);
     }else{
       if(kind==8&&detail.w==7.){
         float m=floor(detail.z+.5);
         if(m==7.)col=londonGlass(vec3(.16,.28,.36),dot(N,V),dot(reflect(-V,N),sun),chart.y*.3).rgb;
         else if(m>0.){
           vec2 period=m==1.?vec2(1.84,1.04):m==2.?vec2(2.16):m==3.?vec2(2.6,1.25):m==4.?vec2(3.):vec2(1.8);
           vec2 uv=m>=8.?detail.xy:detail.xy/period;
           vec2 cell=vec2(mod(m,16.),floor(m/16.));
           vec2 st=(cell+(4.+120.*(m>=8.?clamp(uv,0.,1.):fract(uv)))/128.)/16.;
           float lod=clamp(log2(max(1.,120.*max(length(dFdx(uv)),length(dFdy(uv))))),0.,5.);
           vec3 dye=textureLod(townSheet,st,lod).rgb;
           col*=mix(m>=8.?dye:dye*1.11,m>=8.?vec3(.55,.44,.31):vec3(.93),smoothstep(3.,5.,lod));
         }
         col*=.69+.43*max(0.,dot(sun,N))+.08*max(0.,N.y);
       }
       else if(kind>=10)col=londonBlocks(chart,N,col,kind,detail,sun,V);
       else if(kind==9&&detail.w<0.)col*=.82+.27*N.y+.23*max(0.,dot(sun,N));
       else if(kind==9)col=col*1.35+vec3(.16,.1,.03);
       else col*=.59+.49*max(0.,dot(sun,N))+.08*max(0.,N.y);
     }
     ${globe?openings:''}
   }else if(kind==4){
     ${globe?'if(insideLake)discard;':''}
     if(detail.z<0.)discard;
     // Use optical depth in the open lake instead of treating every
     // fragment as a shallow shelf, even above the shaft to the heart.
     float bank=1.-smoothstep(.02,.65,detail.w);
     vec2 waterUV=chart.xz*.11;
     float path=mix(17.,2.8,bank);
     vec2 slope=coastBend(waterUV,clock);
     vec3 n=normalize(vec3(.12*slope.x,1.,.12*slope.y));
     float f=pow(1.-clamp(dot(n,V),0.,1.),4.);
     float glint=pow(clamp(dot(n,normalize(V+sun)),0.,1.),95.);
     // The near pass already models sky reflections. Match its blue
     // scatter here before the atmosphere adds haze and directional light.
     col=coastTint(vec3(.52,.67,.6),path,.22*bank,.32*glint,.035+.29*f,0.);
     col*=vec3(.84,.89,.92);
   }else if(kind==5){
     ${spillFragment}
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
   float opacity=kind==5||kind==32?.91:kind==30?crestAlpha:1.;
   ${globe?`
   if((kind==0||kind==8||kind==9)&&treeHole())discard;
   if(kind<30)col*=groundShadow(deckFromEye);
   out_FragColor=vec4(col,opacity);`:`
   float fog=clamp((length(surfaceView)-range*.8)/max(480.,range*.78),0.,1.);
   col=mix(col,vec3(.084,.274,.319),fog*.59);
   frag=vec4(col,opacity);`}
 }`;
}
