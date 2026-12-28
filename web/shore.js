import {surf} from './weather/surf.js';
import {surfaceHeight} from './grass/horizon.js';

// Distances in grid steps to land, water and abrupt rocky banks. Only the
// material consumes these values. Never displace a vertex or move the player.
const side=129,step=3,half=(side-1)/2;
export function coastDistances(heights,n){
  const out=new Uint8Array(n*n*4).fill(255);
  for(let i=0;i<heights.length;i++){
    const h=heights[i];
    if(!Number.isFinite(h))continue;
    const sea=h<.2;
    out[4*i+(sea?1:0)]=0;
    if(!sea&&h>4&&[i-1,i+1,i-n,i+n].some(j=>
      Math.abs(j%n-i%n)<=1&&heights[j]<h-4))out[4*i+2]=0;
  }
  // Two-pass chamfer transform, 10 units per axial step.
  function relax(i,j,d){
    for(let k=0;k<3;k++)out[i+k]=Math.min(out[i+k],out[j+k]+d);
  }
  for(const dir of [1,-1]){
    for(let a=0;a<n*n;a++){
      const i=dir===1?a:n*n-1-a,x=a%n;
      if(x)relax(4*i,4*(i-dir),10);
      if(a<n)continue;
      const j=i-n*dir;
      relax(4*i,4*j,10);
      if(x)relax(4*i,4*(j-dir),14);
      if(x<n-1)relax(4*i,4*(j+dir),14);
    }
  }
  return out;
}

export function shoreline(C,scene,material){
  const globe=scene.globe,u=material.uniforms,point=new C.Cartesian3(),p=new C.Cartographic();
  const info={pending:false,active:false};
  let fluid,texture,previous=0,stress=0;
  let job,anchor,frame,field,settled=false,waitingSince;
  function sample(x,y){
    C.Cartesian3.fromElements((x-half)*step,(y-half)*step,0,point);
    C.Matrix4.multiplyByPoint(job.frame,point,point);
    C.Cartographic.fromCartesian(point,C.Ellipsoid.WGS84,p);
    return surfaceHeight(C,globe,p);
  }
  function tick({lon,lat,range,windAt},height,t){
    u.coastStrength=0;
    if(range>=650||height>120||!Number.isFinite(height)){
      anchor=job=frame=fluid=null;
      waitingSince=undefined;
      info.active=info.pending=settled=false;
      return;
    }
    const center=C.Cartesian3.fromDegrees(lon,lat);
    const moved=!anchor||C.Cartesian3.distance(center,anchor)>54;
    const refined=globe.tilesLoaded&&!settled;
    settled=globe.tilesLoaded;
    // A low-priority neighbour can keep tilesLoaded false indefinitely.
    // Build from resident samples, then refresh once refinement completes.
    if(moved)waitingSince??=t;
    if(refined||(moved&&(settled||t-waitingSince>1800))){
      waitingSince=undefined;
      anchor=center;
      job={frame:C.Transforms.eastNorthUpToFixedFrame(center),row:0};
      // Reject open sea and inland patches before scanning the fine grid.
      let sea=false,land=false;
      for(let y=0;y<side&&!(sea&&land);y+=8)for(let x=0;x<side;x+=8){
        const h=sample(x,y);
        sea||=h<.2;land||=h>=.2;
      }
      if(sea&&land)job.grid=new Float32Array(side*side);
      else frame=job=fluid=null;
    }
    if(job){
      const deadline=performance.now()+1.5;
      do{
        for(let x=0;x<side;x++)job.grid[job.row*side+x]=sample(x,job.row);
      }while(++job.row<side&&performance.now()<deadline);
      if(job.row===side){
        const source={arrayBufferView:coastDistances(job.grid,side),width:side,height:side};
        if(field)field.copyFrom({source});
        else u.coastMap=field=new C.Texture({context:scene.context,source,flipY:false});
        const next=surf(job.grid,source.arrayBufferView,side,step);
        if(frame&&fluid){
          const delta=C.Matrix4.getTranslation(job.frame,point);
          C.Cartesian3.subtract(delta,C.Matrix4.getTranslation(frame,new C.Cartesian3()),delta);
          next.restore(fluid,Math.round(C.Cartesian3.dot(delta,u.coastEast)/step),
            Math.round(C.Cartesian3.dot(delta,u.coastNorth)/step));
        }
        fluid=next;previous=t-90;stress=0;
        frame=job.frame;
        C.Cartesian3.fromElements(frame[0],frame[1],frame[2],u.coastEast);
        C.Cartesian3.fromElements(frame[4],frame[5],frame[6],u.coastNorth);
        job=null;
      }
    }
    info.pending=!!job;
    info.active=!!frame;
    if(!frame)return;
    C.Matrix4.getTranslation(frame,point);
    if(t>=stress){
      const offset=C.Cartesian3.subtract(point,center,new C.Cartesian3());
      fluid.setWind(windAt,C.Cartesian3.dot(offset,u.coastEast),C.Cartesian3.dot(offset,u.coastNorth));
      stress=t+360;
    }
    if(t-previous>=fluid.dt*1000){
      previous=Math.max(previous,t-240);
      while(t-previous>=fluid.dt*1000){
        fluid.step();previous+=fluid.dt*1000;
      }
      const source={arrayBufferView:fluid.encode(),width:side,height:side};
      if(texture)texture.copyFrom({source});
      else u.coastFluid=texture=new C.Texture({context:scene.context,source,flipY:false});
    }
    C.Cartesian3.subtract(scene.camera.positionWC,point,point);
    u.coastOffset.x=C.Cartesian3.dot(point,u.coastEast);
    u.coastOffset.y=C.Cartesian3.dot(point,u.coastNorth);
    u.coastStrength=Math.min(1,(650-range)/240);
  }
  return {tick,info,get fluid(){return fluid;}};
}

