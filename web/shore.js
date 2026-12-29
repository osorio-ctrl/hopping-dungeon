import {simulationThread} from './weather/thread.js';
import {surf,windSamples,onshore} from './weather/surf.js';
import {surfaceHeight} from './grass/horizon.js';

// Distances in grid steps to land, water and abrupt rocky banks.
// The wind, wet mask and shore material share the same coastal chart.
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
  const transfers=[];
  function receive(q,m3,u=0,v=0){
    if(!frame||!m3)return;
    transfers.push([q.lon,q.lat,m3,u,v]);
  }
  function collect(){
    if(!transfers.length)return;
    const packets=[];
    for(const [lon,lat,m3,u,v] of transfers){
      shoreDistance({lon,lat});
      const x=half+Math.round(((lon-lon0+540)%360-180)*scale),y=half+Math.round((lat-lat0)*111195/step);
      if(x>=0&&x<side&&y>=0&&y<side)packets.push([x+side*y,m3,u,v]);
    }
    transfers.length=0;
    return packets;
  }
  let fluid,texture,previous=0,stress=0,distances,setup,busy=false,epoch=0,sent=0;
  const debug=new URLSearchParams(location.search).has('debug');
  let latest;
  function upload(pixels){
    latest=pixels;
    if(display!==frame){
      const source={arrayBufferView:distances,width:side,height:side};
      if(field)field.copyFrom({source});
      else u.coastMap=field=new C.Texture({context:scene.context,source,flipY:false});
      display=frame;
    }
    u.surfTime=fluid.time;
    const source={arrayBufferView:pixels,width:side,height:side};
    if(texture)texture.copyFrom({source});
    else u.coastFluid=texture=new C.Texture({context:scene.context,source,flipY:false});
  }
  let worker=simulationThread(result=>{
    busy=false;
    if(sent!==epoch||!frame)return;
    fluid={time:result.time,...result.debug};
    upload(result.pixels);
  },()=>{info.threaded=false;worker=null;busy=false;anchor=frame=display=job=fluid=null;});
  info.threaded=!!worker;
  let job,anchor,frame,display,field,settled=false,waitingSince;
  function sample(x,y){
    C.Cartesian3.fromElements((x-half)*step,(y-half)*step,0,point);
    C.Matrix4.multiplyByPoint(job.frame,point,point);
    C.Cartographic.fromCartesian(point,C.Ellipsoid.WGS84,p);
    return surfaceHeight(C,globe,p,false);
  }
  function tick(state,height,t){
    const {lon,lat,range,windAt}=state;
    u.coastStrength=0;
    if(range>=650||height>120||!Number.isFinite(height)){
      anchor=job=frame=display=fluid=null;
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
      // Move the window in whole grid steps so a walk across the patch
      // keeps the phase and transported water on the same ground samples.
      if(anchor&&frame&&C.Cartesian3.distance(center,anchor)<180){
        const local=C.Matrix4.multiplyByPoint(C.Matrix4.inverseTransformation(frame,new C.Matrix4()),center,point);
        local.x=Math.round(local.x/step)*step;local.y=Math.round(local.y/step)*step;
        local.z=0;
        anchor=C.Matrix4.multiplyByPoint(frame,local,new C.Cartesian3());
      }else anchor=center;
      job={frame:C.Transforms.eastNorthUpToFixedFrame(anchor),row:0};
      // Reject open sea and inland patches before scanning the fine grid.
      let sea=false,land=false;
      for(let y=0;y<side&&!(sea&&land);y+=8)for(let x=0;x<side;x+=8){
        const h=sample(x,y);
        sea||=h<.2;land||=h>=.2;
      }
      if(sea&&land)job.grid=new Float32Array(side*side);
      else frame=display=job=fluid=null;
    }
    if(job){
      const deadline=performance.now()+1.5;
      do{
        for(let x=0;x<side;x++)job.grid[job.row*side+x]=sample(x,job.row);
      }while(++job.row<side&&performance.now()<deadline);
      if(job.row===side){
        distances=coastDistances(job.grid,side);
        let shift;
        if(frame&&fluid){
          const delta=C.Matrix4.getTranslation(job.frame,point);
          C.Cartesian3.subtract(delta,C.Matrix4.getTranslation(frame,new C.Cartesian3()),delta);
          shift=[Math.round(C.Cartesian3.dot(delta,u.coastEast)/step),
            Math.round(C.Cartesian3.dot(delta,u.coastNorth)/step)];
        }
        epoch++;
        if(worker){
          setup={grid:job.grid,distances,side,step,shift,start:t/1000};
          fluid=null;
        }else{
          const next=surf(job.grid,distances,side,step,t/1000);
          if(shift)next.restore(fluid,...shift);
          fluid=next;
        }
        previous=t-90;stress=0;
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
    const offset=C.Cartesian3.subtract(point,center,new C.Cartesian3());
    const ox=C.Cartesian3.dot(offset,u.coastEast),oy=C.Cartesian3.dot(offset,u.coastNorth);
    if(!busy&&t-previous>=80){
      const steps=Math.min(3,Math.floor((t-previous)/80));
      previous=t-(t-previous)%80;
      const wind=t>=stress?windSamples(side,step,windAt,ox,oy):null;
      if(wind)stress=t+360;
      if(worker){
        busy=true;sent=epoch;
        worker.postMessage({...setup,wind,steps,debug,packets:collect()});
        setup=null;
      }else{
        if(wind)fluid.setSamples(wind,true);
        fluid.inject(collect());
        for(let i=0;i<steps;i++)fluid.step();
        upload(fluid.encode());
      }
    }
    // Keep the last matched depth/shore pair until the new worker reply.
    if(!display)return;
    C.Matrix4.getTranslation(display,point);
    C.Cartesian3.subtract(scene.camera.positionWC,point,point);
    u.coastOffset.x=C.Cartesian3.dot(point,u.coastEast);
    u.coastOffset.y=C.Cartesian3.dot(point,u.coastNorth);
    u.coastStrength=Math.min(1,(650-range)/240);
  }
  // Sample the land channel of the same coast atlas used by the surf.
  // Distances are tenths of a three-metre grid step.
  let cachedFrame,lon0,lat0,scale;
  function shoreDistance(q){
    if(!frame||!distances)return Infinity;
    if(cachedFrame!==frame){
      cachedFrame=frame;
      const center=C.Cartographic.fromCartesian(C.Matrix4.getTranslation(frame,point));
      lon0=center.longitude*180/Math.PI;lat0=center.latitude*180/Math.PI;
      scale=111195*Math.cos(center.latitude)/step;
    }
    const x=half+((q.lon-lon0+540)%360-180)*scale,y=half+(q.lat-lat0)*111195/step;
    if(x<0||y<0||x>=side-1||y>=side-1)return Infinity;
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,k=(i+j*side)*4;
    const t=(1-b)*((1-a)*distances[k]+a*distances[k+4])+b*((1-a)*distances[k+side*4]+a*distances[k+side*4+4]);
    return t>=254?Infinity:t*step*.1;
  }
  const banks=new Map();
  let bankEpoch;
  function breeze(a,lon,lat){
    const d=shoreDistance({lon,lat});
    if(!(d>0&&d<72))return;
    if(bankEpoch!==epoch){banks.clear();bankEpoch=epoch}
    const x=Math.round(half+((lon-lon0+540)%360-180)*scale);
    const y=Math.round(half+(lat-lat0)*111195/step),i=x+y*side;
    if(!banks.has(i)){
      const radius=Math.ceil(d/step)+2;
      let best=Infinity,bank;
      for(let j=Math.max(0,y-radius);j<=Math.min(side-1,y+radius);j++)
      for(let k=Math.max(0,x-radius);k<=Math.min(side-1,x+radius);k++){
        const r=(j-y)**2+(k-x)**2;
        if(!r||r>=best||distances[4*(j*side+k)]!==0)continue;
        const l=Math.sqrt(r),t=Math.min(1,Math.max(0,(72-step*l)/42));
        best=r;bank={east:(k-x)/l,north:(j-y)/l,weight:t*t*(3-2*t)};
      }
      banks.set(i,bank);
    }
    onshore(a,banks.get(i));
  }
  function sampleFlow(q){
    if(!latest||display!==frame||shoreDistance(q)>72)return;
    const x=Math.round(half+((q.lon-lon0+540)%360-180)*scale);
    const y=Math.round(half+(q.lat-lat0)*111195/step),i=4*(y*side+x);
    return {level:latest[i+3]/64-1,foam:latest[i+1]/255,depth:latest[i]/128};
  }
  return {tick,info,shoreDistance,receive,breeze,sampleFlow,get coastFrame(){return frame},get fluid(){return fluid;}};
}

export const shoreSource=`
vec3 coastalBed(vec3 color,vec3 eye,float h,vec2 pos,vec3 depths,vec4 fluid,float strip){
  float edge=max(0.,depths.r+depths.g-1.5);
  vec2 p=awLive>.5?awCamera-vec2(dot(eye,awEast),dot(eye,awSouth)):pos;
  float rough=hdNoise(p*.124),small=hdNoise(p*.59);
  float broken=.67*rough+.33*small;
  float cliff=1.-smoothstep(2.,7.+20.*broken,depths.b);
  vec3 result=color;
  if(cliff>.001){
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
  }
  return mix(color,result*(1.-.19*fluid.b),strip);
}`;
