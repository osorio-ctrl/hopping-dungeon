import {vehicleMesh,fleet} from '../vehicles.js';
import {railCurve,square} from './rail.js';
const {hypot,abs,cos,sin,atan2,min,max}=Math;
// Keep the paint, silhouette, scale and wheel positions of the road fleet.
// Convert the exterior quads to the same merged runs used by the train.
export function coach(type,unit){
 const a=vehicleMesh(type).points,boxes=[];
 for(let i=0;i<a.length;i+=24*11){
   const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
   for(let j=i;j<i+264;j+=11)for(let k=0;k<3;k++){
     const n=a[j+[2,1,0][k]]/unit;
     low[k]=min(low[k],n);high[k]=max(high[k],n);
   }
   const rgb=[3,4,5].reduce((n,k)=>256*n+Math.round(a[i+k]*255),0);
   boxes.push(...low,...high.map((n,j)=>n-low[j]),rgb,0);
 }
 return boxes;
}
function stop(car,s){
 const {curve}=car,t=curve.at(s),a=curve.at(s-2),b=curve.at(s+2);
 car.x=t[0];car.y=t[1];car.z=t[2];car.s=s;car.angle=atan2(b[2]-a[2],b[0]-a[0]);
}
export function shuttle(type,path){
 const car={type,spec:fleet[type],curve:railCurve(path),forward:true,s:0,velocity:0};
 stop(car,0);return car;
}
export function marketCars(){
 // Clear of the lift entrance and stall footprints. Both sides connect
 // the south pavement to the station forecourt.
 return [-1,1].map((side,i)=>shuttle(i?1:0,[[14,39],[42.5,39],[42.5,7],[24,7]].map(([x,z])=>[square.x+side*x,square.y,square.z+z])));
}
export function stepCar(q,state,car,dt){
 const d=car.forward?car.curve.length-car.s:car.s;
 car.velocity=min(10,car.velocity+dt*4,Math.sqrt(8*d));
 const travel=min(d,dt*car.velocity);
 stop(car,d-travel<.001?(car.forward?car.curve.length:0):car.s+(car.forward?travel:-travel));
 Object.assign(q,{x:car.x,y:car.y,z:car.z,travel:car.angle+(car.forward?1:-1)*Math.PI/2});
 state.travel=state.steering=q.travel;
 if(d-travel<.001)return park(q,state,car);
}
export function park(q,state,car){
 car.velocity=0;
 if(car.s<.01)car.forward=true;
 else if(car.s>car.curve.length-.01)car.forward=false;
 delete q.vehicle;
 for(const side of [1,-1]){
   const d=side*(car.spec.w/2+1.8);
   const x=q.x-sin(car.angle)*d,z=q.z+cos(car.angle)*d;
   const g=q.v7.sample(x,z,q.y);
   if(Number.isFinite(g.height)&&abs(g.height-q.y)<1){
     Object.assign(q,{x,z,y:g.height});break;
   }
 }
 state.heading=q.travel;state.tilt=21;
}
export function nearCar(q){
 let found,range=6;
 for(const car of q.v7?.shuttles||[]){
   const d=hypot(car.x-q.x,car.y-q.y,car.z-q.z);
   if(d<range){range=d;found=car}
 }
 return found;
}
