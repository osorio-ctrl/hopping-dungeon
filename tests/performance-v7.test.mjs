import test from 'node:test';
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {once} from 'node:events';
import {createRequire} from 'node:module';
const C=createRequire(import.meta.url)('cesium');
import {qualityControl} from '../web/qualityControl.js';
import {rayBlocks} from '../web/rayBlocks.js';
import {chart} from '../web/ink/fluid.js';
import {migratingSpine} from '../web/leviatham/motion.js';
import {deckSPH} from '../web/leviatham/deckSPH.js';
import {snapshot,restore} from '../web/leviatham/waterThread.js';

test('adaptive quality ignores a single hitch and recovers conservatively',()=>{
 const step=qualityControl(2);
 let t=0,level;
 const run=(n,d)=>{while(n--)level=step(t+=d,d)};
 run(320,6);run(1,320);run(100,6);assert.equal(level,2);
 run(250,20);assert.ok(level>2&&level<=4);
 run(3000,6);assert.equal(level,2);
});

test('ray blocks match full Cesium picks on 256 rays including shared edges, polar latitudes and the equator',()=>{
 const earth=C.Ellipsoid.WGS84,pick=rayBlocks(C,earth);
 const v=new C.Cartesian3(),ray=new C.Ray();
 let hits=0;for(const [lon,lat] of [[0,0],[42,89],[-35,-46],[179,20]]){
   const vertices=[],indices=[];
   for(let j=0;j<=12;j++)for(let i=0;i<=12;i++){
     const k=j*13+i;
     vertices.push(C.Cartesian3.fromDegrees(lon+(i-6)*.01,lat+(j-6)*.01,60+Math.sin(k)*33));
     if(i&&j)indices.push(k-14,k-13,k,k-14,k,k-1);
   }
   const mesh={vertices,indices,encoding:{getExaggeratedPosition:(a,i,out)=>C.Cartesian3.clone(a[i],out)}};
   for(let i=0;i<64;i++){
     const p=C.Cartographic.fromDegrees(lon+(i%8-4)*.0107,lat+(Math.floor(i/8)-4)*.011);
     C.Cartesian3.fromRadians(p.longitude,p.latitude,0,earth,v);
     earth.geodeticSurfaceNormal(v,ray.direction);
     earth.getSurfaceNormalIntersectionWithZAxis(v,11500,ray.origin);
     let t=Infinity;
     for(let j=0;j<indices.length;j+=3){
       const h=C.IntersectionTests.rayTriangleParametric(ray,vertices[indices[j]],vertices[indices[j+1]],vertices[indices[j+2]],false);
       if(h>=0&&h<t)t=h;
     }
     if(!Number.isFinite(t)){assert.equal(pick(mesh,p),undefined);continue}hits++;
     assert.equal(pick(mesh,p),earth.cartesianToCartographic(C.Ray.getPoint(ray,t,v)).height);
   }
 }
 assert.ok(hits>225,String(hits));
});

test('worker transfers and recycles both SPH sets with identical physics',async()=>{
 const url=new URL('../web/leviatham/waterSolver.js',import.meta.url);
 const src=`import {parentPort} from 'node:worker_threads';
 globalThis.self={postMessage:(...a)=>parentPort.postMessage(...a)};
 await import('${url.href}');
 parentPort.on('message',data=>self.onmessage({data}));`;
 const worker=new Worker(new URL('data:text/javascript,'+encodeURIComponent(src)));
 try{
   const send=async(data,transfers=[])=>{
     const result=once(worker,'message');worker.postMessage(data,transfers);return (await result)[0];
   };
   const {floorY,wet,roof}=chart({landscape:[]});
   const init={floorY,wet,roof,seed:[7100,990,0,7100,990,25,7200,985,50],jets:[]};
   const local=deckSPH({landscape:[]},false,init),spine=migratingSpine();
   assert.ok((await send({init})).ready);
   let pool;
   for(let i=0;i<6;i++){
     const dt=1/60,bones=spine(i*.02,.01),pose={z:6000,pitch:.01,heading:0},wind=[1,2],take=+(i===3);
     if(take)local.drawParcels(take);
     local.update(dt,bones,pose,wind,()=>{});
     const {frame}=await send({dt,bones,pose,wind,take,pool},pool?[pool.buffer]:[]);
     if(pool)assert.equal(pool.byteLength,0);
     const reference=snapshot([local.water,local.free]);
     assert.deepEqual(frame.sizes,reference.sizes);
     const n=frame.sizes.flat().reduce((sum,x)=>sum+x,0)*8;
     assert.ok(n>0);
     assert.deepEqual(frame.data.subarray(0,n),reference.data.subarray(0,n));
     restore([local.water,local.free],frame);
     pool=frame.data;
   }
 }finally{await worker.terminate()}
});
