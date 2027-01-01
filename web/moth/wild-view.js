import {vertex} from './grip.js';
import {deformation} from './render.js';
import {MothBack,Steering} from './steering.js';
import {poseState,poseJob} from './wild-pose.js';
import {size} from './range.js';
import {delta} from '../fauna/ecology.js';
import {clamp} from '../world.js';

const vertexSource=mounted=>`
in vec3 corner, face, startPos, startA, startB, startC, endPos, endA, endB, endC;
in vec4 pigment;
uniform float tween,scaleMetres,bank,piloted;
uniform vec2 bearing,grade;
${mounted?'':`uniform vec3 detailOrigin,detailHeights[17];
float detailAt(int i){return detailHeights[i/3][i%3];}
uniform vec3 footprint, heights[27];

float groundAt(int i){return heights[i/3][i%3];}
float sampleFloor(vec2 q){
  vec2 uv=clamp(4.+4.*(q+footprint.xy)/footprint.z,0.,7.999);
  ivec2 ij=ivec2(uv);
  int j=ij.x+9*ij.y;
  vec2 f=fract(uv);
  float coarse=mix(mix(groundAt(j),groundAt(j+1),f.x),mix(groundAt(j+9),groundAt(j+10),f.x),f.y);
  if(detailOrigin.z<=0.)return coarse;
  vec2 local=(q+footprint.xy-detailOrigin.xy)/detailOrigin.z;
  float edge=max(abs(local.x),abs(local.y));
  if(edge>=3.)return coarse;
  ij=ivec2(local+3.);
  j=ij.x+7*ij.y;f=fract(local+3.);
  float h=mix(mix(detailAt(j),detailAt(j+1),f.x),mix(detailAt(j+7),detailAt(j+8),f.x),f.y);
  return mix(h,coarse,smoothstep(2.,3.,edge));
}
`}
out vec3 surfaceNormal;
flat out float fine;
#define origin mix(startPos,endPos,tween)
#define a mix(startA,endA,tween)
#define b mix(startB,endB,tween)
#define c mix(startC,endC,tween)
`+deformation+`
  p.xy=rot(bank)*p.xy;
  n.xy=rot(bank)*n.xy;
  mat2 yaw=mat2(bearing.y,-bearing.x,bearing.x,bearing.y);
  vec3 local=vec3(yaw*p.xz,p.y)*scaleMetres;
  ${mounted?'':`float contactHeight=mix(-13.,0.,isRabbit);
  float weight=(1.-smoothstep(contactHeight,contactHeight+13.,p.y))*(1.-flight);
  if(piloted<.5||isRabbit>.5){
    float support=sampleFloor(local.xy);
    local.z=max(support,local.z+mix(dot(grade,local.xy),support-contactHeight*scaleMetres,weight));
  }`}
  surfaceNormal=mat3(czm_model)*vec3(yaw*n.xz-grade*n.y,n.y);
  color=ao*pigment.rgb;
  fine=(id==3||id==7)?1.:0.;
  gl_Position=czm_modelViewProjection*vec4(local,1.);
}`;
const fragmentSource=mounted=>`
in vec3 surfaceNormal;
in vec3 color;
flat in float fine;
uniform vec4 lightDir;
uniform vec2 coverage;
uniform float piloted;
void main(){
  ${mounted?'':`if(piloted<.5){
    float mask=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.005837))));
    if(mask>=coverage.x*mix(1.,coverage.y,fine))discard;
  }`}
  float sun=max(0.,dot(normalize(surfaceNormal),lightDir.xyz));
  float lit=clamp(lightDir.w,.13,1.);
  vec3 light=vec3(.4,.48,.62)*(.59+.64*lit)+vec3(.65,.57,.45)*sun*lit;
  out_FragColor=vec4(color*light,1.);
}`;
const names=['corner','face','startPos','startA','startB','startC','pigment','endPos','endA','endB','endC'];
const locations=Object.fromEntries(names.map((n,i)=>[n,i]));
function corners(){
  const cube=[];
  for(let i=0;i<3;i++)for(const s of [-1,1])for(const k of [0,1,2,2,1,3]){
    const v=[0,0,0],n=[0,0,0];n[i]=s;v[i]=s*.5;
    v[(i+1)%3]=s*((k&1)-.5);v[(i+2)%3]=(k>>1)-.5;
    cube.push(...v,...n);
  }
  return new Float32Array(cube);
}
export function wildView(C,scene,mobile){
  const {context}=scene,live=new Map(),active=[];
  const V=C.Cartesian3;
  // Keep the ridden flight pass independent of terrain arrays and
  // population dither. Use separate commands for Cesium derived passes.
  const program=mounted=>C.ShaderProgram.fromCache({context,vertexShaderSource:vertexSource(mounted),
    fragmentShaderSource:fragmentSource(mounted),attributeLocations:locations});
  const shader=program(false),flight=program(true);
  const state=C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:false}});
  const buffer=(typedArray,dynamic=false)=>C.Buffer.createVertexBuffer({context,typedArray,
    usage:dynamic?C.BufferUsage.DYNAMIC_DRAW:C.BufferUsage.STATIC_DRAW});
  const box=buffer(corners());
  const trace=scene.traceMount?traceFlight(scene):null;
  box.vertexArrayDestroyable=false;
  let worker,destroyed=false,light;
  let serial=0;
  function receive({data}){
    const v=live.get(data.id);
    if(v&&data.job===v.job){v.pending=false;v.ready=data}
  }
  try{
    worker=new Worker(new URL('./wild-worker.js?v=2',import.meta.url),{type:'module'});
    worker.onmessage=receive;
    worker.onerror=()=>{
      worker.terminate();worker=null;
      for(const v of live.values())v.pending=false;
    };
  }catch{worker=null}
  function stream(v,pose,moving){
    const {data,core}=pose;
    const buffers=[buffer(data,moving)];
    if(moving)buffers.push(buffer(data,true));
    for(const b of buffers)b.vertexArrayDestroyable=false;
    function array(i){
      const attr=(vertexBuffer,index,n,stride,offset,instanceDivisor=1)=>({vertexBuffer,index,
        componentsPerAttribute:n,componentDatatype:C.ComponentDatatype.FLOAT,
        strideInBytes:stride*4,offsetInBytes:offset*4,instanceDivisor});
      const start=buffers[i],end=buffers[1-i]||start;
      return new C.VertexArray({context,attributes:[attr(box,0,3,6,0,0),attr(box,1,3,6,3,0),
        ...[0,1,2,3].map(j=>attr(start,2+j,3,16,j*3)),attr(start,6,4,16,12),
        ...[0,1,2,3].map(j=>attr(end,7+j,3,16,j*3))]});
    }
    const arrays=buffers.map((_,i)=>array(i));
    const draw=new C.DrawCommand({vertexArray:arrays[0],shaderProgram:shader,pass:C.Pass.OPAQUE,
      renderState:state,boundingVolume:v.bounds,count:36,primitiveType:C.PrimitiveType.TRIANGLES,
      uniformMap:v.uniformMap});
    const rider=new C.DrawCommand({owner:moving?undefined:trace,vertexArray:arrays[0],shaderProgram:flight,pass:C.Pass.OPAQUE,
      renderState:state,boundingVolume:v.bounds,count:36,primitiveType:C.PrimitiveType.TRIANGLES,
      cull:false,occlude:false,uniformMap:v.uniformMap});
    let current=0;
    return {
      upload(next){
        current=1-current;
        buffers[current].copyFromArrayView(next);
        rider.vertexArray=draw.vertexArray=arrays[1-current];
      },
      submit(frame){
        if(v.u.piloted&&!v.u.isRabbit){
          rider.instanceCount=data.length/16;rider.modelMatrix=v.matrix;
          frame.commandList.push(rider);return;
        }
        draw.instanceCount=v.u.coverage.y>0?data.length/16:core;
        draw.cull=!v.u.piloted;draw.occlude=!v.u.piloted;
        draw.modelMatrix=v.matrix;frame.commandList.push(draw);
      },
      destroy(){for(const a of arrays)a.destroy();for(const b of buffers)b.destroy()}
    };
  }
  const vectors=n=>Array.from({length:n},()=>new V());
  function start(a){
    const spine=new Steering();spine.yaws.fill(a.heading);spine.rebuild();
    const u={piloted:0,floorY:-100,wallZ:120,perched:0,habit:new V(),frames:vectors(28),sleep:0,isRabbit:+a.rabbit,
      clock:0,flight:0,fold:0,pitch:0,breath:0,openPose:0,tween:0,bank:0,scaleMetres:1,
      grade:new C.Cartesian2(),detailOrigin:new V(),detailHeights:vectors(17),
      bearing:new C.Cartesian2(),footprint:new V(),heights:vectors(27),coverage:new C.Cartesian2()};
    const uniformMap=Object.fromEntries(Object.keys(u).map(key=>[key,()=>u[key]]));
    uniformMap.lightDir=()=>light;
    const v={u,uniformMap,spine,back:new MothBack(),bounds:new C.BoundingSphere(),
      matrix:new C.Matrix4(),next:a.clock,opacity:0,last:a.clock,rig:{},interval:.1};
    live.set(a.id,v);return v;
  }
  function release(id,v){
    v.body?.destroy();v.dynamic?.destroy();live.delete(id);
    worker?.postMessage({release:true,id});
  }
  function tick(list,beam){
    light=beam;active.length=0;
    const keep=new Set();
    const jobs=[];
    const camera=scene.camera;
    const frustum=camera.frustum.computeCullingVolume(camera.positionWC,camera.directionWC,camera.upWC);
    for(const {a,s,d,fade,base,piloted,platform,bend} of list){
      keep.add(a.id);
      const v=live.get(a.id)||start(a),{u,spine,back}=v;
      v.survey=s;
      u.piloted=+!!piloted;
      const dt=clamp(a.clock-v.last,0,.25);v.last=a.clock;
      // Do not interpolate geographic flight yaw into a local deck angle.
      if(!!platform!==!!v.platform){
        spine.yaws.fill(a.heading);spine.rebuild();v.platform=!!platform;
      }
      spine.step(dt,a.heading);
      if(piloted&&bend){
        spine.links.set(bend);spine.yaw=a.heading;
      }else if(a.rabbit&&a.mode==='walk'){
        // Phase the head and pelvis against the planted paws.
        const swing=Math.min(.105,Math.abs(a.speed)*.004);
        const yaws=v.rest??=new Float64Array(7);
        yaws.set(spine.yaws);
        for(let i=0;i<7;i++)spine.yaws[i]+=swing*(2-i)*.22*Math.sin(a.phase-i*.74);
        spine.rebuild();
        spine.yaws.set(yaws);
      }
      spine.links[2]+=a.glance||0;
      spine.links[5]+=(a.glance||0)*.36;
      const k=u.scaleMetres=size(a);
      const p=base?C.Matrix4.getTranslation(base,v.bounds.center):V.fromDegrees(a.lon,a.lat,a.z,undefined,v.bounds.center);
      v.bounds.radius=(a.rabbit?91:115)*k;
      if(!piloted&&frustum.computeVisibility(v.bounds)===C.Intersect.OUTSIDE)continue;
      // Mounting before a worker reply must not produce an empty frame.
      // Rebuild once on the main thread, then resume the streamed poses.
      if(piloted&&(a.rabbit?!v.dynamic&&!v.ready:!v.body&&!v.ready?.body)){
        v.job=++serial;v.pending=false;
        v.ready=poseJob({...a,links:spine.links,body:!a.rabbit,gait:{survey:s,scale:k,yaw:spine.yaw}},v.rig);
        v.next=a.clock+v.interval;
      }
      if(v.ready&&(!v.dynamic||u.tween>=1)){
        const pose=v.ready;v.ready=null;
        v.prev=v.pose??pose;v.pose=pose;
        if(pose.body){v.shell=pose.body;v.body=stream(v,pose.body,false)}
        if(!v.dynamic)v.dynamic=stream(v,pose,true);
        else v.dynamic.upload(pose.data);
        u.tween=0;
      }
      u.tween=Math.min(1,u.tween+dt/v.interval);
      if(a.clock>=v.next&&!v.pending&&!v.ready)jobs.push({a,v,d,priority:a.clock-v.next+(v.dynamic?0:1)});
      if(!v.dynamic)continue;
      if(base)C.Matrix4.clone(base,v.matrix);
      else C.Transforms.eastNorthUpToFixedFrame(p,undefined,v.matrix);
      C.Cartesian2.fromElements(Math.sin(spine.yaw),Math.cos(spine.yaw),u.bearing);
      const offset=delta(s,a);
      V.fromElements(offset.dx,offset.dy,s.r,u.footprint);
      for(let i=0;i<27;i++)V.fromElements(s.grid[3*i]-a.z,s.grid[3*i+1]-a.z,s.grid[3*i+2]-a.z,u.heights[i]);
      C.Cartesian2.fromElements(a.east||0,a.north||0,u.grade);
      const fine=s.fine;
      u.detailOrigin.z=0;
      if(fine){
        V.fromElements(fine.dx,fine.dy,fine.step,u.detailOrigin);
        const g=fine.grid;
        for(let j=0;j<17;j++)V.fromElements(g[3*j]-a.z,g[3*j+1]-a.z,g[3*j+2]-a.z,u.detailHeights[j]);
      }
      u.clock=a.clock;
      if(!a.rabbit){
        const {idle,habit,breath}=poseState(a);
        u.flight=a.air;u.fold=1-a.air;u.sleep=idle.sleep;u.perched=u.fold*(1-u.sleep);
        u.bank=piloted?a.mountedBank||0:-a.turn*.62*a.air;u.breath=breath;
        u.pitch=piloted?a.mountedPitch||0:base?a.pitch||0:Math.atan2(a.vz||0,170)*a.air;
        V.fromArray(habit,0,u.habit);
        const frames=v.frames=back.step(dt,a.clock,{spine,air:a.air,pitch:u.pitch,lean:u.bank},a.mode==='walk'&&a.air<.05,u.sleep);
        for(let i=0;i<28;i++)V.fromArray(frames,3*i,u.frames[i]);
      }
      if(base&&!platform&&v.shell){
        // Follow the same animated crown voxel through pitch, yaw and wingbeats.
        const data=v.shell.data;
        if(v.seat==null){
          let best=-Infinity;
          for(let j=0;j<data.length;j+=16){
            if(data[j+15]!==7)continue;
            const score=data[j+1]-Math.abs(data[j])*1.2-Math.abs(data[j+2]-12)*.8;
            if(score>best){best=score;v.seat=j}
          }
        }
        const rig={...u,frames:v.frames,habit:[0,0,0]};
        let top=-Infinity,x=0,z=0;
        for(let i=0;i<8;i++){
          const [px,py,pz]=vertex(data,v.seat??0,i,rig);
          x+=px/8;z+=pz/8;top=Math.max(top,py);
        }
        const c=Math.cos(u.bank),b=Math.sin(u.bank),r=c*x-b*top,h=b*x+c*top;
        const dx=r*u.bearing.y+z*u.bearing.x,dy=z*u.bearing.y-r*u.bearing.x;
        C.Matrix4.multiplyByTranslation(base,new V(-dx*k,-dy*k,-h*k-.015),v.matrix);
      }
      if(piloted&&!base&&!a.rabbit&&v.shell&&scene.wingWind){
        const data=v.shell.data;
        if(!v.pins){
          v.pins=[-1,-1];
          for(let j=0;j<data.length;j+=16){
            if(data[j+15]!==1)continue;
            const side=+(data[j]>0),old=v.pins[side];
            if(old<0||Math.abs(data[j])>Math.abs(data[old]))v.pins[side]=j;
          }
        }
        if(v.pins.every(j=>j>=0)){
          const rig={...u,frames:v.frames},c=Math.cos(u.bank),s=Math.sin(u.bank);
          const {x:e,y:n}=u.bearing,f=Math.cos(u.pitch);
          const tips=v.pins.map((j,i)=>{
            const [x,y,z]=vertex(data,j,i,rig),r=x*c-y*s;
            return [(r*n+z*e)*k,(z*n-r*e)*k,(x*s+y*c)*k];
          });
          scene.wingWind.emit(a,v.matrix,tips,[e*f,n*f,Math.sin(u.pitch)],96*k,u.flight*clamp((a.speed-30)/140,0,1));
          a.wingTips=tips;a.wingScale=k;
        }
      }
      v.opacity=base||piloted?1:Math.min(1,v.opacity+dt*.58);
      C.Cartesian2.fromElements(piloted?1:v.opacity*fade,piloted?1:clamp((4200-d)/1700,0,1),u.coverage);
      active.push(v);
    }
    // Oldest due pose first so low frame rates cannot starve distant herds.
    jobs.sort((a,b)=>b.v.u.piloted-a.v.u.piloted||b.priority-a.priority);
    for(const {a,v,d} of jobs.slice(0,worker?2:1)){
      v.interval=(mobile?1.5:1)*(d<1500?.055:d<4500?.105:.21);
      v.next=a.clock+v.interval;v.pending=true;
      const task={...a,job:v.job=++serial,body:!a.rabbit&&!v.body,links:v.spine.links};
      if(v.u.piloted&&!a.rabbit){
        task.gait={survey:v.survey,scale:v.u.scaleMetres,yaw:v.spine.yaw};
      }
      if(worker)worker.postMessage(task);
      else receive({data:{id:a.id,job:task.job,...poseJob(task,v.rig)}});
    }
    for(const [id,v] of live)if(!keep.has(id))release(id,v);
  }
  scene.primitives.add({
    isDestroyed:()=>destroyed,
    update(frame){
      if(!frame.passes.render)return;
      for(const v of active){
        if(!v.u.piloted&&frame.cullingVolume.computeVisibility(v.bounds)===C.Intersect.OUTSIDE)continue;
        v.body?.submit(frame);v.dynamic.submit(frame);
      }
    },
    destroy(){
      destroyed=true;
      for(const [id,v] of live)release(id,v);
      trace?.stop();worker?.terminate();shader.destroy();flight.destroy();box.destroy();
    }
  });
  return {tick,pose:a=>live.get(a.id)};
}

