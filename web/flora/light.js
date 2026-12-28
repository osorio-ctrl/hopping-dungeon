import {leafAtlas} from './leaves.js';
import {biomes} from './catalog.js';
import {clamp} from '../world.js';

// Project the planted instances along the light direction onto a shared plane.
// World-space projection in the composite restores the receiver's actual height.
export function forestLight(C,context,woods,mobile){
  const canvas=document.createElement('canvas'),n=mobile?512:768;
  canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d');
  const shadow=new C.Texture({context,width:n,height:n,flipY:false});
  const uniforms={woodMap:woods.texture,woodWindow:woods.window,canopyShadow:shadow,
    canopyEye:new C.Cartesian3(),forestBasis:new C.Matrix3(),forestLight:new C.Cartesian4()};
  const light=uniforms.forestLight;
  let previous,lastX,lastY;
  function project(plan,sun,batches){
    C.Matrix4.getMatrix3(plan.inverse,uniforms.forestBasis);
    const s=C.Matrix3.multiplyByVector(uniforms.forestBasis,sun,new C.Cartesian3());
    const x=s.x/Math.max(.32,s.z),y=s.y/Math.max(.32,s.z);
    if(previous===plan&&Math.hypot(x-lastX,y-lastY)<.018)return;
    previous=plan;lastX=x;lastY=y;
    const scale=n/112;
    ctx.setTransform(scale,0,0,scale,n/2,n/2);
    ctx.clearRect(-56,-56,112,112);
    const atlas=leafAtlas();
    let cover=0;
    function stamp(u,v,r,tile,opacity){
      if(Math.abs(u)>56+r||Math.abs(v)>56+r)return;
      ctx.globalAlpha=opacity;
      ctx.drawImage(atlas,tile%4*256,Math.floor(tile/4)*256,256,256,u-r,v-r,2*r,2*r);
    }
    for(const [key,b] of batches){
      if(key<0)continue;
      const species=biomes[Math.floor(key/20)].species[key%10];
      const tree=key%10<5,roots=b.roots;
      for(let i=0;i<roots.length;i+=8){
        const [u,v,z,h,a,,dry]=roots.subarray(i,i+7);
        const r=h*species.width*.5;
        const px=u-z*x,py=v-z*y;
        if(tree&&Math.hypot(u,v)<30&&dry===0)cover+=r*r;
        if(tree){
          if(Math.abs(px)>60+h*3||Math.abs(py)>60+h*3)continue;
          ctx.globalAlpha=.75;ctx.lineWidth=h*.041;ctx.lineCap='round';
          ctx.beginPath();ctx.moveTo(px,py);
          ctx.lineTo(px+h*(dry===2?Math.cos(a):-x*.67),py+h*(dry===2?Math.sin(a):-y*.67));ctx.stroke();
          stamp(u,v,h*.086,1,.89);
          if(dry)continue;
          for(let j=0;j<5;j++){
            const l=h*(.61+.075*j);
            stamp(px-x*l+Math.cos(a+j*2.4)*r*.43,py-y*l+Math.sin(a+j*2.4)*r*.43,r*.54,j%3,.68);
          }
        }else{
          stamp(px-x*h*.48,py-y*h*.48,Math.max(.25,r*1.2),3,.89);
          stamp(u,v,r*.66,0,.67);
        }
      }
    }
    shadow.copyFrom({source:canvas});
    C.Cartesian4.fromElements(x,y,clamp(cover/1300,0,1),1,light);
  }
  return {uniforms,project,hide(){light.w=0;previous=null;},destroy(){shadow.destroy();}};
}

