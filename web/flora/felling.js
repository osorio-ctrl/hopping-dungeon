import {plantLoot} from '../items/yields.js';
import {plantGeometry,plantSolids} from './particles.js';
import {plantContact,prune,carve,notch,section,splitWood} from '../combat/carve.js';
import {timber,crushLeaves,attachCanopy,advanceWood,nearestWood,kickWood,sampleWood,trunkFrame} from './timber.js';
import {point,offset} from '../magic/coordinates.js';
import {splinters} from '../combat/harvest.js';

export function felling(C,scene,mobile,batch,ground){
  const logs=[],limit=mobile?8:16;
  const remove=i=>logs.splice(i,1)[0].part.draw.vertexArray.destroy();
  function fell(a,velocity,remaining){
    const {batch:src,i}=a;
    const [angle,light,kind]=src.roots.subarray(i+4,i+7);
    const log=timber(a,angle,velocity,kind<1.5);
    // The first boxes are the taper of the trunk, before the roots and branches.
    log.boxes=remaining||plantSolids(src.vertices,true,kind!==0);
    log.plant=src.plant;log.source=a.id;
    log.height=a.height;log.light=light;log.kind=kind;
    log.length=a.height*Math.max(.01,...log.boxes.filter(b=>b[9]).map(b=>b[2]+b[5]/2));
    log.mass=Math.PI*log.r**2*log.length*510;
    const axis=kind<1.5?[0,0,1]:[Math.cos(angle),Math.sin(angle),0];
    log.b=axis.map((v,k)=>log.a[k]+v*log.length);
    log.part=batch(remaining?plantGeometry(remaining):src.vertices,1);
    log.part.instances.copyFromArrayView(new Float32Array([0,0,0,a.height,angle,light,kind===0?4:5,0]));
    const {draw}=log.part;
    draw.instanceCount=1;
    if(kind===0)attachCanopy(log,log.boxes,a.height);
    log.frame=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(a.lon,a.lat,0));
    draw.modelMatrix=trunkFrame(C,log,log.frame,new C.Matrix4());
    log.ground=sampleWood(log,ground);
    if(logs.length>=limit){
      const old=logs.findIndex(b=>b.still>.65);
      const index=old<0?0:old;
      splinters(scene,location(logs[index],.5),true,8);
      remove(index);
    }
    logs.push(log);
  }
  function location(b,f){
    const at=k=>b.a[k]+(b.b[k]-b.a[k])*f;
    return {...point(b,at(0),at(1)),z:at(2)};
  }
  function remesh(b){
    b.part=batch(plantGeometry(b.boxes),1);
    b.part.instances.copyFromArrayView(new Float32Array([0,0,0,b.height,b.angle,b.light,b.kind===0?4:5,0]));
    b.part.draw.instanceCount=1;
    if(!b.dirtyLeaves){
      delete b.crown;
      if(!b.kind)attachCanopy(b,b.boxes,b.height);
    }
    b.dirtyLeaves=false;
    b.part.draw.modelMatrix=trunkFrame(C,b,b.frame,new C.Matrix4());
  }
  function hit(q,r,damage,v){
    for(let i=logs.length-1;i>=0;i--){
      if(logs[i].decay)continue;
      const b=logs[i],p=nearestWood(b,q);
      if(p.d>b.height+r)continue;
      const inv=C.Matrix4.inverseTransformation(b.part.draw.modelMatrix,new C.Matrix4());
      const u=C.Matrix4.multiplyByPoint(inv,C.Cartesian3.fromDegrees(q.lon,q.lat,q.z),new C.Cartesian3());
      const c=Math.cos(b.angle),s=Math.sin(b.angle);
      const at=[c*u.x+s*u.y,c*u.y-s*u.x,u.z].map(x=>x/b.height);
      const h=plantContact(b.boxes,at,r/b.height);
      if(!h)continue;
      if(!damage)return b;
      plantLoot(q,b.plant,true,!!h.box[6],b.source||'log');
      if(h.box[6]){
        b.boxes=carve(b.boxes,prune(h.at,b.height,damage));
        b.dirtyLeaves=true;
        splinters(scene,q,false,2);
        if(!b.boxes.length)remove(i);
        return {leaf:true};
      }
      b.dirtyLeaves=false;
      kickWood(b,p.f,v||[1,0,1]);
      const cut=notch(h.at,b.height,damage,h.box[6]>0);
      b.boxes=carve(b.boxes,cut);
      splinters(scene,q,!h.box[6],5);
      const z=h.at[2],fraction=z*b.height/b.length;
      if(!b.boxes.length){remove(i);return b}
      b.part.draw.vertexArray.destroy();
      if(h.box[9]&&fraction>.07&&fraction<.93&&section(b.boxes,z)<.24*Math.PI*(b.r/b.height)**2){
        const {stump,trunk}=splitWood(b.boxes,z);
        if(stump.length&&trunk.length){
          const mid=b.a.map((x,k)=>x+(b.b[k]-x)*fraction);
          const speed=b.va.map((x,k)=>x+(b.vb[k]-x)*fraction);
          const second={...b,a:mid.slice(),va:speed.slice(),length:b.length*(1-fraction),mass:b.mass*(1-fraction),boxes:trunk};
          b.b=mid;b.vb=speed;b.length*=fraction;b.mass*=fraction;b.boxes=stump;
          remesh(second);logs.push(second);
        }
      }
      remesh(b);
      if(logs.length>limit)remove(0);
      return b;
    }
  }
  function top(lon,lat,floor){
    let height=floor;
    for(const b of logs){
      if(!b.grounded||b.decay>.5)continue;
      const [x,y]=offset(b,{lon,lat}),u=b.b[0]-b.a[0],v=b.b[1]-b.a[1];
      const f=Math.max(0,Math.min(1,((x-b.a[0])*u+(y-b.a[1])*v)/Math.max(.0001,u*u+v*v)));
      const d2=(x-b.a[0]-f*u)**2+(y-b.a[1]-f*v)**2;
      if(d2>=b.r*b.r)continue;
      const z=b.a[2]+f*(b.b[2]-b.a[2]);
      if(z-b.r<floor+2.32)height=Math.max(height,z+Math.sqrt(b.r*b.r-d2));
    }
    return height;
  }
  function tick(observer,dt,revision){
    for(let i=logs.length-1;i>=0;i--){
      const b=logs[i],q=location(b,.5);
      if(Math.hypot(...offset(observer,q))>200){remove(i);continue;}
      b.elapsed=(b.elapsed||0)+dt;
      if((b.elapsed>=14&&b.grounded)||b.elapsed>28||b.decay){
        const progress=Math.min(1,(b.decay||0)+dt/4);
        if(Math.floor(progress*20)>Math.floor((b.decay||0)*20))
          splinters(scene,location(b,(Math.floor(progress*20)*.618)%1),true,2);
        if(progress>=1){remove(i);continue}
        b.decay=progress;
        (b.fade??=new Float32Array(1))[0]=progress;
        b.part.instances.copyFromArrayView(b.fade,28);
        continue;
      }
      if(b.revision!==revision){b.still=0;b.revision=revision;}
      if(observer.body?.speed>.1&&Number.isFinite(observer.walkZ)&&b.grounded){
        const p=nearestWood(b,{...observer,z:observer.walkZ+observer.body.lift+.42});
        if(p.d<b.r+.55)kickWood(b,p.f,[-p.dx*dt*15,-p.dy*dt*15,0]);
      }
      if(b.still>.65||!dt)continue;
      if(advanceWood(b,dt,b.ground)){
        const power=Math.min(1.5,(b.r+.26)*(.35+.1*(b.impactSpeed||0)));
        scene.foley?.('fallWood',power,0,location(b,.65));
      }
      trunkFrame(C,b,b.frame,b.part.draw.modelMatrix);
      if(b.crown&&(b.grounded||b.crown.compression>0||b.b[2]-b.a[2]<b.length*.56)&&
          (b.age>=(b.crushAt||0)||b.still>.65)){
        b.crushAt=b.age+(b.grounded?.12:.055);
        const removed=crushLeaves(b,b.ground,(x,y,z,block)=>{
          const [r,g,blue]=block[8];
          const color=((255*r&255)<<16)|((255*g&255)<<8)|(255*blue&255);
          scene.fragment?.({...point(b,x,y),z},.108,color,[x*.12,y*.12,1.8]);
        });
        if(removed)b.dirtyLeaves=true;
      }
    }
  }
  function draw(state){
    for(const b of logs){
      if(b.dirtyLeaves&&!b.decay){b.part.draw.vertexArray.destroy();remesh(b)}
      state.commandList.push(b.part.draw);
    }
  }
  function destroy(){while(logs.length)remove(logs.length-1);}
  return {logs,fell,hit,tick,draw,destroy,top};
}
