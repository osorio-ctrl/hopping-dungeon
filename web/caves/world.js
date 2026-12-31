import {apertureMap} from '../mage/visibility.js';
import {mineralize,extract} from '../items/mines.js';
import {harvestLog} from '../combat/harvest.js';
import {outerTread} from './rim.js';
import {footprint} from './portal.js';
import {sitesNear,network,fracture,profiles,stops,profileFor} from './network.js';
import {shell,vertex,fragment} from './mesh.js';
import {offset,point} from '../magic/coordinates.js';

export function destination(kind){
  if(!Object.hasOwn(stops,kind))return;
  const {step,run}=profiles[kind];
  return point(stops[kind],0,(run-(kind==='gigante'?12:kind==='gruta'?4:kind==='marina'?3:6))*step);
}

export function roomAt(net,x,y,z,r=0,exitHead=-Infinity){
  const c=net.sample(x,y);
  if(!c)return;
  // Only a jump from open air can reach the outside of a vault.
  // Keep the lower passage whenever the standing capsule fits under it.
  if(!c.open&&exitHead>c.ceiling&&z<c.ceiling)
    return {height:c.ground,ceiling:Infinity,terrain:true,water:false,cell:c,roof:true};
  if(!c.open&&(!Number.isFinite(z)||z>=c.ceiling)){
    if(c.cap)return {height:c.ground,ceiling:Infinity,terrain:true,water:false,cell:c,roof:true};
    return;
  }
  let floor=c.floor,ceiling=c.ceiling;
  if(c.shelf){
    if(z>=c.shelf.bottom||!Number.isFinite(z))return {height:c.shelf.top,ceiling,terrain:true,water:net.marine,cell:c,upper:true};
    ceiling=c.shelf.bottom;
  }
  if(c.radius&&Math.max(Math.abs(x-c.x),Math.abs(y-c.y))<c.radius+r){
    floor+=c.spire;ceiling-=c.pendant;
  }
  if(r>0){
    // Test the capsule against the same boundary cells used by shell().
    const dx=x-c.x,dy=y-c.y,edge=net.step*.5-r;
    function side(d){
      const b=net.neighbour(c,d);
      if(!b){
        const rim=outerTread(c,d,x,y,net.step);
        if(c.open&&Number.isFinite(rim))floor=Math.max(floor,rim);
        return;
      }
      if(!b.open&&(z>=b.ceiling||c.open&&exitHead>b.ceiling))floor=Math.max(floor,b.ground);
      else {floor=Math.max(floor,b.floor);ceiling=Math.min(ceiling,b.ceiling)}
    }
    if(Math.abs(dx)>edge)side(Math.sign(dx));
    if(Math.abs(dy)>edge)side(Math.sign(dy)*1024);
  }
  return {height:floor,ceiling,terrain:true,water:net.marine,cell:c,pool:c.pool};
}

