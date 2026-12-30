import {rayWater} from '../water/ray.js';
import {optics} from '../water/coast.js';
import {side,spacing} from '../weather/air.js';
// The displaced near grid feeds the same optical pass as the far globe.
export const waterSource=`
${optics}
${rayWater}
float reflectedFire(vec4 lamp,vec2 sp,vec3 V,vec3 N){
  if(lamp.w<=0.)return 0.;
  vec3 ray=vec3(lamp.x-sp.x,lamp.z,sp.y-lamp.y);
  vec3 L=normalize(ray);
  float reflected=pow(max(dot(reflect(-L,N),V),0.),21.);
  float transmitted=pow(max(dot(refract(-L,N,.75),-V),0.),5.);
  return fireFalloff(sp,lamp)*(.23+reflected*3.+transmitted*.67);
}
vec3 anyWater(vec3 eye,vec3 up,vec3 east,vec3 north,float lake,vec3 breaker,float opticalDepth,vec3 bottom){
  vec3 toCam=vec3(dot(eye,east),dot(eye,up),-dot(eye,north));
  float dist=length(toCam);
  vec3 V=toCam/dist;
  vec2 vXZ=awCamera-vec2(dot(eye,awEast),dot(eye,awSouth));
  vec3 uSunDir=vec3(dot(sunWorld,east),dot(sunWorld,up),-dot(sunWorld,north));
  vec3 Nrm=vec3(0.,1.,0.);
    vec2 p=vXZ*vec2(1.,-1.);
    vec2 airPos=airEye-vec2(dot(eye,east),dot(eye,north));
    vec2 wind=airWind;
    if(length(airPos)<117.&&microWeight>.01){
      vec2 gust=(textureLod(localMap,.5+airPos/${(side*spacing).toFixed(1)},0.).rg*255.-128.)/3.;
      wind=mix(wind,gust,1.-smoothstep(85.,117.,length(airPos)));
    }
    vec2 ray=vec2(dot(eye,awEast),-dot(eye,awSouth))/max(.001,dist);
    vec3 rgb=waveColor(V,uSunDir,p,ray,wind,lake,breaker,dist,opticalDepth,bottom);
    if(spellEye.z>.5&&dist<550.){
      vec2 sp=spellEye.xy-vec2(dot(eye,spellEast),dot(eye,spellNorth));
      rgb+=vec3(1.,.31,.053)*(reflectedFire(fireOne,sp,V,Nrm)+reflectedFire(fireTwo,sp,V,Nrm)+
        reflectedFire(fireThree,sp,V,Nrm));
    }
    return rgb;
}`;