// Opt-in WebGL 2 diagnostic. Cesium copies the owner to log-depth and
// split-frustum variants, so measure the executed command, not submission.
// A passing sample is before the sky/water composite, not a final pixel.
function traceFlight(scene){
  const ctx=scene.context,gl=ctx._gl,draw=ctx.draw;
  const hud=document.createElement('output');
  hud.style.cssText='position:fixed;top:19%;right:8px;pointer-events:none;z-index:190;padding:6px;background:#051920dd;color:#fff;font:12px monospace;white-space:pre';
  document.body.append(hud);
  let queries=[],next=0,report='esperando vuelo',issued=0;
  const trace={stop(){
    remove();ctx.draw=draw;hud.remove();
    for(const q of queries)gl.deleteQuery(q);
  }};
  const target=gl.ANY_SAMPLES_PASSED;
  ctx.draw=function(command,...rest){
    if(command.owner!==trace||performance.now()<next||queries.length>=6||gl.getQuery(target,gl.CURRENT_QUERY))
      return draw.call(this,command,...rest);
    const q=gl.createQuery();
    if(!q)return draw.call(this,command,...rest);
    issued=command.instanceCount;
    gl.beginQuery(target,q);
    try{return draw.call(this,command,...rest)}
    finally{gl.endQuery(target);queries.push(q)}
  };
  const remove=scene.postRender.addEventListener(()=>{
    const now=performance.now();
    if(now<next)return;
    if(queries.length){
      if(queries.every(q=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))){
        const hit=queries.some(q=>gl.getQueryParameter(q,gl.QUERY_RESULT));
        report=issued+' piezas · '+(hit?'pasó profundidad':'sin muestras');
        for(const q of queries)gl.deleteQuery(q);
        queries=[];next=now+400;
      }else next=now+40;
    }else{report='sin dibujo de montura';next=now+400}
    hud.textContent='Polilla · WebGL 2\n'+report+'\nInmersión '+(scene.diveDepth||0).toFixed(1)+' m';
  });
  return trace;
}