export function caveWorld(C,scene,u,ground,depth){
  const {context}=scene,M=C.Matrix4,V=C.Cartesian3,D=C.Cartesian4;
  const inverse=new M(),eye=new V(),probe=new V();
  const rejected=new Map();
  let refit,nextFit=0,net,basin,frame,cmd,shader,dark=0,last=-Infinity,clock=0,sun=1,destroyed=false,stats;
  const changes=new Map(),history=harvestLog('ore');
  let erase;
  function release(){
    cmd?.vertexArray.destroy();cmd=null;refit=null;erase=null;net=null;basin=null;stats=null;dark=0;u.caveEye.w=0;
  }
  const geo=new C.Cartographic();
  // Sample in the same rotated tangent frame as the shader, including
  // ellipsoid curvature for large ravines and distant skylights.
  function tread(x,y){
    V.fromElements(x,y,net.datum,probe);
    M.multiplyByPoint(frame,probe,probe);
    C.Cartographic.fromCartesian(probe,C.Ellipsoid.WGS84,geo);
    const lon=geo.longitude*180/Math.PI,lat=geo.latitude*180/Math.PI;
    const h=net.marine?-depth({lon,lat}):ground.planted?.(lon,lat);
    if(Number.isFinite(h))return h+net.datum-geo.height;
  }
  const section=new C.Cartesian4();
  function build(){
    const {vertices,indices,drips,columns,pools,breakdown,refresh}=shell(net,tread);
    stats={kind:net.kind,rooms:net.chambers.length,branches:net.routes.length,shafts:net.shafts.length,shelves:net.shelves.length,cells:net.cells.size,columns,drips,pools,breakdown,triangles:indices.length/3};
    const usage=C.BufferUsage.STATIC_DRAW;
    const vertexBuffer=C.Buffer.createVertexBuffer({context,usage,typedArray:vertices});
    erase=node=>{
      vertices.fill(0,node.from,node.to);
      vertexBuffer.copyFromArrayView(vertices.subarray(node.from,node.to),node.from*4);
    };
    refit=()=>{
      const patch=refresh(vertices,96);
      if(patch)vertexBuffer.copyFromArrayView(patch.data,patch.offset);
    };
    const indexBuffer=C.Buffer.createIndexBuffer({context,usage,typedArray:indices,indexDatatype:C.IndexDatatype.UNSIGNED_INT});
    const vertexArray=new C.VertexArray({context,indexBuffer,attributes:[0,1].map(index=>({
      index,vertexBuffer,componentsPerAttribute:3,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:24,offsetInBytes:12*index}))});
    shader??=C.ShaderProgram.fromCache({context,attributeLocations:{rockPosition:0,detail:1},
      vertexShaderSource:vertex,fragmentShaderSource:fragment});
    cmd?.vertexArray.destroy();
    const bounds=C.BoundingSphere.fromVertices(vertices,C.Cartesian3.ZERO,6);
    cmd=new C.DrawCommand({vertexArray,modelMatrix:frame,shaderProgram:shader,pass:C.Pass.OPAQUE,
      boundingVolume:C.BoundingSphere.transform(bounds,frame),
      renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,cull:{enabled:false}}),
      uniformMap:{...apertureMap(scene),sectionLens:()=>section,floorOffset:()=>u.mageFloor.y,caveTime:()=>clock,caveSun:()=>sun,subsea:()=>net.marine?1:0}});
  }
  scene.primitives.add({update(f){if(cmd&&f.passes.render)f.commandList.push(cmd)},
    isDestroyed:()=>destroyed,destroy(){destroyed=true;release();shader?.destroy()}});
  const surfaceAt=p=>ground.planted?.(p.lon,p.lat)??ground(p.lon,p.lat);
  function load(site,heading){
    const sea=site.kind==='marina';
    const {step,rows,run}=profileFor(site);
    // Look for a real uphill face. The same rotation is used for sampling,
    // locating the avatar and cutting the globe, including at high latitudes.
    let angle=heading??0,best=-Infinity;
    if(heading==null&&!site.featured)for(let k=0;k<12;k++){
      const a=k*Math.PI/6;
      const at=d=>{
        const p=point(site,-Math.sin(a)*d,Math.cos(a)*d);
        return sea?-depth(p):surfaceAt(p);
      };
      const front=at(0),grade=at(step*run)-front;
      const shoulder=at(step*run*1.35)-front;
      const entry=at(step*2)-front;
      const score=Math.min(grade,run*.66)+Math.min(shoulder,run*.9)*.32
        -Math.abs(entry)*.78-Math.max(0,-entry)*3;
      if(score>best){best=score;angle=a}
    }
    const cos=Math.cos(angle),sin=Math.sin(angle);
    const measure=(x,y)=>{
      const p=point(site,x*cos-y*sin,y*cos+x*sin);
      return sea?-depth(p):surfaceAt(p);
    };
    const surface=surfaceAt(site);
    if(!Number.isFinite(surface)||sea!==(surface<.2))return;
    const spacing=step*4,cache=new Map();
    function height(x,y){
      // Keep the surface seam exact. Interpolate buried rock between probes.
      if(y<=(run+1)*step||Math.abs(x)<3*step)return measure(x,y);
      const i=Math.floor(x/spacing),j=Math.floor(y/spacing),u=x/spacing-i,v=y/spacing-j;
      const at=(a,b)=>{
        const k=b*1024+a;
        if(!cache.has(k))cache.set(k,measure(a*spacing,b*spacing));
        return cache.get(k);
      };
      return (1-v)*((1-u)*at(i,j)+u*at(i+1,j))+v*((1-u)*at(i,j+1)+u*at(i+1,j+1));
    }
    if(!site.featured)for(let j=0;j<=8;j++){
      const z=measure(0,rows*step*j/8);
      if(!Number.isFinite(z)||(sea?z> -6||z< -65:z<4))return;
    }
    const model=network(site,height);
    if(!model?.cells.size||!model.sample(0,.1))return;
    // Never strand an entrance where the local DEM is too steep.
    if(!site.featured&&(Math.abs(model.sample(0,.1).floor-model.datum)>1||
      model.centres.some((x,j)=>!model.sample(x*model.step,(j+.5)*model.step))))return;
    release();net=model;net.heading=angle;
    for(const index of changes.get(site.id)??[]){
      const cell=net.cells.get(index);
      if(cell){fracture(cell,20);cell.broken=.001}
    }
    frame=C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(site.lon,site.lat,0));
    if(angle)M.multiplyByMatrix3(frame,C.Matrix3.fromRotationZ(angle),frame);
    M.inverseTransformation(frame,inverse);
    V.fromElements(frame[0],frame[1],frame[2],u.caveSide);
    V.fromElements(frame[4],frame[5],frame[6],u.caveAlong);
    u.caveStep=net.step;
    u.spellMap.copyFrom({source:{arrayBufferView:footprint(net),width:256,height:256},yOffset:256});
    // Reject dry stretches before starting the local wave solver.
    if(!sea&&net.wet){
      const wet=new Set(),key=(i,j)=>i+4096*j;
      let level;
      for(const c of net.cells.values())if(Number.isFinite(c.pool)){
        level=c.pool;wet.add(key(Math.floor(c.x/72),Math.floor(c.y/72)));
      }
      if(wet.size)basin={level,get shade(){return dark},near(){
        const x=Math.floor(eye.x/72),y=Math.floor(eye.y/72);
        for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++)if(wet.has(key(i,j)))return true;
        return false;
      },contains(lon,lat){
        V.fromDegrees(lon,lat,0,undefined,probe);
        M.multiplyByPoint(inverse,probe,probe);
        const cell=model.sample(probe.x,probe.y);
        return cell?.pool===level&&cell.floor<level;
      }};
    }
    mineralize(net,history);
    build();return true;
  }
  function tick(state,t,ready,beam){
    clock=t*.001;
    section.w=0;
    if(scene.sectionEarth&&net&&inverse){
     V.fromDegrees(state.lon,state.lat,state.walkZ+2,undefined,probe);M.multiplyByPoint(inverse,probe,probe);
     C.Cartesian4.fromElements(probe.x,probe.y,probe.z,1,section);
    }
    if(!ready||state.deck||state.map||state.range>1450){if(net)release();last=-Infinity;return}
    const p=state.free??state;
    if(clock-last>.55){
      last=clock;
      const pinned=net&&locate(p,state.walkZ);
      for(const [id,until] of rejected)if(clock>=until)rejected.delete(id);
      const d=net?Math.hypot(...offset(p,net.site)):Infinity;
      // Refine an approach on the drawn terrain, but do not rotate the
      // entrance or replace a tunnel while somebody is walking inside.
      if(net&&(!pinned||pinned.cell.open&&pinned.cell.j<2)&&!rejected.has(net.site.id)){
        const h=net.marine?-depth(net.site):surfaceAt(net.site);
        if(Math.abs(h-net.datum)>.85&&!load(net.site,net.heading))
          rejected.set(net.site.id,clock+4);
      }
      if(!pinned){
        const sites=sitesNear(p,ground(p.lon,p.lat)<.2);
        const first=sites.find(s=>s.id===net?.site.id||!rejected.has(s.id));
        // Keep a gallery stable at sector boundaries. Only try one new
        // layout at a time, and skip failed sites on the following tick.
        if(net&&(d>(net.kind==='gigante'?1350:385)||net.site.featured&&first?.id!==net.site.id))release();
        if(first&&first.id!==net?.site.id&&(first.featured||!net||d>=310||d>first.distance+72)){
          if(!load(first))rejected.set(first.id,clock+18);
        }
      }
    }
    if(refit&&clock>=nextFit){refit();nextFit=clock+.16}
    sun=beam.w;
  }
  function updateEye(){
    if(!net)return;
    M.multiplyByPoint(inverse,scene.camera.positionWC,eye);
    const room=net.sample(eye.x,eye.y);
    const shade=room&&eye.z<room.ceiling?1-room.light:0;
    dark+=(shade-dark)*.19;
    D.fromElements(eye.x,eye.y,eye.z-net.datum,net.marine?-1:net.kind==='barranco'?2:1,u.caveEye);
  }
  function locate(p,z,r=0,exitHead){
    if(!net)return;
    V.fromDegrees(p.lon,p.lat,0,undefined,probe);
    M.multiplyByPoint(inverse,probe,probe);
    return roomAt(net,probe.x,probe.y,z,r,exitHead);
  }
  function mine(q,r){
    if(!net)return;
    V.fromDegrees(q.lon,q.lat,q.z,undefined,probe);
    M.multiplyByPoint(inverse,probe,probe);
    const node=extract(net,probe.x,probe.y,probe.z,r,history);
    if(node){erase(node);return node.key}
    // Dripstone can be knocked off independently of a full cave-in.
    const c=net.sample(probe.x,probe.y);
    if(!c||!c.radius||c.pier||c.broken||Math.max(Math.abs(probe.x-c.x),Math.abs(probe.y-c.y))>c.radius+r)return;
    if(probe.z-r>c.floor+c.spire&&probe.z+r<c.ceiling-c.pendant)return;
    c.broken=Math.max(.001,clock);
    if(!changes.has(net.site.id))changes.set(net.site.id,new Set());
    changes.get(net.site.id).add(c.j*1024+c.i);
    build();return 'stone';
  }
  function disturb(p,z,shock){
    if(!net||shock<7)return;
    const hit=locate(p,z);
    if(!hit)return;
    const c=hit.cell;
    let count=0;
    for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
      const at=net.sample(c.x+i*net.step,c.y+j*net.step);
      if(count>=4||!fracture(at,shock-.45*Math.hypot(i,j)))continue;
      at.broken=Math.max(.001,clock);
      if(!changes.has(net.site.id))changes.set(net.site.id,new Set());
      changes.get(net.site.id).add(at.j*1024+at.i);
      count++;
    }
    if(count)build();
  }
  return {tick,updateEye,locate,mine,disturb,get basin(){return basin},get dark(){return dark},get stats(){return stats},get net(){return net}};
}
