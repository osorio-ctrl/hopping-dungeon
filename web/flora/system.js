import {gustUniforms} from '../weather/gust-map.js';
import {branchMotion} from './branches.js';
import {forestCover} from './sight.js';
import {brushMap,trunkRadius,enteringTrunk} from './contact.js';
import {felling} from './felling.js';
import {rockFloor} from '../rocks/dynamics.js';
import {harvestLog,splinters} from '../combat/harvest.js';
import {meshBuffers,viewPlanes} from '../instances.js';
import {foliageStencil,apertureMap} from '../mage/visibility.js';
import {plantUniforms} from '../magic/surface.js';
import {cutPlant,plantContact,carve,journal,localHit,splitWood} from '../combat/carve.js';
import {offset} from '../magic/coordinates.js';
import {foliage,groveMesh,plantGeometry,plantSolids} from './particles.js';
import {point as pointAt} from '../magic/coordinates.js';
import {uprooted} from './roots.js';
import {biomes} from './catalog.js';
import {forestLight} from './light.js';
import {woodland,groveCells} from './woodland.js';
import {surfaceHeight} from '../grass/horizon.js';
import {wrap,clamp,seed} from '../world.js';
import {loadMaps,candidates,density} from './habitat.js';
import {vertexShaderSource,fragmentShaderSource} from './material.js';

