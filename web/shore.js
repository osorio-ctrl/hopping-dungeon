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
  let job,anchor,frame,field,settled=false,waitingSince;
  function sample(x,y){
    C.Cartesian3.fromElements((x-half)*step,(y-half)*step,0,point);
    C.Matrix4.multiplyByPoint(job.frame,point,point);
    C.Cartographic.fromCartesian(point,C.Ellipsoid.WGS84,p);
    return surfaceHeight(C,globe,p);
  }
  function tick({lon,lat,range},height,t){
    u.coastStrength=0;
    if(range>=650||height>120||!Number.isFinite(height)){
      anchor=job=frame=null;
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
      else frame=job=null;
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
    C.Cartesian3.subtract(scene.camera.positionWC,point,point);
    u.coastOffset.x=C.Cartesian3.dot(point,u.coastEast);
    u.coastOffset.y=C.Cartesian3.dot(point,u.coastNorth);
    u.coastStrength=Math.min(1,(650-range)/240);
  }
  return {tick,info};
}

export const shoreSource=`
vec3 coastalDetail(vec3 color,vec3 eye,float h,float dist){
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
  float wave=sin(.84*edge+5.*rough-uTime*1.35);
  float surf=1.-smoothstep(.1,1.+3.1*broken+.61*wave,edge);
  float lather=smoothstep(.18,.83,hdNoise(p*1.3+uTime*.09)+.15*wave);
  vec3 foam=vec3(.77,.9,.91);
  vec3 result=color;
  if(h<.2){
    result=mix(result,vec3(.24,.66,.64),front*(.57-.35*cliff));
    result=mix(result,foam,surf*(.26+.71*lather));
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
    result=mix(result,foam,surf*lather*(1.-smoothstep(.2,.75+small,h))*.68);
  }
  // A common wet band crosses the water classification on both sides.
  float lip=1.-smoothstep(.18,1.1+2.*small+.8*wave,edge);
  vec3 shallows=mix(vec3(.23,.52,.54),vec3(.22,.26,.28),cliff);
  vec3 wash=mix(shallows,foam,.15+.82*lather);
  result=mix(result,wash,.88*lip*(1.-smoothstep(.2,.65+small,h)));
  return mix(color,result,coastStrength*guard);
}`;
