import {portalHeader} from '../caves/portal.js';
import {apertureHeader,apertureMap} from '../mage/visibility.js';
import {closest,carve,notch,journal} from '../combat/carve.js';
import {corners,faces,quad} from '../blocks.js';
import {harvestLog,splinters} from '../combat/harvest.js';
import {stoneBody,moveStone,rockFloor,shove} from './dynamics.js';
import {offset} from '../magic/coordinates.js';
import {meshBuffers,viewPlanes,visibleStones} from '../instances.js';
import {shadeMap,shadeHeader,shadeSource} from '../mage/shadows.js';
import {fireSource,lightUniforms} from '../magic/surface.js';
import {bytes} from '../assets.js';
import {surfaceHeight} from '../grass/horizon.js';
import {seed,wrap,clamp} from '../world.js';
import {groundSource} from '../grass/ground.js';
import {mineralSource} from './stone.js';

const rad=Math.PI/180;
const vertexShaderSource=`
${portalHeader}
in vec3 vertex;
in vec4 root;
in vec4 style;
out vec3 local;
out vec3 rock;
out vec3 traits;
void main(){
  if(caveEye.w>0.&&caveOpen(mat3(czm_model)*(root.xyz-czm_inverseModelView[3].xyz))){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 p=vertex;
  p.xy=mat2(style.x,style.y,-style.y,style.x)*p.xy;
  local=p;
  vec4 eye=czm_modelView*vec4(root.xyz+p*root.w,1.);
  rock=czm_inverseViewRotation*eye.xyz;
  traits=vec3(style.zw,root.w);
  gl_Position=czm_projection*eye;
}`;
const fragmentShaderSource=`
${apertureHeader}

${shadeHeader}
${shadeSource}
in vec3 local;
in vec3 rock;
in vec3 traits;
uniform vec3 spellEye,spellEast,spellNorth;
uniform sampler2D spellMap;
uniform vec4 fireOne,fireTwo,fireThree;
${fireSource}
uniform vec3 sunWorld;
uniform vec3 detailPhase;
${groundSource}
${mineralSource}
void main(){
  vec3 up=czm_model[2].xyz;
  vec3 n=normalize(cross(dFdx(rock),dFdy(rock)));
  float px=max(length(dFdx(rock)),length(dFdy(rock)));
  vec3 c=hdStone(detailPhase+rock,n,up,traits.x,px,normalize(-rock),traits.y,0.);
  c*=.58+.42*smoothstep(-.27,.46,local.z);
  if(spellEye.z>.5){
    vec2 sp=spellEye.xy+vec2(dot(rock,spellEast),dot(rock,spellNorth));
    if(max(abs(sp.x),abs(sp.y))<126.){
      float wet=textureLod(spellMap,(sp+128.5)/vec2(256.,512.),0.).b;
      float glint=pow(max(dot(reflect(normalize(rock),n),sunWorld),0.),36.);
      c=mix(c,c*vec3(.47,.61,.72)+glint*.57,wet);
      c+=fireLight(sp)*(.28+c*.43+wet*.16);
    }
  }
  if(traits.z*gl_FragCoord.w*min(czm_projection[0][0],czm_projection[1][1])>.77&&hdForeground(mageWindow))discard;
  if(hdBlocker(mageWindow,false))discard;
  out_FragColor=vec4(c*groundShadow(rock),1.);
}`;