const rad=Math.PI/180;
export function vegetation(C,scene,mobile,shift,inLake,field){
  const {context,globe}=scene;
  const info={trees:0,understory:0,submitted:0,fallen:0,bare:0,site:null};
  let lookup,enabled=false,destroyed=false,seconds=0,visibility=0;
  const woods=woodland(C,context),light=forestLight(C,context,woods,mobile);
  const ready=loadMaps().then(fn=>{
    lookup=(lon,lat)=>{
      const env=fn(lon,lat),woodsHere=woods.sample(lon,lat);
      if(!env.biome||woodsHere===undefined||env.cover===0||env.cover===13||env.cover===15)return env;
      if(woodsHere&&env.cover>5)env.cover=[3,5,6].includes(env.biome)?1:2;
      if(!woodsHere&&env.cover<=5)env.cover=9;
      return env;
    };
  });
  const focus=new C.Cartesian3(),eye=new C.Cartesian3(),point=new C.Cartesian3();
  const pos=new C.Cartographic(),uniforms=globe.material.uniforms;
  const shader=C.ShaderProgram.fromCache({context,vertexShaderSource,fragmentShaderSource,
    attributeLocations:{point:0,pigment:1,root:2,traits:3,spray:4,touchPoint:5,leafTilt:6}});
  const renderState=C.RenderState.fromCache({...foliageStencil(C),depthTest:{enabled:true},depthMask:true,cull:{enabled:false}});
  let forest=0,covered=false,elapsed=1;
  function updateCover(state,surface,dt){
    const cam=scene.camera,pos=cam.positionCartographic,focus=uniforms.mageWindow;
    elapsed+=dt;
    if(!enabled||state.deck||focus.z<=0||!Number.isFinite(surface)){
      covered=false;elapsed=1;forest=0;
    }else if(elapsed>=.06){
      elapsed=0;
      const M=C.Matrix4,V=C.Cartesian3,proj=cam.frustum.projectionMatrix;
      const inv=M.inverseTransformation(C.Transforms.eastNorthUpToFixedFrame(cam.positionWC),new M());
      function axis(v,scale=1){
        const a=M.multiplyByPointAsVector(inv,v,new V());
        return [a.x*focus.w/scale,a.y*focus.w/scale,a.z*focus.w/scale];
      }
      covered=forestCover(trunks,{lon:pos.longitude/rad,lat:pos.latitude/rad,z:pos.height},
        {forward:axis(cam.directionWC),right:axis(cam.rightWC,proj[0]),up:axis(cam.upWC,proj[5])},covered);
    }
    forest=covered?Math.min(1,forest+dt*7):Math.max(0,forest-dt*6);
    info.treeCover=forest;
  }
  const breeze=new C.Cartesian2(),branches=branchMotion();
  let bends=new Map();
  const uniformMap={...gustUniforms(scene),groveCover:()=>forest,...apertureMap(scene),...brushMap(scene),baseAltitude:()=>current?.floor??0,...plantUniforms(uniforms),seconds:()=>seconds,focus:()=>focus,eyeLocal:()=>eye,
    visibility:()=>visibility,airWind:()=>breeze,localMap:()=>uniforms.localMap,airShift:()=>shift,sunWorld:()=>uniforms.sunWorld};
  const batches=new Map();
  function batch(vertices,count,tree=true){
    const {vertex:buf,indexBuffer}=meshBuffers(C,context,vertices,11);
    const instances=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.DYNAMIC_DRAW,
      sizeInBytes:32*Math.max(32,2**Math.ceil(Math.log2(count)))});
    const contacts=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.DYNAMIC_DRAW,
      sizeInBytes:instances.sizeInBytes/32*28});
    const attr=(index,vertexBuffer,n,stride,offset,instanceDivisor=0)=>({index,vertexBuffer,
      componentsPerAttribute:n,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:stride,
      offsetInBytes:offset,instanceDivisor});
    const vertexArray=new C.VertexArray({context,indexBuffer,attributes:[
      attr(0,buf,3,44,0),attr(1,buf,4,44,12),attr(4,buf,4,44,28),attr(2,instances,4,32,0,1),attr(3,instances,4,32,16,1),
      attr(5,contacts,4,28,0,1),attr(6,contacts,3,28,16,1)]});
    const draw=new C.DrawCommand({vertexArray,shaderProgram:shader,uniformMap:{...uniformMap,treeBatch:()=>tree},renderState,pass:C.Pass.OPAQUE,
      primitiveType:C.PrimitiveType.TRIANGLES,count:vertices.length/11});
    // Keep the largest projected lobes for moving shadows outside the
    // close contact zone. Sort once per species rather than per instance.
    const area=([,,,w,d,h])=>w*d+h*(w+d);
    const blocks=vertices.blocks;
    const lobes=blocks.slice().sort((a,b)=>area(b)-area(a));
    const highest=part=>blocks.filter(b=>b[6]===part).sort((a,b)=>b[2]+.5*b[5]-a[2]-.5*a[5])[0];
    return {draw,instances,contacts,slots:new Map(),sent:[],blocks,vertices,canopy:highest(1),flower:highest(2),crown:lobes.slice(0,16),tuft:lobes.slice(0,3)};
  }
  function release(key){
    batches.get(key).draw.vertexArray.destroy();
    batches.delete(key);
  }
  // Cull whole plants against the four side planes before running leaf shaders.
  const view=viewPlanes(C),{planes}=view;
  const zero=new Float32Array(7);
  function upload(b,id){
    for(const slot of b.sent)b.contacts.copyFromArrayView(zero,slot*28);
    b.sent.length=0;
    for(const [key,s] of bends){
      const slot=id==null?b.slots.get(key):id===key?0:undefined;
      if(slot==null)continue;
      b.contacts.copyFromArrayView(s.data,slot*28);b.sent.push(slot);
    }
  }
  function compact(b){
    b.slots.clear();
    let n=0;
    const src=b.roots,out=b.packed;
    next:for(let i=0;i<src.length;i+=8){
      if(b.gone?.has(i)||b.overrides?.has(i))continue;
      const x=src[i],y=src[i+1],size=src[i+3],z=src[i+2]+.5*size;
      const radius=size*(src[i+6]===0?1.25:1.65)+2;
      for(const p of planes)if(x*p.x+y*p.y+z*p.z+p.w < -radius)continue next;
      if(x*x+y*y<110*110&&b.ids)b.slots.set(b.ids[i/8],n/8);
      for(let j=0;j<8;j++)out[n++]=src[i+j];
    }
    if(n)b.instances.copyFromArrayView(out.subarray(0,n));
    b.draw.instanceCount=n/8;
  }
  let current,pending,revision=0,terrainRevision=-1,dirtyRoots=false;
  const wood=felling(C,scene,mobile,batch,(lon,lat)=>{
    const q={lon,lat};
    return rockFloor(field,q,height(lon,lat)+field.delta(q));
  });
  const trunks=[],plants=[],cuts=harvestLog('flora');
  // Index the same roots used for harvest and camera occlusion. A root is
  // registered in all bins overlapped by its full collision radius.
  const bins=new Map(),leafBins=new Map(),weaponBins=new Map();
  let binOrigin;
  function region(a,r){
    if(!binOrigin)return [];
    const x=wrap(a.lon-binOrigin.lon)*Math.cos(binOrigin.lat*rad)*111195,y=(a.lat-binOrigin.lat)*111195;
    const keys=[];
    for(let j=Math.floor((y-r)/4);j<=Math.floor((y+r)/4);j++)
      for(let i=Math.floor((x-r)/4);i<=Math.floor((x+r)/4);i++)keys.push(j*65536+i);
    return keys;
  }
  function nearbyPlants(q,r,index=bins){
    const keys=region(q,r*1.02);
    if(keys.length===1)return index.get(keys[0])||[];
    const found=new Set();
    for(const key of keys)for(const a of index.get(key)||[])found.add(a);
    return found;
  }
  const edits=journal('flora'),pieces=new Map(),pendingCuts=new Map(),stumps=new Map();
  function ageStumps(dt){
    for(const [id,s] of stumps){
      s.age+=dt;
      if(s.age<16)continue;
      const part=pieces.get(id)?.part;
      const progress=Math.min(1,(s.age-16)/3);
      if(part){
        if(Math.floor(progress*6)>Math.floor(s.progress*6))splinters(scene,s.q,true,2);
        s.progress=progress;
        s.attr[0]=-2-progress;
        part.instances.copyFromArrayView(s.attr,28);
      }
      if(progress>=1){
        stumps.delete(id);cuts.cut(id,1);edits.save(id,null);
        freePart(id);if(current)current.rootsReady=false;
      }
    }
  }
  function freePart(id){
    const old=pieces.get(id);
    if(old)old.part.draw.vertexArray.destroy();
    pieces.delete(id);
  }
  function replace(a,boxes){
    const {batch:b,i,id}=a;
    freePart(id);
    (b.overrides??=new Set()).add(i);
    dirtyRoots=true;light.hide();
    a.boxes=boxes;
    if(!boxes.length){b.gone?.add(i);cuts.cut(id,1);edits.save(id,null);return}
    const part=batch(plantGeometry(boxes),1,a.tree);
    part.instances.copyFromArrayView(b.roots.subarray(i,i+8));
    part.draw.instanceCount=1;part.draw.modelMatrix=current.frame;
    pieces.set(id,{part,boxes,b});
  }
  function startStump(a){
    stumps.set(a.id,{age:0,q:{lon:a.lon,lat:a.lat,z:a.z+.2},progress:0,attr:new Float32Array(1)});
  }
  function restore(a,mark){
    const b=a.batch,prev=pieces.get(a.id);
    if(prev?.b===b&&prev.part.draw.modelMatrix===current.frame){a.boxes=prev.boxes;return}
    let boxes=plantSolids(b.vertices,a.tree,b.roots[a.i+6]>.5);
    for(const cut of mark.cuts)boxes=carve(boxes,cut);
    if(mark.stump!=null){
      boxes=splitWood(boxes,mark.stump).stump;
      if(!stumps.has(a.id))startStump(a);
    }
    replace(a,boxes);
  }
  function strike(q,r,damage=false,near,velocity,origin){
    if(!enabled||!current)return;
    let leaves;
    if(wood.logs.length){
      const log=wood.hit(q,r,damage,velocity);
      if(log?.leaf)leaves=log;
      else if(log)return log;
    }
    for(const a of near??nearbyPlants(q,r)){
      const b=a.batch;
      if(b.gone.has(a.i)||q.z<a.z-r-.25||q.z>a.z+a.height*1.45+r)continue;
      const [dx,dy]=offset(a,q);
      if(Math.hypot(dx,dy)>a.reach+r)continue;
      const p=localHit(a,q,dx,dy),fallen=b.roots[a.i+6]>1.5;
      if(fallen){
        const u=p[0];p[0]=.05+u*b.roots[a.i+7]-p[2];p[2]=u;
      }
      const original=b.roots[a.i+6]>.5?(b.dryBoxes??=plantSolids(b.vertices,a.tree,true)):(b.liveBoxes??=plantSolids(b.vertices,a.tree));
      const boxes=a.boxes||original;
      const hit=plantContact(boxes,p,r/a.height);
      if(!hit)continue;
      if(damage){
        const mark=pendingCuts.get(a.id)?.mark||edits.get(a.id)||{cuts:[]};
        const from=origin&&!fallen?localHit(a,origin,...offset(a,origin)):p;
        const {rest,trunk,z}=cutPlant(boxes,original,hit,a.height,damage,from,a.tree,mark,!fallen);
        if(trunk){
          startStump(a);
          if(trunk.some(t=>t[9]))wood.fell({...a,z:a.z+z*a.height},velocity,trunk);
          const j=trunks.indexOf(a);if(j>=0)trunks.splice(j,1);
        }
        // Make the hole available to the very next arrow substep, while
        // rebuilding the mesh and saving the journal once per frame.
        a.boxes=rest;
        const fresh=!pendingCuts.has(a.id);
        pendingCuts.set(a.id,{a,mark});
        if(hit.box[6]){
          if(fresh)splinters(scene,q,false,3);
          leaves={id:a.id,tree:a.tree,leaf:true};
          continue;
        }
        splinters(scene,q,true,damage==='arrow'?3:8);
        return {...a,leaf:false};
      }
      return a;
    }
    return leaves;
  }
  function flushCuts(){
    for(const {a,mark} of pendingCuts.values()){
      edits.save(a.id,mark);
      replace(a,a.boxes);
    }
    pendingCuts.clear();
  }
  field.hitWood=(q,b)=>!!strike({...q,z:b.z},Math.min(2.5,b.radius),true,undefined,[b.u,b.v,b.w]);
  function blocked(q,player){
    if(!enabled)return false;
    for(const a of nearbyPlants(q,.23)){
      if(!a.tree||a.batch.gone.has(a.i)||a.batch.roots[a.i+6]>1.5||
        q.z+2.32<a.z||q.z>a.z+a.height)continue;
      if(a.boxes){
        const p=localHit(a,q,...offset(a,q)),r=.23/a.height;
        if(!a.boxes.some(b=>!b[6]&&p[2]<b[2]+b[5]/2&&p[2]+2.32/a.height>b[2]-b[5]/2&&
          Math.abs(p[0]-b[0])<b[3]/2+r&&Math.abs(p[1]-b[1])<b[4]/2+r))continue;
      }
      const d=distance(a,q);
      if(enteringTrunk(d,distance(a,player),a.radius))return true;
    }
    return false;
  }
  // Use the same persistent tree IDs as cutting. A paw pulverizes the
  // whole trunk, without spawning hundreds of rigid logs at the same time.
  function knockDown(q,r,velocity){
    if(!enabled||!current)return;
    for(let i=trunks.length-1;i>=0;i--){
      const a=trunks[i];
      if(distance(q,a)>r+a.radius||q.z>a.z+a.height||q.z+2*r<a.z||stumps.has(a.id))continue;
      const b=a.batch;
      const boxes=a.boxes||(b.liveBoxes??=plantSolids(b.vertices,true));
      const z=Math.min(.12,.32/a.height);
      const {trunk,stump}=splitWood(boxes,z);
      if(!trunk.length)continue;
      startStump(a);trunks.splice(i,1);
      wood.fell({...a,z:a.z+z*a.height},velocity,trunk);
      a.boxes=stump;
      pendingCuts.set(a.id,{a,mark:{cuts:[],stump:z}});
    }
  }
  function pulverize(q,r){
    const hit=[];
    for(const t of trunks){
      if(distance(t,q)>r+t.radius||!t.id||cuts.remaining(t.id)===0)continue;
      hit.push(t.id);
      if(pieces.has(t.id)){freePart(t.id);edits.save(t.id,null)}
      stumps.delete(t.id);pendingCuts.delete(t.id);
      if(hit.length<=5)splinters(scene,{...t,z:t.z+.4},true,5);
    }
    cuts.crush(hit);
    if(hit.length&&current)current.rootsReady=false;
    return hit.length;
  }
  function refreshRoots(){
    if(current.rootsReady&&terrainRevision===field.revision)return;
    current.rootsReady=true;
    terrainRevision=field.revision;
    let dust=0;
    trunks.length=plants.length=0;
    bins.clear();leafBins.clear();weaponBins.clear();binOrigin=current;
    const center={lon:current.lon,lat:current.lat};
    for(const [key,b] of batches){
      const roots=b.roots,old=b.gone,tree=key>=0&&key%10<5;
      const gone=new Set();
      for(let i=0;i<roots.length;i+=8){
        const x=roots[i],y=roots[i+1];
        if(Math.abs(x)>175||Math.abs(y)>175)continue;
        const q=pointAt(center,x,y),h=current.floor+roots[i+2]+.015;
        const id=b.ids?.[i/8];
        if(id&&cuts.remaining(id)===0){freePart(id);gone.add(i);continue;}
        if(uprooted(field,q,h)){
          freePart(id);
          if(field.crushed(q)||field.caves?.locate(q,h)?.cell.open){
            if(id&&field.crushed(q)&&!old?.has(i)&&tree&&Math.hypot(x,y)<50&&dust++<5)splinters(scene,{...q,z:h+.3},true,4);
          }else if(tree&&id&&Math.hypot(x,y)<85){
            const size=roots[i+3];
            cuts.cut(id,1);
            wood.fell({...q,z:h,height:size,radius:trunkRadius(size),batch:b,i});
          }
          gone.add(i);continue;
        }
        if(key>=0&&Math.hypot(x,y)<100){
          const size=roots[i+3],a={...q,z:h+field.delta(q),height:size,tree,
            radius:tree?trunkRadius(size):clamp(size*.29,.14,.65),id:b.ids[i/8],batch:b,i};
          a.angle=roots[i+4];
          a.reach=Math.max(a.radius,size*(tree?.88:1.15));
          const mark=edits.get(a.id);
          if(mark)restore(a,mark);
          if(!roots[i+6]){
            if(tree)a.canopy=b.canopy;
            if(roots[i+5]>=.902)a.flower=b.flower;
          }
          if(tree&&mark?.stump==null&&roots[i+6]<1.5)trunks.push(a);
          a.weaponOrder=plants.length;
          plants.push(a);
          // Weapons can intersect the full crown, not just the trunk.
          for(const key of region(a,a.reach*1.02)){
            if(!weaponBins.has(key))weaponBins.set(key,[]);
            weaponBins.get(key).push(a);
          }
          if(x*x+y*y<(60+a.reach)**2)for(const key of region(a,a.reach*1.02)){
            if(!leafBins.has(key))leafBins.set(key,[]);
            leafBins.get(key).push(a);
          }
          for(const key of region(a,a.radius*1.02)){
            if(!bins.has(key))bins.set(key,[]);
            bins.get(key).push(a);
          }
        }
      }
      if(!old||gone.size!==old.size||[...gone].some(i=>!old.has(i)))dirtyRoots=true;
      b.gone=gone;
    }
    for(const [id,e] of pieces)if(e.part.draw.modelMatrix!==current.frame)freePart(id);
    if(dirtyRoots)light.hide();
  }
  const distance=(a,b)=>111195*Math.hypot(wrap(a.lon-b.lon)*Math.cos(b.lat*rad),a.lat-b.lat);
  function height(x,y){
    pos.longitude=x*rad;pos.latitude=y*rad;
    return surfaceHeight(C,globe,pos,false);
  }
  function* populate(plan){
    const {lon,lat,groups,inverse,counts}=plan;
    if(plan.range<=2850)for(const tree of [false,true]){
      const radius=tree?(mobile?300:396):(mobile?86:112);
      if(!tree&&plan.range>190)continue;
      let index=0;
      for(const c of candidates(lon,lat,tree,radius,lookup,true)){
        if(!c){yield;continue}
        if(++index%16===0)yield;
        const {lng,phi,angle,env,id,condition,light}=c;
        const rootID=(tree?'T':'P')+lng.toFixed(7)+'/'+phi.toFixed(7);
        if(!cuts.remaining(rootID)||inLake(lng,phi))continue;
        const h=height(lng,phi);
        if(!Number.isFinite(h)){plan.missing=true;continue;}
        if(c.threshold>=density(env,tree,phi,h))continue;
        let size=c.size*clamp((radius-c.distance)/(tree?28:8),.01,1);
        let slope=0;
        if(tree){
          const reach=condition===2?size*.78:1.9;
          const end=height(lng+Math.cos(angle)*reach/(111195*Math.cos(phi*rad)),phi+Math.sin(angle)*reach/111195);
          if(Number.isFinite(end))slope=(end-h)/reach;
          if(Math.abs(slope)>(condition===2?.34:.94))continue;
          if(condition===2)counts.fallen++;
          if(condition===1)counts.bare++;
          counts.trees++;
        }else counts.understory++;
        // Stagger the switch by a stable trait, not a frame-wide threshold.
        const factor=.84+.32*angle/(2*Math.PI);
        const far=!edits.get(rootID)&&(plan.range>(tree?125:48)*factor||c.distance>(tree?(mobile?37:56):(mobile?12:19))*factor);
        if(!far)counts.detailed++;
        const variant=id+(far?10:0),key=env.biome*20+variant;
        if(!groups.has(key))groups.set(key,{variant,biome:env.biome,values:[]});
        C.Cartesian3.fromDegrees(lng,phi,h-.015,C.Ellipsoid.WGS84,point);
        C.Matrix4.multiplyByPoint(inverse,point,point);
        (groups.get(key).ids??=[]).push(rootID);
        groups.get(key).values.push(point.x,point.y,point.z,size,angle,light,condition,slope);
      }
    }
    if(Math.abs(lat)>81||!woods.available)return;
    let scanned=0;
    for(const {band,lng,phi,step,edge,i,j} of groveCells(lon,lat,plan.range/3,mobile?146:180,2.5)){
      if(++scanned%80===0)yield;
      if(!woods.sample(lng,phi)||inLake(lng,phi))continue;
      const env=lookup(lng,phi),h=height(lng,phi);
      if(!Number.isFinite(h)){plan.missing=true;continue;}
      if(!env.cover||env.cover>5||density(env,true,phi,h)<=seed(i,j,220)*.8)continue;
      const conifer=env.biome===5||env.biome===6;
      const key=-1-band-(conifer?6:0);
      if(!groups.has(key))groups.set(key,{band,conifer,values:[]});
      const radius=step*edge*(.85+seed(i,j,223)*.46);
      C.Cartesian3.fromDegrees(lng,phi,h,C.Ellipsoid.WGS84,point);
      C.Matrix4.multiplyByPoint(inverse,point,point);
      const tall=([1,4,5].includes(env.biome)?29:19)*(.72+.55*seed(i,j,222));
      groups.get(key).values.push(point.x,point.y,point.z,radius,seed(i,j,225)*6.28,
        .79+.39*seed(i,j,226),-1,tall*edge);
      counts.groves++;
    }
  }
  async function commit(plan){
    // Tiles temporarily without a mesh must not replace a populated patch.
    if(!plan.groups.size&&plan.missing&&current&&distance(plan,current)<85){
      pending=null;
      return;
    }
    if(plan!==pending||destroyed)return;
    // Prepare large meshes in slices, then swap all roots on the same frame.
    // The previous patch stays visible until the replacement is complete.
    const prepared=new Map();
    let until=performance.now()+.95;
    try{
      for(const [key,{variant,biome,values,band,conifer,ids}] of plan.groups){
        if(performance.now()>until){
          await new Promise(resolve=>requestAnimationFrame(resolve));
          if(plan!==pending||destroyed)return;
          until=performance.now()+.95;
        }
        const rec={ids,roots:new Float32Array(values),packed:new Float32Array(values.length)};
        if(!batches.has(key)||batches.get(key).instances.sizeInBytes<values.length*4){
          const vertices=key<0?groveMesh(band,conifer,mobile):foliage(null,biomes[biome].species[variant%10],biome*10+variant%10,variant>=10);
          rec.fresh=batch(vertices,values.length/8,key<0||variant%10<5);
        }
        prepared.set(key,rec);
      }
      for(const key of batches.keys())if(!prepared.has(key)||prepared.get(key).fresh)release(key);
      for(const [key,rec] of prepared){
        if(rec.fresh){batches.set(key,rec.fresh);rec.fresh=null}
        const b=batches.get(key);b.ids=rec.ids;
        b.detailed=key%20<10;
        b.overrides=undefined;b.gone=new Set();dirtyRoots=true;
        b.roots=rec.roots;b.packed=rec.packed;
        b.draw.modelMatrix=plan.frame;
        b.draw.boundingVolume=plan.bounds;
      }
    }finally{
      for(const rec of prepared.values())rec.fresh?.draw.vertexArray.destroy();
    }
    Object.assign(info,plan.counts);
    current=plan;pending=null;
  }
  // Reproject after new terrain tiles settle, even if the camera hasn't moved.
  const off=globe.tileLoadProgressEvent.addEventListener(()=>revision++);
  function tick(observer,floor,ms,beam,dt){
    const f=1-Math.exp(-dt*2.4);
    breeze.x+=(uniforms.airWind.x-breeze.x)*f;breeze.y+=(uniforms.airWind.y-breeze.y)*f;
    wood.tick(observer,dt,field.revision);
    ageStumps(dt);
    const {lon,lat,range}=observer;
    seconds=ms*.001;
    enabled=false;
    if(!lookup)return;
    woods.update(lon,lat);
    info.site=lookup(lon,lat);
    info.mapRevision=woods.revision;
    woods.window.w=woods.available&&!uniforms.airOverlay?1:0;
    if(range>72000||uniforms.airOverlay){
      light.hide();
      info.detailed=info.groves=info.trees=info.understory=info.fallen=info.bare=0;
      pending=current=null;
      for(const key of batches.keys())release(key);
      for(const id of pieces.keys())freePart(id);
      return;
    }
    visibility=clamp((72000-range)/21600,0,1);
    const slack=Math.max(110,range*.76);
    if(pending&&distance(pending,observer)>slack)pending=null;
    const tier=[98,110,122,138,165,216,238,260,284,304,315,480,950,1050,2400,2600,5700,6200,12500]
      .filter(r=>range>r*3).length;
    if(!pending&&(!current||distance(current,observer)>Math.max(10,range*.045)||tier!==current.tier||current.mask!==woods.revision||
       (ms-current.time>1050&&(revision!==current.revision||Math.abs(current.floor-floor)>3||
          (!current.counts.groves&&!current.counts.trees&&!current.counts.understory&&ms-current.time>2200))))){
      const center=C.Cartesian3.fromDegrees(lon,lat,floor);
      const frame=C.Transforms.eastNorthUpToFixedFrame(center);
      pending={mask:woods.revision,lon,lat,range,tier,floor,frame,time:ms,revision,groups:new Map(),
        inverse:C.Matrix4.inverseTransformation(frame,new C.Matrix4()),bounds:new C.BoundingSphere(center,3*(range>=18600?39000:range>=7800?19500:range>=3150?9800:range>=1440?5400:range>=495?3100:1600)),
        counts:{detailed:0,groves:0,trees:0,understory:0,fallen:0,bare:0}};
      pending.job=populate(pending);
    }
    if(pending?.job){
      const until=performance.now()+(mobile?.78:1.05);
      do{
        if(pending.job.next().done){
          pending.job=null;
          const job=pending;commit(job).catch(error=>{console.warn('Vegetación',error);if(pending===job)pending=null;});
          break;
        }
      }while(performance.now()<until);
    }
    if(!current||distance(current,observer)>slack*2||distance(current,observer)<1&&Math.abs(current.floor-floor)>4){light.hide();return;}
    info.floor=current.floor;
    enabled=true;
    refreshRoots();
    C.Cartesian3.fromDegrees(lon,lat,floor,C.Ellipsoid.WGS84,point);
    C.Matrix4.multiplyByPoint(current.inverse,point,focus);
    C.Matrix4.multiplyByPoint(current.inverse,scene.camera.positionWC,eye);
    if(range<345&&current.counts.trees+current.counts.understory){
      C.Cartesian3.clone(eye,light.uniforms.canopyEye);
      if(dirtyRoots)light.hide();
      light.project(current,beam,batches,seconds,observer.windAt,focus,breeze);
    }else light.hide();
  }
  scene.primitives.add({
    isDestroyed:()=>destroyed,
    update(state){
      if(!state.passes.render)return;
      if(pendingCuts.size)flushCuts();
      info.submitted=0;
      if(!enabled||scene.onLeviathan)return;
      // Wind is animated in the shader. Reuse uploaded roots for a stationary camera.
      wood.draw(state);
      for(const [id,e] of pieces){upload(e.part,id);state.commandList.push(e.part.draw)}
      const changed=view.update(current.frame,state.cullingVolume.planes);
      for(const b of batches.values()){
        if(changed||dirtyRoots)compact(b);
        upload(b);
        const {draw}=b;
        if(!draw.instanceCount)continue;
        state.commandList.push(draw);
        info.submitted+=draw.instanceCount;
      }
      dirtyRoots=false;
    },
    destroy(){destroyed=true;off();wood.destroy();for(const id of pieces.keys())freePart(id);light.destroy();woods.destroy();for(const key of batches.keys())release(key);shader.destroy();}
  });
  function react(paths,dt){
    bends=branches(enabled?paths:[],(q,r)=>nearbyPlants(q,r,leafBins),dt);
    info.bending=bends.size;
  }
  return {ready,tick,react,knockDown,pulverize,updateCover,info,suspendLighting:()=>light.hide(),trunks,logs:wood.logs,top:wood.top,blocked,strike,candidates:(q,r)=>(r>40?plants.slice():Array.from(nearbyPlants(q,r,weaponBins)).sort((a,b)=>a.weaponOrder-b.weaponOrder)).filter(a=>Math.abs(a.lat-q.lat)*111195<=a.reach+r&&distance(a,q)<=a.reach+r),lighting:light.uniforms,get lookup(){return lookup;}};
}
