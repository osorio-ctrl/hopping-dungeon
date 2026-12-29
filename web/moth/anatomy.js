import {warp,bendMoth} from './steering.js';
import {pick,sample} from './grip.js';
import {plus,rotate,minus} from './steps.js';

export function wounds(){
 const wounds=[];
 let last,view;
 return {
   reset(){wounds.length=0},
   strike(x,y){
     if(!last)return false;
     const g=pick(last,view,x,y);
     if(!g)return false;
     const p=sample(g,last).p;
     if(!p.every(Number.isFinite))return false;
     wounds.push(g);if(wounds.length>8)wounds.shift();
     return true;
   },
   update(scene,camera,inside){
     last=scene;view=camera;
     const points=new Float32Array(24);
     let count=0;
     for(const g of wounds){
       const s=scene;
       if(g.j>=(g.leg?s.legs:s.model).length)continue;
       const hit=sample(g,s);
       if(hit.p.every(Number.isFinite))points.set(hit.p,3*count++);
     }
     return {holes:points,impacts:count,inside:+inside,cutRadius:scene.rabbit?11:8.9};
   },
   get count(){return wounds.length}
 };
}

export function organ(g,p,r,c,step=1){
 for(let y=-r[1]+step/2;y<r[1];y+=step)for(let z=-r[2]+step/2;z<r[2];z+=step){
   const q=1-(y/r[1])**2-(z/r[2])**2;
   if(q<=0)continue;
   g.box(plus(p,[0,y,z]),Math.max(step,Math.round(2*r[0]*Math.sqrt(q)/step)*step),step,step,c,11);
 }
}
export function mothOrgans(g,state){
 const {breath,pitch,clock:t,habit}=state;
 const point=p=>rotate(plus(state.frames?bendMoth(p,state.frames,p[2]>8):warp(p,state.spine,p[2]>8?0:Math.min(6,Math.max(2,Math.round(2-p[2]/8)))),[0,breath,0]),pitch);
 const head=p=>point(plus(rotate(minus(p,[0,2,7]),-.07+.046*Math.sin(1.75*t)-habit[0]),[0,2,7]));
 const tube=(a,b,r,c)=>g.beam(point(a),point(b),r,r,c,11);
 organ(g,head([0,4,13]),[4,2.7,3],0xffb783,.82);
 for(const s of [-1,1]){
   g.beam(head([0,3,13]),head([s*6,3.5,15]),1.6,1.6,0xf2e4ac,11);
   organ(g,head([s*6,3.5,15]),[1.8,2.4,2],0x6a5076);
   organ(g,point([s*3,1,1]),[3,4,6],0xb84e69);
   for(let i=0;i<3;i++){
     const z=i*4-4;
     tube([0,-3,z],[s*5,-3,z],1.1,0xffcf84);
     tube([s*5,-3,z],[s*5,3,z],.75,0xf9dcab);
   }
 }
 organ(g,point([0,0,-12]),[3.3,3.4,8],0xe8934d);
 tube([0,1,10],[0,0,-5],1.7,0xffcc7c);
 for(let i=0;i<11;i++){
   const z=7-2.95*i,u=Math.sin(t*3.6-i*.83);
   const height=z< -6?3.2:5.1;
   tube([0,height,z],[0,height,z-3],1.35+.23*u,0xe84364);
   tube([0,-3,z],[0,-3,z-3],.75,0xffda87);
   g.box(point([0,-3,z]),1.7,1.25,1.3,0xffe2a2,11);
   if(z< -6)for(const s of [-1,1])tube([0,3,z],[s*3.6,0,z],.52,0xf9deb5);
 }
}