// Sample both sides of the original stone and keep only exposed faces.
export function voxelStone(mesh){return stoneMesh(mesh,.21);}
function stoneMesh(mesh,step){
  const out=[],inverse=mesh.slice();
  let reach=0;
  for(let i=0;i<mesh.length;i+=9){
    for(let j=0;j<9;j+=3){
      reach=Math.max(reach,Math.abs(mesh[i+j]),Math.abs(mesh[i+j+1]));
      inverse[i+j]=mesh[i+6-j];inverse[i+j+1]=mesh[i+7-j];inverse[i+j+2]=-mesh[i+8-j];
    }
  }
  const n=Math.ceil(reach/step),columns=new Map(),key=(x,y)=>x+y*1024;
  for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
    const hi=stoneTop(mesh,i*step,j*step),lo=-stoneTop(inverse,i*step,j*step);
    if(!Number.isFinite(hi-lo))continue;
    columns.set(key(i,j),[i,j,Math.floor(lo/step)*step,Math.ceil(hi/step)*step]);
  }
  for(const [i,j,low,high] of columns.values()){
    const x=i*step,y=j*step;
    const v=corners(x,y,(low+high)/2,step,step,high-low);
    quad(out,v,faces[0]);quad(out,v,faces[1]);
    for(const [di,dj,f] of [[0,-1,2],[1,0,3],[0,1,4],[-1,0,5]]){
      const near=columns.get(key(i+di,j+dj));
      if(!near){quad(out,v,faces[f]);continue;}
      const side=(a,b)=>{if(b>a)quad(out,corners(x,y,(a+b)/2,step,step,b-a),faces[f]);};
      side(low,Math.min(high,near[2]));
      side(Math.max(low,near[3]),high);
    }
  }
  if(!out.length)return mesh;
  const result=new Float32Array(out);
  result.solids=Array.from(columns.values(),([i,j,lo,hi])=>[i*step,j*step,(lo+hi)/2,step,step,hi-lo]);
  return result;
}

export function stoneGeometry(boxes){
  const vertices=[];
  for(const b of boxes){
    const v=corners(...b);
    for(const face of faces)quad(vertices,v,face);
  }
  const mesh=new Float32Array(vertices);
  mesh.solids=boxes;
  return mesh;
}
export function decodeScree(buffer){
  const view=new DataView(buffer),meshes=[];
  for(let pos=0;pos<buffer.byteLength;){
    const count=view.getUint32(pos,true);pos+=4;
    if(count%3||!count)throw Error('Malla de piedras incompleta');
    meshes.push(new Float32Array(buffer,pos,count*3));pos+=12*count;
  }
  return meshes;
}

// Parent stones shed increasingly small fragments in fans. Add finer
// clusters only at close range, keeping anchors on fixed geographic cells.
export function* scatter(lon,lat,range,scale=1){
  for(const [spacing,extent,lod] of [[32,235,500],[9,82,175],[3,29,60]]){
    const radius=extent*scale,height=lod*scale;
    if(range>=height)continue;
    const mid=Math.round(lat*111195/spacing),span=Math.ceil(radius/spacing)+1;
    for(let j=mid-span;j<=mid+span;j++){
      const y=j*spacing/111195;
      const cols=Math.round(360*111195*Math.cos(y*rad)/spacing);
      const column=Math.round((lon+180)*cols/360);
      for(let k=column-span;k<=column+span;k++){
        const i=(k+cols)%cols,r=q=>seed(i,j,q+spacing*57);
        const chance=r(0);
        if(chance>.39)continue;
        const u=(k+r(1)-.5)*360/cols-180,v=(j+r(2)-.5)*spacing/111195;
        const d=Math.hypot(wrap(u-lon)*cols*spacing/360,(v-lat)*111195);
        if(d>=radius)continue;
        if(d>extent&&r(35)>(extent/d)**2)continue;
        const size=(.024+.106*r(3)**2)*spacing*clamp((radius-d)/(.23*radius),0,1)*clamp((height-range)/(.29*height),0,1);
        const angle=r(4)*Math.PI*2;
        for(let m=0;m<(d>extent?2:2+6*r(5));m++){
          const a=angle+(r(6+m)-.5)*3.5,reach=m?size*(1+.36*m):0;
          const radius=m?size*(.31+.5*r(15+m))/Math.sqrt(m+1):size;
          if(radius<.047)continue;
          yield {id:spacing+"/"+i+"/"+j+"/"+m,lon:wrap(u+reach*Math.cos(a)*360/(cols*spacing)),lat:v+reach*Math.sin(a)/111195,
            radius,angle:a,mesh:Math.floor(10*r(25+m)),chance};
        }
      }
    }
  }
}