export const woodlandSource=`
uniform sampler2D woodMap;
uniform vec4 woodWindow;
uniform sampler2D canopyShadow;
uniform mat3 forestBasis;
uniform vec3 canopyEye;
uniform vec4 forestLight;
float canopy(vec2 p){
  vec2 uv=.5+p/112.;
  float edge=max(abs(uv.x-.5),abs(uv.y-.5));
  return texture(canopyShadow,uv).a*(1.-smoothstep(.38,.5,edge));
}
vec3 shafts(vec3 col,vec3 ray,float depth,float sun,float direct){
  if(forestLight.w<.5||beam.w<.001)return col;
  vec3 dir=forestBasis*ray;
  vec2 axis=dir.xy-dir.z*forestLight.xy;
  vec2 start=canopyEye.xy-canopyEye.z*forestLight.xy;
  float light=beam.w*mix(.14,1.,direct);
  vec2 sway=vec2(sin(clockInfo.x*1.3),cos(clockInfo.x*1.4))*.09;
  float haze=forestLight.z;
  float dist=min(depth,80.);
  vec3 pos=canopyEye+dir*dist;
  if(depth<80.){
    vec2 p=start+axis*dist;
    float shade=canopy(p+sway);
    float detail=texture(turbulence,fract(p*.047+sway*.015)).r;
    shade=smoothstep(.16,1.,shade+shade*(detail-.5)*.62);
    float under=1.-smoothstep(6.,24.,pos.z);
    float weight=light*under*(1.-smoothstep(38.,55.,length(pos.xy)));
    vec3 pigment=mix(vec3(1.29,1.19,.89),vec3(.57,.72,.78),shade);
    col*=mix(vec3(1.),pigment,weight);
    col+=weight*vec3(.092,.074,.02)*(1.-shade);
  }
  if(haze<.01)return col;
  float forwardLight=pow(max(0.,dot(ray,beam.xyz)),4.);
  float len=min(dist,44.);
  float sum=0.;
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  for(int j=0;j<12;j++){
    float t=(float(j)+jitter)*len/12.;
    vec3 q=canopyEye+dir*t;
    float inside=(1.-smoothstep(11.,29.,q.z))*(1.-smoothstep(34.,53.,length(q.xy)));
    float illum=1.-smoothstep(.15,.95,canopy(start+axis*t+sway));
    sum+=inside*illum;
  }
  float mist=haze*light*(1.-smoothstep(9.,45.,canopyEye.z));
  col=mix(col,(sun>0.?vec3(.37,.61,.59):vec3(.07,.135,.235)),mist*.62*(1.-exp(-dist*.024)));
  col+=(sun>0.?vec3(1.,.91,.54):vec3(.32,.56,1.))*sum/12.*haze*light*(.27+.54*forwardLight)*(1.-exp(-len*.059));
  return col;
}
// Crown-scale noise and landscape-scale stands on the original terrain.
// Geographic UVs use a packed local IGBP window, never the camera heading.
vec3 forestHills(vec3 col,vec3 world,float dist,float sun){
  if(woodWindow.w<.5||dist<92.||dist>165000.)return col;
  vec3 up=normalize(world*vec3(1.,1.,1.0067395));
  float h=dot(world,up)-6378137.*sqrt(1.-.00669438*up.z*up.z);
  float limit=clamp(4650.-max(0.,degrees(asin(abs(up.z)))-22.)*99.,120.,4650.);
  if(h<1.5||h>limit+100.)return col;
  vec2 delta=vec2(degrees(atan(up.y,up.x))-woodWindow.x,woodWindow.y-degrees(asin(up.z)));
  delta.x-=360.*floor(delta.x/360.+.5);
  vec2 uv=delta*woodWindow.z;
  float extent=max(abs(uv.x),abs(uv.y));
  if(extent>.5)return col;
  vec3 p=world*.001;
  vec2 warp=vec2(field3(p*3.),field3(p*5.1+3.))-.5;
  float mask=texture(woodMap,.5+uv+warp*.0025).r;
  float d=field3(p*1.4);
  float forest=smoothstep(.18,.81,mask+.47*(d-.5));
  forest*=(1.-smoothstep(.37,.49,extent))*smoothstep(110.,215.,dist)*(1.-smoothstep(78000.,165000.,dist));
  forest*=smoothstep(1.5,6.,h)*(1.-smoothstep(limit-230.,limit+90.,h));
  if(forest<.01)return col;
  float rough=field3(p*19.);
  float tops=mix(field3(p*81.),rough,smoothstep(1200.,6000.,dist));
  float detail=mix(tops,field3(p*255.),.32*(1.-smoothstep(450.,2600.,dist)));
  float value=mix(detail,.68*d+.32*rough,smoothstep(4100.,26500.,dist));
  vec3 green=mix(vec3(.035,.164,.139),vec3(.26,.54,.18),smoothstep(.16,.84,value));
  green+=vec3(.13,.11,.016)*smoothstep(.57,.83,tops)*(1.-smoothstep(700.,3700.,dist));
  green*=.57+.44*max(0.,sun)+.52*(d-.5);
  return mix(col,green*mix(vec3(1.),col*2.,.38),forest*mix(.49,.87,smoothstep(950.,2650.,dist)));
}`;
