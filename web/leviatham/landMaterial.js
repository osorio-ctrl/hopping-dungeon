import {waterLighting} from '../anywater/lighting.js';
// Same surface and botanical materials in WebGL and Cesium. Only the
// projection and the packing of the articulated spine differ.
import {count} from './motion.js';

export const attributes={site:0,tone:1,spray:2,base:3,placement:4};
export function landVertex(globe){
 return `
 in vec3 site;
 in vec4 tone;
 in vec4 spray;
 in vec4 base;
 in vec2 placement;
 ${globe?`uniform vec4 course;
 uniform vec3 centres[${count}],tangents[${count}];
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
   if(kind<3)p=site.xzy;
   vec2 offset=vec2(0.);
   vec3 color=tone.rgb;
   detail=spray;
   if(kind<3||kind==6){
     p.xz=rotation*p.xz;
     float phase=angle+clock*1.73+dot(base.xz,vec2(.063,.082));
     float gust=sin(phase)+.32*sin(phase*2.12+p.z*8.);
     p.xz+=vec2(1.,.36)*p.y*p.y*gust*(kind==6?.21:.028);
     if(kind==1||kind==2){
       float roll=spray.z+gust*.09;
       offset=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*spray.xy*base.w;
       detail.xy=(vec2(mod(spray.w,4.),3.-floor(spray.w*.25))+sign(spray.xy)*.48+.5)*.25;
       color*=.66+.46*p.y+.14*p.x;
     }
     p=base.xyz+base.w*p;
   }else if(kind==4){
     p.y+=1.8*(textureLod(waterTile,p.xz/51.+clock*vec2(.062,.029),0.).r-.5)
        +.23*sin(.19*p.x+.26*p.z+clock*1.83);
   }else if(kind==5){
     p.z+=spray.y*(1.3*sin(p.x*1.78-clock*3.)+.6*sin(p.y*.2+clock*4.));
   }
   chart=p;
   float x=clamp(placement.y<0.?p.x:placement.y,0.,14400.);
   int n=min(${count-2},int(x*.005));
   float f=x*.005-float(n);
   ${globe?`
   vec3 dir=normalize(mix(tangents[n],tangents[n+1],f));
   vec3 lateral=normalize(cross(dir,vec3(0.,1.,0.)));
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
   vec3 world=origin+frame*vec3(p.x-x,p.yz);
   surfaceView=transpose(frame)*(cam-world);
   tint=color;
   ${globe?`
   vec4 ec=czm_modelView*vec4(basis*world,1.);
   ec.xy+=offset;
   gl_Position=czm_projection*ec;`:`
   vec3 v=world-eye+right*offset.x+up*offset.y;
   float depth=dot(v,look),nearZ=max(.65,range*.0004);
   gl_Position=vec4(dot(v,right)*size.y/size.x/zoom,dot(v,up)/zoom,depth*(1.+nearZ/66000.)-2.*nearZ,depth);`}
 }`;
}

export function landFragment(globe){
 return `
 uniform sampler2D leafSheet,waterTile;
 ${globe?'uniform float clock;':'out vec4 frag;'}
 in vec3 tint,chart,surfaceView;
 in vec4 detail;
 flat in int kind;
 ${waterLighting}
 void main(){
   vec3 col=tint;
   vec3 sun=normalize(vec3(-.48,.82,.38));
   vec3 V=normalize(surfaceView);
   if(kind==1||kind==2){
     vec4 leaf=texture(leafSheet,detail.xy);
     if(leaf.a<.36)discard;
     col*=leaf.rgb*(kind==2?1.32:.87);
     col+=vec3(.52,.31,.04)*max(0.,leaf.r-leaf.b);
   }else if(kind==3||kind==8||kind==9){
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
     col*=light*(.68+.47*grain);
     col+=vec3(.04,.065,.091)*(1.-N.y);
     }else{
       if(kind==8){
         if(abs(N.y)>.58)col=mix(col,vec3(.31,.36,.41),.73);
         else{
           vec2 bay=vec2(abs(N.x)>.707?chart.z:chart.x,chart.y-1110.)/vec2(6.19,9.67);
           vec2 cell=abs(fract(bay)-.5);
           float pane=(1.-smoothstep(.235,.30,cell.x))*(1.-smoothstep(.20,.29,cell.y));
           pane=mix(pane,.29,smoothstep(.20,.70,length(fwidth(bay))));
           col=mix(col,vec3(.19,.32,.41),pane);
         }
       }
       col*=.59+.49*max(0.,dot(sun,N))+.08*max(0.,N.y);
     }
   }else if(kind==4){
     vec2 a=chart.xz/49.+vec2(.067,.023)*clock;
     vec2 b=chart.zx/17.-vec2(.022,.058)*clock;
     vec2 dx=vec2(.016,0.);
     float h=texture(waterTile,a).r+.47*texture(waterTile,b).r;
     vec2 d=vec2(texture(waterTile,a+dx).r-texture(waterTile,a-dx).r,
                 texture(waterTile,a+dx.yx).r-texture(waterTile,a-dx.yx).r);
     vec3 N=normalize(vec3(2.3*d.x,1.,2.3*d.y));
     vec3 ambient,beam;
     float nl;
     vec3 light=waterRadiance(V,N,sun,vec3(0.,h-.62,0.),.014,ambient,beam,nl);
     float foam=(1.-smoothstep(.01,.24,detail.w))*smoothstep(.64,1.2,h);
     light+=tint*(.08+.40*(1.-detail.w)+.11*h)+.52*foam*uFoamTint;
     col=pow(light/(light+.63),vec3(.54));
   }else if(kind==5){
     vec2 uv=vec2(detail.x*1.3,detail.y*1.5-clock*.64);
     float flow=texture(waterTile,uv).r+.34*texture(waterTile,uv*2.8).r;
     if(detail.y>.55&&flow<(detail.y-.55)*2.66)discard;
     col*=.69+.76*flow;
   }else if(kind==7)col+=vec3(.25,.22,.15)*sin(detail.w*26.-clock*9.);
   ${globe?'out_FragColor=vec4(col,1.);':`
   float fog=clamp((length(surfaceView)-range*.8)/max(480.,range*.78),0.,1.);
   col=mix(col,vec3(.084,.274,.319),fog*.59);
   frag=vec4(col,1.);`}
 }`;
}