// In the stone's unrotated local frame, intersect a vertical line with
// upward-facing triangles. Keep the topmost intersection at shared edges.
// Keep the triangles and the barycentric test unchanged. A query only
// visits triangles whose XY bounds overlap its cell.
const stoneBins=new WeakMap();
function triangles(mesh,x,y){
 if(mesh.length<1152)return null;
 let bins=stoneBins.get(mesh);
 if(!bins){
   bins=new Map();
   for(let i=0;i<mesh.length;i+=9){
     const low=k=>Math.floor((Math.min(mesh[i+k],mesh[i+k+3],mesh[i+k+6])-.0001)*6);
     const high=k=>Math.floor((Math.max(mesh[i+k],mesh[i+k+3],mesh[i+k+6])+.0001)*6);
     const x0=low(0),x1=high(0),y1=high(1);
     for(let v=low(1);v<=y1;v++)for(let u=x0;u<=x1;u++){
       const key=v*2048+u;
       if(!bins.has(key))bins.set(key,[]);
       bins.get(key).push(i);
     }
   }
   stoneBins.set(mesh,bins);
 }
 return bins.get(Math.floor(y*6)*2048+Math.floor(x*6))||[];
}
// Use the actual faceted outline at eight heights for flexible contacts.
// Each cross section is cached once per shared rock mesh, never serialized.
const outlines=new WeakMap();
export function outline(mesh){
 if(outlines.has(mesh))return outlines.get(mesh);
 let height=0;
 for(let i=2;i<mesh.length;i+=3)height=Math.max(height,mesh[i]);
 const rings=new Float32Array(8*32);
 for(let i=0;i<mesh.length;i+=9)for(let edge=0;edge<3;edge++){
   const a=i+edge*3,b=i+((edge+1)%3)*3;
   const dz=mesh[b+2]-mesh[a+2];
   if(Math.abs(dz)<1e-7)continue;
   for(let j=0;j<8;j++){
     const u=((j+.5)*height/8-mesh[a+2])/dz;
     if(u<0||u>1)continue;
     const x=mesh[a]+u*(mesh[b]-mesh[a]),y=mesh[a+1]+u*(mesh[b+1]-mesh[a+1]);
     for(let k=0;k<32;k++){
       const t=k*Math.PI/16,n=j*32+k;
       rings[n]=Math.max(rings[n],x*Math.cos(t)+y*Math.sin(t));
     }
   }
 }
 const profile={height,rings};
 outlines.set(mesh,profile);return profile;
}
export function stoneTop(mesh,x,y){
  let z=-Infinity;
  const list=triangles(mesh,x,y);
  for(let k=0;k<(list?list.length:mesh.length);k+=list?1:9){
    const i=list?list[k]:k;
    const dx=x-mesh[i],dy=y-mesh[i+1];
    const ax=mesh[i+3]-mesh[i],ay=mesh[i+4]-mesh[i+1];
    const bx=mesh[i+6]-mesh[i],by=mesh[i+7]-mesh[i+1];
    const det=ax*by-ay*bx;
    if(det<1e-9)continue;
    const a=(dx*by-dy*bx)/det,b=(ax*dy-ay*dx)/det;
    if(a>=-1e-6&&b>=-1e-6&&a+b<=1.000001)
      z=Math.max(z,mesh[i+2]*(1-a-b)+mesh[i+5]*a+mesh[i+8]*b);
  }
  return z;
}

