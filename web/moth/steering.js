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

// A chain of right/up/forward/centre frames in thorax space. The inertial
// pitch and roll travel rearwards, including across a completed loop.
export class MothBack{
 constructor(){
   this.frames=new Float32Array(7*12);
   this.angles=new Float64Array(14);
   this.step(0,0);
 }
 step(dt,t,pilot,walking=false,sleep=0,thrust=0){
   const a=this.angles,b=this.frames,F=pilot?.air||0;
   const yaw=pilot?.spine.links,head=pilot?.pitch||0,bank=(pilot?.lean||0)+(pilot?.roll||0);
   const {sin,cos,hypot,atan2,tanh}=Math;
   const delta=x=>atan2(sin(x),cos(x));
   a[0]=head;a[1]=bank;
   for(let left=dt;left>0;){
     const h=Math.min(left,1/120),k=1-Math.exp(-9*h);left-=h;
     for(let j=13;j>=2;j--)a[j]+=delta(a[j-2]-a[j])*k;
   }
   for(let i=0;i<7;i++){
     const j=i*12,u=(i-2)/4,tail=Math.max(0,u),wave=4.4*t-3.95*tail;
     const gait=walking?.105:.037*(1-sleep*.88);
     const steer=(yaw?.[3*i+2]||0)*1.69;
     const y=.91*tanh(steer/.91)+tail*(gait*sin(3.9*t-4*u)+F*.14*sin(2.65*t-4*u));
     const pitchLag=delta(a[2*i]-a[4]),rollLag=delta(a[2*i+1]-a[5]);
     const p=F*(.78*tanh(pitchLag/.78)+tail*(.42*sin(wave)+.08)+Math.min(0,u)*.15*sin(wave+1.1))
       +tail*(.042-.019*sleep)*cos(t*2.7-4*u)-.24*thrust*Math.exp(-i*.83);
     const r=F*(.89*tanh(rollLag/.89)+.24*u*sin(wave-.72));
     const Y=sin(y),C=cos(y),P=sin(p),D=cos(p),R=sin(r),S=cos(r);
     b.set([C*S-Y*P*R,D*R,-Y*S-C*P*R,
            -C*R-Y*P*S,D*S,Y*R-C*P*S,Y*D,P,C*D],j);
   }
   // Keep the thorax fixed beneath the wing roots. Average tangents
   // before stepping so every link remains eight voxels long.
   for(const i of [1,0,3,4,5,6]){
     const j=i*12,k=j+(i<2?12:-12),d=i<2?8:-8;
     const x=b[j+6]+b[k+6],y=b[j+7]+b[k+7],z=b[j+8]+b[k+8];
     const h=d/hypot(x,y,z);
     b.set([b[k+9]+x*h,b[k+10]+y*h,b[k+11]+z*h],j+9);
   }
   return b;
 }
}

// Match the vertex shader. The face stays rigid, while neighboring body
// slices share boundary positions, even at maximum curvature.
export function bendMoth(p,frames,head=false,axis=false){
 const t=head?0:Math.min(6,Math.max(1,2-p[2]/8)),i=Math.floor(t);
 const at=(k,l)=>{
   const j=12*k+l;
   return p[0]*frames[j]+p[1]*frames[j+3]+(p[2]-(axis?0:8*(2-k)))*frames[j+6]+(axis?0:frames[j+9]);
 };
 return [0,1,2].map(l=>{
   const x=at(i,l);
   return i===6||i===t?x:x+(t-i)*(at(i+1,l)-x);
 });
}
