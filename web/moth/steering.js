// CPU counterpart of the giant moth's vertex shader. Both the rider's
// contact points and Giyerno's feathers use the same span and phase delay.
export function wingPoint(x,y,z,s,rear,state,foldZ=z){
 const {sin,cos,abs,min,max}=Math;
 const t=state.clock,F=state.flight,r=(abs(x)-3)*69.5/69;
 const k=min(1,max(0,(-z-12)/23)),delay=rear*(1-F+F*k*k*(3-2*k));
 const fold=state.fold||0,sleep=state.sleep||0,perched=state.perched||0;
 const angle=((.11+.055*sin(1.8*t+delay))*(1-(state.openPose||0))+F*(.59*sin(t*4.4-.46*delay-r*.012)+.19))*(1-fold);
 const X=s*(2.5+cos(angle)*r-sin(angle)*y),Y=8.3+sin(angle)*r+cos(angle)*y;
 if(!fold&&!perched)return [X,Y,z];
 const d=foldZ-5,rise=.46*r+(.64-.19*rear)*d,o=.42+.045*sin(t*1.65-.28*rear)+rear*.17;
 const span=max(0,.34*r+.34*(z-5)+rear*2);
 const mix=(a,b,t)=>a+(b-a)*t;
 const lowX=s*(2.5+span*(1-.18*sleep));
 const lowY=mix(8.6+y-.47*span-.041*r,max(-6,8.6-.29*span-.104*r)+y,sleep);
 const lowZ=mix(6-.81*r+.58*(z-5),5-.77*r+.55*(z-5),sleep);
 return [mix(mix(X,lowX,fold),s*(3.35-y*cos(o)+rise*sin(o)),perched),
   mix(mix(Y,lowY,fold),7.2+y*sin(o)+rise*cos(o),perched),
   mix(mix(z,lowZ,fold),4-.81*r+.55*d,perched)];
}

// A finite-speed steering wave, expressed in the chest frame. Integrate
// each link along its own heading, retaining its rest length at any speed.
export class Steering{
 constructor(rate=12){
   this.rate=rate;this.yaws=new Float64Array(7);
   this.links=new Float32Array(21);this.rebuild();
 }
 step(dt,yaw){
   const a=this.yaws;
   const turn=yaw-a[1];
   a[0]=a[1]+Math.atan2(Math.sin(turn),Math.cos(turn));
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
     const p=(walking?1:F)*.78*tanh(pitchLag/.78)+F*(tail*(.42*sin(wave)+.08)+Math.min(0,u)*.15*sin(wave+1.1))
       +tail*(.042-.019*sleep)*cos(t*2.7-4*u)-.24*thrust*Math.exp(-i*.83)
       +(pilot?.curl||0)*u;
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