export const shoreSource=`
vec3 coastalDetail(vec3 color,vec3 eye,float h,float dist,vec3 up,vec3 east,vec3 north){
  if(coastStrength<=0.||dist>1100.||h>100.)return color;
  vec2 pos=coastOffset-vec2(dot(eye,coastEast),dot(eye,coastNorth));
  float guard=1.-smoothstep(122.,188.,length(pos));
  if(guard<=0.)return color;
  vec3 depths=textureLod(coastMap,.5+pos/${(side*step).toFixed(1)},0.).rgb*76.5;
  float edge=max(0.,depths.r+depths.g-1.5);
  if(edge>30.)return color;
  vec2 p=awLive>.5?awCamera-vec2(dot(eye,awEast),dot(eye,awSouth)):pos;
  float rough=hdNoise(p*.124),small=hdNoise(p*.59);
  float broken=.67*rough+.33*small;
  float cliff=1.-smoothstep(2.,7.+20.*broken,depths.b);
  float front=1.-smoothstep(.25,2.+7.*broken,edge);
  vec4 fluid=textureLod(coastFluid,.5+pos/${(side*step).toFixed(1)},0.);
  float crest=fluid.a*255./64.-1.;
  float flood=smoothstep(.002,.14,fluid.r*.5)*smoothstep(-.08,.04,crest+.2-h);
  vec3 foam=vec3(.86,.96,.99);
  vec3 result=color;
  if(h<.2){
    result=mix(result,vec3(.24,.66,.64),front*(.57-.35*cliff));
    result=mix(vec3(.33,.34,.30),result,smoothstep(0.,.1,fluid.r));
  }else{
    // Work in the local tangent frame to resolve cracks even on vertical
    // faces. Break up both lips of the cliff with the same rock strata.
    vec2 rockUV=p+vec2(.43,-.58)*h;
    float strata=hdNoise(rockUV*vec2(.37,.52)+vec2(.23,.89)*h);
    float chip=hdNoise(rockUV*1.48+vec2(h*.32,h*.24));
    float vein=smoothstep(.035,.15,abs(strata-.44+.16*(chip-.5)));
    vec3 rock=mix(vec3(.22,.235,.285),vec3(.69,.62,.51),.48*strata+.32*chip+.2*rough);
    rock*=.71+.29*vein;
    rock*=clamp(.54+dot(color,vec3(.38,.56,.17)),.62,1.19);
    float rim=1.-smoothstep(2.,8.+19.*broken,edge);
    result=mix(result,rock,.92*rim*cliff);
    result*=1.-.28*fluid.b;
    if(flood>.001)result=mix(result,anyWater(eye,up,east,north),flood);
  }
  float bubbles=fluid.g*(h<.2?1.:flood);
  result=mix(result,foam,smoothstep(.025,.68,bubbles));
  return mix(color,result,coastStrength*guard);
}`;