export function rubble(C,scene,inLake,field,ground){
  const {context,globe}=scene,u=globe.material.uniforms;
  const V=C.Cartesian3,M=C.Matrix4,work=new C.Cartographic(),pt=new V();
  const shader=C.ShaderProgram.fromCache({context,vertexShaderSource,fragmentShaderSource,
    attributeLocations:{vertex:0,root:1,style:2}});
  const state=C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:true}});
  const info={count:0,smallest:0,largest:0,submitted:0};
  const view=viewPlanes(C),visible=new Float32Array(8192);
  let groups,origin,job,last=0,changed=true,destroyed=false;
  const off=globe.tileLoadProgressEvent.addEventListener(()=>changed=true);
  const ready=bytes('rocks/scree.bin').then(buffer=>{
    if(destroyed)return;
    const source=decodeScree(buffer);
    const full=source.map(mesh=>voxelStone(mesh));
    groups=[...full,...source.map(mesh=>stoneMesh(mesh,.56))].map((mesh,index)=>makeGroup(mesh,full[index%full.length]));
  });
  function makeGroup(mesh,collision){
      const {vertex:shape,indexBuffer}=meshBuffers(C,context,mesh,3);
      const instances=C.Buffer.createVertexBuffer({context,sizeInBytes:32*1296,usage:C.BufferUsage.DYNAMIC_DRAW});
      const vertexArray=new C.VertexArray({context,indexBuffer,attributes:[
        {index:0,vertexBuffer:shape,componentsPerAttribute:3,componentDatatype:C.ComponentDatatype.FLOAT},
        ...[1,2].map(index=>({index,vertexBuffer:instances,componentsPerAttribute:4,componentDatatype:C.ComponentDatatype.FLOAT,
          strideInBytes:32,offsetInBytes:(index-1)*16,instanceDivisor:1}))]});
      const command=new C.DrawCommand({vertexArray,shaderProgram:shader,renderState:state,pass:C.Pass.OPAQUE,
        primitiveType:C.PrimitiveType.TRIANGLES,count:mesh.length/3,instanceCount:0,
        uniformMap:{...apertureMap(scene),...shadeMap(u),...lightUniforms(u),spellMap:()=>u.spellMap,spellEye:()=>u.spellEye,spellEast:()=>u.spellEast,spellNorth:()=>u.spellNorth,
          sunWorld:()=>u.sunWorld,detailPhase:()=>u.detailPhase}});
      return {mesh:collision,command,instances,magic:new Float32Array(272*8),extra:0};
  }
  const chips=journal('stone'),unique=new Map();
  function release(id){
    unique.get(id)?.command.vertexArray.destroy();
    unique.delete(id);
  }
  function cutGroup(id,boxes,row,source){
    release(id);
    const mesh=stoneGeometry(boxes),g=makeGroup(mesh,mesh);
    g.data=row;g.command.modelMatrix=source.modelMatrix;g.command.boundingVolume=source.boundingVolume;
    unique.set(id,g);
    changedStones=true;
    return g;
  }
  // The jet checks hundreds of positions per step. Index the same rendered
  // triangles used by the feet in 4 m cells, including overlapping stones.
  const nearby=new Map(),deposited=new Map(),motions=new Map(),bodies=[],loose=[];
  let dynamic=[],changedStones=false;
  const cuts=harvestLog('stone');
  const candidates=(q,r)=>dynamic.filter(({body:b})=>b.r&&Math.abs(b.lat-q.lat)*111195<=b.r*3.5+r&&distance(b,q)<=b.r*3.5+r);
  function strike(q,r,damage=false,near=dynamic){
    if(!enabled||!origin)return;
    for(const ent of near){
      const {body:b,group,i,id}=ent;
      if(!b.r||Math.abs(b.lat-q.lat)*111195>b.r*3.5+r||!Number.isFinite(b.z)||q.z<b.z-r||q.z>b.z+3*b.r+r||distance(b,q)>b.r*3.5+r)continue;
      const [dx,dy]=offset(b,q),c=Math.cos(b.angle),s=Math.sin(b.angle);
      const x=(c*dx+s*dy)/b.r,y=(c*dy-s*dx)/b.r;
      const boxes=group.mesh.solids;
      if(!boxes)continue;
      const hit=closest(boxes,[x,y,(q.z-b.z)/b.r],r/b.r);
      if(!hit)continue;
      if(damage){
        const cut=notch(hit.at,b.r,damage);
        const rest=carve(boxes,cut);
        const row=group.data.slice(i,i+8);
        group.data[i+3]=0;changedStones=true;
        if(rest.length){
          chips.save(id,[...(chips.get(id)||[]),cut]);
          ent.group=cutGroup(id,rest,row,group.command);ent.i=0;
          surfaces.set(b,ent.group.mesh);
          indexRock(nearby,ent.group.mesh,row,0);
        }else{
          cuts.cut(id,1);chips.save(id,null);release(id);
          b.r=0;motions.delete(id);
          const j=bodies.indexOf(b);if(j>=0)bodies.splice(j,1);
        }
        job=null;changed=true;
        splinters(scene,q,false,damage==='arrow'?3:9);
      }
      return b;
    }
  }
  const floorAt=p=>rockFloor(field,p,ground(p.lon,p.lat));
  function coarseFloor(p){
    work.longitude=p.lon*rad;work.latitude=p.lat*rad;
    return rockFloor(field,p,surfaceHeight(C,globe,work,false)+field.delta(p));
  }
  function airAt(p){
    if(!field.sources.length&&!field.squall?.strength)return;
    return field.affect({u:0,v:0,w:0,temp:16,rh:40,pressure:1010,cloud:0,turb:0},p.lon,p.lat);
  }
  const surfaces=new WeakMap();
  function advanceStones(observer,player,dt,t){
    bodies.length=loose.length=0;
    for(const entry of dynamic){
      const {body:b,group,i}=entry;
      if(!b.r)continue;
      const d=distance(observer,b);
      if(d<47&&b.r>0)loose.push(b);
      if(d<75&&b.r>.12){bodies.push(b);surfaces.set(b,group.mesh)}
      const active=d<b.r+1.6||b.moved&&b.sleep<=.45||d<14&&(field.sources.length||field.squall?.strength);
      if(!active&&entry.revision===field.revision&&entry.next>t)continue;
      if(!active&&d>75&&entry.revision===field.revision)continue;
      entry.revision=field.revision;entry.next=t+750;
      moveStone(b,dt,d<18?floorAt:coarseFloor,player,d<75?airAt(b):null);
      if(!Number.isFinite(b.z))continue;
      if(b.moved)motions.set(entry.id,b);
      const a=group.data;
      V.fromDegrees(b.lon,b.lat,b.z,C.Ellipsoid.WGS84,pt);
      M.multiplyByPoint(origin.inverse,pt,pt);
      if(Math.abs(a[i]-pt.x)+Math.abs(a[i+1]-pt.y)+Math.abs(a[i+2]-pt.z)>.004){
        a[i]=pt.x;a[i+1]=pt.y;a[i+2]=pt.z;a[i+4]=Math.cos(b.angle);a[i+5]=Math.sin(b.angle);
        changedStones=true;
      }
    }
    if(changedStones){
      nearby.clear();
      for(const {group,i} of dynamic)if(Math.abs(group.data[i])<84&&Math.abs(group.data[i+1])<84)indexRock(nearby,group.mesh,group.data,i);
    }
    if(motions.size>1400)for(const [id,b] of motions){
      if(distance(b,observer)>850)motions.delete(id);
      if(motions.size<=1024)break;
    }
  }
  const key=(x,y)=>x+65536*y;
  function indexRock(map,mesh,data,i){
    const d=data[i+3]*Math.sqrt(12),x=data[i],y=data[i+1];
    const entry={mesh,data,i};
    for(let a=Math.floor((x-d)/4);a<=Math.floor((x+d)/4);a++)
    for(let b=Math.floor((y-d)/4);b<=Math.floor((y+d)/4);b++){
      const k=key(a,b);
      if(!map.has(k))map.set(k,[]);
      map.get(k).push(entry);
    }
  }
  function* prepare(focus){
    const {lon,lat,range,floor}=focus;
    const center=V.fromDegrees(lon,lat,floor);
    const frame=C.Transforms.eastNorthUpToFixedFrame(center),inverse=M.inverseTransformation(frame,new M());
    const positions=groups.map(()=>[]),tracked=[];
    let largest=0,smallest=Infinity,count=0,k=0;
    for(const c of scatter(lon,lat,range,3)){
      const d=distance(c,focus);
      if(d>=151&&d>c.radius*115&&!motions.has(c.id))continue;
      if(++k%40===0)yield;
      work.longitude=c.lon*rad;work.latitude=c.lat*rad;
      const h=surfaceHeight(C,globe,work,false);
      if(!Number.isFinite(h)||h<.18||inLake(c.lon,c.lat))continue;
      work.longitude+=2.1/6371000/Math.cos(work.latitude);
      const right=surfaceHeight(C,globe,work,false)??h;
      work.longitude=c.lon*rad;work.latitude+=2.1/6371000;
      const above=surfaceHeight(C,globe,work,false)??h;
      const grade=Math.hypot(right-h,above-h)/2.1;
      if(grade>1.3||c.chance>.11+.37*grade+.18*clamp((h-1100)/950,0,1))continue;
      const groupIndex=d>Math.max(23,c.radius*24)&&!motions.has(c.id)?c.mesh+groups.length/2:c.mesh;
      const a=positions[groupIndex];
      if(a.length>=8192)continue;
      const remaining=cuts.remaining(c.id);
      if(!remaining)continue;
      const b=motions.get(c.id)??stoneBody(c,c.radius,c.angle,NaN);
      b.r=c.radius*remaining;
      if(!Number.isFinite(b.z))b.z=rockFloor(field,b,h+field.delta(b))-b.r*.19;
      if(d<151||b.moved)tracked.push({id:c.id,original:c.radius,body:b,group:groups[groupIndex],i:a.length,revision:field.revision,next:0});
      V.fromDegrees(b.lon,b.lat,b.z,C.Ellipsoid.WGS84,pt);
      M.multiplyByPoint(inverse,pt,pt);
      a.push(pt.x,pt.y,pt.z,b.r,Math.cos(b.angle),Math.sin(b.angle),h,.09+.14*c.mesh/10);
      count++;largest=Math.max(largest,c.radius);smallest=Math.min(smallest,c.radius);
    }
    const bounds=new C.BoundingSphere(center,1920);
    dynamic=tracked;nearby.clear();
    const touched=new Set();
    groups.forEach(({command},i)=>{
      const a=new Float32Array(positions[i]);
      groups[i].data=a;
      for(let j=0;j<a.length;j+=8)if(Math.abs(a[j])<84&&Math.abs(a[j+1])<84)indexRock(nearby,groups[i].mesh,a,j);
      command.modelMatrix=frame;command.boundingVolume=bounds;command.instanceCount=a.length/8;
    });
    for(const ent of tracked){
      const marks=chips.get(ent.id);
      if(!marks)continue;
      touched.add(ent.id);
      const {group:g,i,id}=ent,row=g.data.slice(i,i+8);
      g.data[i+3]=0;
      let part=unique.get(id);
      if(!part)part=cutGroup(id,marks.reduce(carve,g.mesh.solids),row,g.command);
      part.data.set(row);part.command.modelMatrix=frame;part.command.boundingVolume=bounds;
      ent.group=part;ent.i=0;
      indexRock(nearby,part.mesh,part.data,0);
    }
    for(const id of unique.keys())if(!touched.has(id))release(id);
    changedStones=true;
    Object.assign(info,{count,largest,smallest:count?smallest:0});
    origin={...focus,inverse,frame};
  }
  // Append moving and deposited spell rocks to the existing material pass.
  // Only settled instances participate in collision queries.
  function magicalStones(observer,player,dt){
    deposited.clear();
    for(const group of groups){
      group.extra=0;
    }
    function add(q,rock,h,solid){
      const group=groups[rock.mesh];
      if(!group||!Number.isFinite(h)||distance(observer,q)>510)return;
      V.fromDegrees(q.lon,q.lat,h,C.Ellipsoid.WGS84,pt);
      M.multiplyByPoint(origin.inverse,pt,pt);
      const row=[pt.x,pt.y,pt.z,rock.radius,Math.cos(rock.angle),Math.sin(rock.angle),h,.09+.14*rock.mesh/10];
      if(group.extra>=group.magic.length)return;
      group.magic.set(row,group.extra);
      group.extra+=8;
      if(solid)indexRock(deposited,group.mesh,row,0);
    }
    for(const edit of field.edits){
      if(!edit.rock||distance(observer,edit)>330)continue;
      const r=edit.rock;
      const b=r.motion??=stoneBody(edit,r.radius,r.angle,NaN);
      moveStone(b,dt,floorAt,player,airAt(b));
      if(distance(b,observer)<75){bodies.push(b);loose.push(b)}
      add(b,{...r,angle:b.angle},b.z,true);
    }
    for(const q of field.flying)add(q,q.rock,q.h,false);
  }
  const distance=(p,q)=>111195*Math.hypot(wrap(p.lon-q.lon)*Math.cos(p.lat*rad),p.lat-q.lat);
  let enabled=false;
  function tick(observer,floor,t,player=observer,dt=.016){
    const {lon,lat,range}=observer;
    enabled=groups&&range<1500&&Math.abs(lat)<78&&!u.airOverlay;
    if(!enabled){bodies.length=loose.length=0;job=null;origin=null;info.count=0;return;}
    if(job&&distance(job,observer)>30)job=null;
    if(!job&&(!origin||distance(origin,observer)>3||Math.abs(range-origin.range)>Math.max(2,range*.07)||
        (changed||Math.abs(floor-origin.floor)>.35)&&t-last>450)){
      changed=false;last=t;
      job={lon,lat,range,floor};job.tasks=prepare(job);
    }
    if(job){
      const end=performance.now()+1.35;
      do{if(job.tasks.next().done){job=null;break;}}while(performance.now()<end);
    }
    enabled=origin&&distance(origin,observer)<48&&(distance(origin,observer)>1||Math.abs(origin.floor-floor)<4);
    if(enabled&&field){
      advanceStones(observer,player,dt,t);
      magicalStones(observer,player,dt);
    }else bodies.length=loose.length=0;
  }
  scene.primitives.add({
    isDestroyed:()=>destroyed,
    update(frame){
      if(!enabled||scene.onLeviathan||!frame.passes.render)return;
      const changed=view.update(origin.frame,frame.cullingVolume.planes)||changedStones;changedStones=false;
      info.submitted=0;
      for(const group of unique.size?[...groups,...unique.values()]:groups){
        const {command,instances,magic,extra}=group;
        if(changed){
          group.used=visibleStones(group.data,view.planes,visible);
          if(group.used)instances.copyFromArrayView(visible.subarray(0,group.used));
        }
        if(extra)instances.copyFromArrayView(magic.subarray(0,extra),group.used*4);
        command.instanceCount=(group.used+extra)/8;
        info.submitted+=command.instanceCount;
        if(command.instanceCount)frame.commandList.push(command);
      }
    },
    destroy(){
      for(const id of unique.keys())release(id);
      destroyed=true;off();shader.destroy();
      for(const g of groups??[])g.command.vertexArray.destroy();
    }
  });
  function top(lon,lat,h){
    if(!enabled||!origin||!Number.isFinite(h))return h;
    V.fromDegrees(lon,lat,h,C.Ellipsoid.WGS84,pt);
    M.multiplyByPoint(origin.inverse,pt,pt);
    let z=pt.z;
    const cell=key(Math.floor(pt.x/4),Math.floor(pt.y/4));
    for(const map of [nearby,deposited])for(const {mesh,data,i} of map.get(cell)||[]){
      const r=data[i+3],dx=pt.x-data[i],dy=pt.y-data[i+1];
      if(!r||dx*dx+dy*dy>r*r*12)continue;
      const c=data[i+4],s=data[i+5];
      const v=stoneTop(mesh,(c*dx+s*dy)/r,(c*dy-s*dx)/r);
      z=Math.max(z,data[i+2]+r*v);
    }
    return h+(z-pt.z);
  }
  function hit(q,z,r,u,v,w){
    for(const b of bodies){
      const [x,y]=offset(q,b),d=Math.hypot(x,y,z-b.z);
      if(d>=r+b.r||b.r>1.9)continue;
      shove(b,u*.5,v*.5,Math.max(1,Math.abs(w)*.34));
    }
  }
  const profile=b=>surfaces.has(b)?outline(surfaces.get(b)):null;
  return {tick,info,ready,top,bodies,loose,hit,strike,candidates,profile};
}
