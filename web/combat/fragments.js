import {apertureHeader,apertureMap} from '../mage/visibility.js';
import {offset,point} from '../magic/coordinates.js';
import {bodyFrame,worldCell,lining,reconstruct} from './injury.js';

export function integrate(p,dt,probe){
  // Keep probing the support so excavation can wake settled pieces.
  if(p.settled){
    if(probe(p,p).floor+p.size*.5===p.z){p.life-=dt;return}
    p.settled=false;
  }
  const count=Math.ceil(dt*90);
  for(let i=0;i<count;i++){
    const t=dt/count,q=point(p,p.u*t,p.v*t);
    const {floor,water}=probe(q,p);
    const wet=p.z<water;
    const drag=Math.exp(-t*(wet?3:.24));
    p.u*=drag;p.v*=drag;p.w=p.w*drag-(wet?2.8:12)*t;
    const r=p.size*.5;
    if(floor>p.z+r){
      p.u*=-.39;p.v*=-.39;
    }else{
      Object.assign(p,q);p.z+=p.w*t;
      if(p.z<floor+r){
        p.z=floor+r;p.w=p.w< -1?-p.w*.34:0;
        p.u*=.76;p.v*=.76;p.spin*=.68;
        if(!p.w&&p.u*p.u+p.v*p.v+p.spin*p.spin<1e-8){
          p.settled=true;
          break;
        }
      }
    }
    p.angle+=p.spin*t;
  }
  p.life-=dt;
}
const vertex=`
in vec3 corner;
in vec3 face;
in vec4 place;
in vec4 tint;
out vec3 color;
void main(){
  float c=cos(tint.w),s=sin(tint.w);
  mat3 rot=mat3(c,s,0.,-s,c,0.,0.,0.,1.)*mat3(1.,0.,0.,0.,c,s,0.,-s,c);
  vec3 p=place.xyz+rot*corner*place.w*.5;
  color=tint.xyz*(.59+.46*max(0.,dot(rot*face,vec3(.37,-.44,.81))));
  gl_Position=czm_modelViewProjection*vec4(p,1.);
}`;
const fragment=apertureHeader+`in vec3 color;void main(){if(hdForeground(mageWindow))discard;out_FragColor=vec4(color,1.);}`;
export function fragments(C,scene,mobile,probe){
  const limit=mobile?160:384,live=[],data=new Float32Array((limit+(mobile?640:1792))*8),{context}=scene;
  const cube=[];
  for(let k=0;k<3;k++)for(const s of [-1,1])
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
      const p=[0,0,0],n=[0,0,0];p[k]=n[k]=s;p[(k+1)%3]=x;p[(k+2)%3]=y;
      cube.push(...p,...n);
    }
  const vertices=C.Buffer.createVertexBuffer({context,typedArray:new Float32Array(cube),usage:C.BufferUsage.STATIC_DRAW});
  const instances=C.Buffer.createVertexBuffer({context,sizeInBytes:data.byteLength,usage:C.BufferUsage.DYNAMIC_DRAW});
  const attributes=[0,1,2,3].map(i=>({index:i,vertexBuffer:i<2?vertices:instances,componentsPerAttribute:i<2?3:4,
    componentDatatype:C.ComponentDatatype.FLOAT,offsetInBytes:i%2*(i<2?12:16),strideInBytes:i<2?24:32,instanceDivisor:+(i>=2)}));
  const vertexArray=new C.VertexArray({context,attributes});
  const shaderProgram=C.ShaderProgram.fromCache({context,vertexShaderSource:vertex,fragmentShaderSource:fragment,
    attributeLocations:{corner:0,face:1,place:2,tint:3}});
  const draw=new C.DrawCommand({vertexArray,shaderProgram,uniformMap:apertureMap(scene),pass:C.Pass.OPAQUE,count:36,
    renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true}),boundingVolume:new C.BoundingSphere()});
  let n=0,clock=0,destroyed=false;
  scene.primitives.add({update(fs){
    if(!n||!fs.passes.render)return;
    instances.copyFromArrayView(data.subarray(0,n*8));draw.instanceCount=n;fs.commandList.push(draw);
  },isDestroyed:()=>destroyed,destroy(){destroyed=true;vertexArray.destroy();shaderProgram.destroy()}});
  scene.fragment=(q,size,color,impulse,heart)=>{
    if(!Number.isFinite(q.z))return;
    if(live.length>=limit)live.splice(Math.max(0,live.findIndex(p=>!p.heart)),1);
    const k=Math.max(.5,Math.sqrt(size*6)),rand=()=>Math.random()-.5;
    live.push({...q,size,color,heart,life:heart?5:2.3+Math.random(),angle:rand()*4,spin:rand()*13,
      u:impulse[0]*.27+rand()*5*k,v:impulse[1]*.27+rand()*5*k,w:impulse[2]*.25+(1.8+rand()*3)*k});
  };
  return {live,tick(dt,eye,targets){
    n=0;clock+=dt;
    if(!live.length&&!targets.length)return;
    let active=0;
    for(let i=live.length-1;i>=0;i--){
      const p=live[i];
      if(p.life>0)integrate(p,dt,probe);
    }
    for(const p of live)if(p.life>0)live[active++]=p;
    live.length=active;
    let origin,max=1;
    const add=(q,size,color,angle)=>{
      if(n*8>=data.length||!Number.isFinite(q.z))return;
      const [dx,dy]=offset(eye,q),range=Math.max(350,size*360);
      if(dx*dx+dy*dy>range*range)return;
      if(!origin){
        origin=q;
        C.Cartesian3.fromDegrees(q.lon,q.lat,q.z,C.Ellipsoid.WGS84,draw.boundingVolume.center);
        draw.modelMatrix=C.Transforms.eastNorthUpToFixedFrame(draw.boundingVolume.center);
      }
      const [x,y]=offset(origin,q),z=q.z-origin.z;
      max=Math.max(max,Math.hypot(x,y,z)+size);
      const i=n++*8;
      data[i]=x;data[i+1]=y;data[i+2]=z;data[i+3]=size;
      data[i+4]=(color>>16)/255;data[i+5]=((color>>8)&255)/255;
      data[i+6]=(color&255)/255;data[i+7]=angle;
    };
    for(const p of live){
      // Keep physics on the surface. Bury settled chips over their last second.
      const sink=p.settled?Math.max(0,1-p.life):0;
      add(sink?{...p,z:p.z-p.size*sink*sink*1.2}:p,p.size*Math.min(1,p.life*4),p.color,p.angle);
    }
    for(const a of targets)if(!a.dead&&a.wound?.exposed&&!a.wound.fungus){
      const f=bodyFrame(a);
      if(f)add(worldCell(f,f.grid.heart),f.grid.step*f.scale*(1.38+.16*Math.sin(clock*8)),0xff2449,0);
    }
    for(const a of targets)if(!a.dead&&a.wound?.heart&&a.wound.holes.size){
      const f=bodyFrame(a);
      if(!f||Math.hypot(...offset(eye,f.anchor))>Math.max(350,f.scale*f.grid.step*360))continue;
      const size=f.scale*f.grid.step;
      reconstruct(f,a.wound,(cell,growth)=>{
        add(worldCell(f,cell),size*growth,cell.color,0);
      });
      for(const cell of lining(f.grid,a.wound)){
        if(n*8>=data.length)break;
        const core=cell.part==='body'||cell.part==='chest';
        add(worldCell(f,cell),size*1.015,a.wound.fungus?0xe6cea1:core?(cell.id%7?0x994852:0xc17f69):0xba7665,0);
      }
    }
    draw.boundingVolume.radius=max;
  }};
}
