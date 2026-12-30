import {landscape} from './landscape.js';
import {whale,back} from './body.js';
import {london} from './london.js';
export const add=(a,b,k=1)=>a.map((x,i)=>x+b[i]*k);
export const sub=(a,b)=>add(a,b,-1);
export const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
export const mul=(a,k)=>a.map(x=>x*k);
export const unit=a=>mul(a,1/(Math.hypot(...a)||1));
export const cross=([x,y,z],[i,j,k])=>[y*k-z*j,z*i-x*k,x*j-y*i];
export function bodyOnly(){
 return build(g=>{back(g);return {island:false}});
}
export function build(populate=london){
 const groups=[],batches=new Map();
 let group,base=0,roof=0;
 const g={oriented:block,land:landscape(),layer:0,fin:0,pin:-1,lower:false,detail:0,
  group(name,x=-1){
   group={name,start:base,end:base};groups.push(group);g.pin=x;
  },
  box(x,y,z,w,h,d,c,e=0,yaw=0){
   const u=Math.cos(yaw),v=Math.sin(yaw);
   block([x,y,z],[w*u,0,-w*v],[0,h,0],[d*v,0,d*u],c,e);
  },
  beam(a,b,w,h,c,e=0){
   const v=sub(b,a),x=unit(v),z=unit(cross(x,Math.abs(x[1])>.96?[0,0,1]:[0,1,0]));
   block(mul(add(a,b),.5),add(v,x,.25*Math.min(w,h)),mul(cross(z,x),h),mul(z,w),c,e);
  }
 };
 function block(p,x,y,z,c,e){
   const slice=Math.floor(p[0]/520),key=g.layer*1000+g.detail*100+slice;
   if(!batches.has(key))batches.set(key,{layer:g.layer,slice,lod:g.detail,values:[],indices:[]});
   const b=batches.get(key);
   // Negative pins follow the spine per vertex. -2 additionally belongs
   // to the lower jaw. Keep the 18-float bestiary and globe layout.
   b.values.push(...p,...x,...y,...z,(c>>16)/255,((c>>8)&255)/255,(c&255)/255,e,g.lower?-2:g.pin,g.fin);
   b.indices.push(base++);group.end=base;
   if(p[1]>roof)roof=p[1];
 }
 whale(g);
 const city=populate(g);
 return {landscape:g.land.finish(),groups,batches:[...batches.values()].map(b=>({...b,values:new Float32Array(b.values)})),count:base,roof,...city};
}
