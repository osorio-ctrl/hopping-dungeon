// A finite-speed steering wave, expressed in the chest frame. Integrate
// each link along its own heading, retaining its rest length at any speed.
export class Steering{
 constructor(rate=12){
   this.rate=rate;this.yaws=new Float64Array(7);
   this.links=new Float32Array(21);this.rebuild();
 }
 step(dt,yaw){
   const a=this.yaws;
   a[0]=yaw;
   for(let left=dt;left>0;){
     const h=Math.min(left,1/120),k=1-Math.exp(-this.rate*h);left-=h;
     for(let i=6;i>0;i--)a[i]+=(a[i-1]-a[i])*k;
   }
   this.rebuild();
 }
 rebuild(){
   const a=this.yaws,links=this.links;
   this.yaw=a[2];
   for(let i=0;i<7;i++)links[3*i+2]=a[i]-this.yaw;
   for(const i of [1,0,3,4,5,6]){
     const j=i<2?i+1:i-1,d=(j-i)*8;
     const r=(links[3*j+2]+links[3*i+2])*.5;
     links[3*i]=links[3*j]+d*Math.sin(r);
     links[3*i+1]=links[3*j+1]+d*Math.cos(r);
   }
 }
}
export function warp(p,links,i,axis=false){
 if(!links)return p;
 const a=links[3*i+2],c=Math.cos(a),s=Math.sin(a);
 const x=p[0],z=p[2]-(axis?0:(2-i)*8);
 return [x*c+z*s+(axis?0:links[3*i]),p[1],z*c-x*s+(axis?0:links[3*i+1])];
}
export function bendBoxes(data,begin,end,links,i){
 if(!links)return;
 for(let j=begin;j<end;j+=16){
   for(let k=0;k<=9;k+=3){
     const a=j+k;
     const p=warp([data[a],data[a+1],data[a+2]],links,i,k!==0);
     data[a]=p[0];data[a+2]=p[2];
   }
 }
}
