import {timber,advanceWood,nearestWood,kickWood,sampleWood,trunkFrame} from './timber.js';
import {point,offset} from '../magic/coordinates.js';
import {splinters} from '../combat/harvest.js';

export function felling(C,scene,mobile,batch,ground){
  const logs=[],limit=mobile?8:16;
  const remove=i=>logs.splice(i,1)[0].part.draw.vertexArray.destroy();
  function fell(a,velocity){
    const {batch:src,i}=a;
    const [angle,light,kind]=src.roots.subarray(i+4,i+7);
    const log=timber(a,angle,velocity,kind<1.5);
    // The first boxes are the taper of the trunk, before the roots and branches.
    const boxes=src.blocks.slice(0,src.detailed?7:1);
    const end=boxes.at(-1);
    log.length=a.height*(end[2]+end[5]*.5);
    const axis=kind<1.5?[0,0,1]:[Math.cos(angle),Math.sin(angle),0];
    log.b=axis.map((v,k)=>log.a[k]+v*log.length);
    log.part=batch(src.vertices,1);
    log.part.instances.copyFromArrayView(new Float32Array([0,0,0,a.height,angle,light,kind===0?4:5,0]));
    const {draw}=log.part;
    draw.instanceCount=1;
    log.frame=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(a.lon,a.lat,0));
    draw.modelMatrix=trunkFrame(C,log,log.frame,new C.Matrix4());
    log.ground=sampleWood(log,ground);
    log.woodCount=boxes.length*36;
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
  function hit(q,r,damage,v){
    for(let i=logs.length-1;i>=0;i--){
      const b=logs[i],p=nearestWood(b,q);
      if(p.d>b.r+r)continue;
      if(damage){
        kickWood(b,p.f,v||[1,0,1]);
        splinters(scene,q,true,6);
        if(--b.hp<=0){
          for(let j=0;j<6;j++)splinters(scene,location(b,j/5),true,5);
          remove(i);
        }
      }
      return b;
    }
  }
  function top(lon,lat,floor){
    let height=floor;
    for(const b of logs){
      if(!b.grounded)continue;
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
      if(b.revision!==revision){b.still=0;b.revision=revision;}
      if(observer.body?.speed>.1&&Number.isFinite(observer.walkZ)&&b.grounded){
        const p=nearestWood(b,{...observer,z:observer.walkZ+observer.body.lift+.42});
        if(p.d<b.r+.55)kickWood(b,p.f,[-p.dx*dt*15,-p.dy*dt*15,0]);
      }
      if(b.still>.65||!dt)continue;
      if(advanceWood(b,dt,b.ground)){
        scene.foley?.('fallWood',Math.min(1,b.r+.35));
        // Break the crown at contact. Retain the original trunk vertices,
        // including their bark and taper, for every subsequent rotation.
        b.part.draw.count=b.woodCount;
        for(let j=0;j<18;j++){
          const p=location(b,.57+.43*Math.random());
          scene.fragment?.(p,.09+Math.random()*.14,j%3?0x568739:0x845434,
            [Math.random()*6-3,Math.random()*6-3,1+Math.random()*5]);
        }
      }
      trunkFrame(C,b,b.frame,b.part.draw.modelMatrix);
    }
  }
  function draw(state){
    for(const b of logs)state.commandList.push(b.part.draw);
  }
  function destroy(){while(logs.length)remove(logs.length-1);}
  return {logs,fell,hit,tick,draw,destroy,top};
}
