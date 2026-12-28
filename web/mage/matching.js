// Pose search in torso space. Coordinates are metres in the unscaled glTF.
// Keep the source frames, rather than only the descriptors, for resampling.
export const add=(a,b,t=1)=>a.map((v,i)=>v+b[i]*t);
export const sub=(a,b)=>add(a,b,-1);
export const size=a=>Math.hypot(...a);
export const unit=a=>a.map(x=>x/(size(a)||1));
export const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
export const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
export const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
export const pos=m=>[m[12],m[13],m[14]];
export const local=(m,v)=>[0,4,8].map(i=>m[i]*v[0]+m[i+1]*v[1]+m[i+2]*v[2]);
export const column=(m,i)=>[m[i],m[i+1],m[i+2]];
export function setAxes(m,x,y){
 const u=unit(x),w=unit(cross(u,y));
 if(size(w)<.99)return;
 m.set(u,0);m.set(cross(w,u),4);m.set(w,8);
}
// A shortest-arc quaternion interpolation avoids collapsing the staff on
// large rotations. Translation stays independent of angular inertia.
export function rotation(m){
 const tr=m[0]+m[5]+m[10],q=[];
 if(tr>0){
   const k=2*Math.sqrt(1+tr);
   return [(m[6]-m[9])/k,(m[8]-m[2])/k,(m[1]-m[4])/k,k*.25];
 }
 const i=m[0]>m[5]?(m[0]>m[10]?0:2):(m[5]>m[10]?1:2),j=(i+1)%3,k=(i+2)%3;
 const d=2*Math.sqrt(1+m[5*i]-m[5*j]-m[5*k]);
 q[i]=d*.25;q[j]=(m[i*4+j]+m[j*4+i])/d;q[k]=(m[i*4+k]+m[k*4+i])/d;
 q[3]=(m[j*4+k]-m[k*4+j])/d;
 return q;
}
export function blend(m,to,t){
 if(t<=0)return;
 if(t>=1){m.set(to);return}
 const a=rotation(m),b=rotation(to);
 const [x,y,z,w]=unit(mix(a,dot(a,b)<0?b.map(v=>-v):b,t));
 m.set([1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w)],0);
 m.set([2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w)],4);
 m.set([2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)],8);
 for(let j=12;j<15;j++)m[j]+=t*(to[j]-m[j]);
}
export const observed=[14,26,32,12,24,9,21];
export function describe(world){
 const torso=world(3),origin=pos(torso);
 return observed.flatMap(i=>local(torso,sub(pos(world(i)),origin)));
}
const rate=24,step=1/rate;
const sq=(a,b,start,end)=>{
 let d=0;
 for(let i=start;i<end;i++)d+=(a[i]-b[i])**2;
 return d;
};
export function indexClips(rig){
 const frames=[];
 for(const clip of ['Idle','Run','Attack','Spell','Charge','Shield','Jump']){
   const n=Math.round(rate*rig.clips[clip].duration);
   const take=[];
   for(let k=0;k<n;k++){
     rig.sample(clip,k/n);
     const f={clip,k,pose:describe(i=>rig.bones[i].global),
       local:rig.bones.slice(0,33).map(b=>b.local.slice())};
     frames.push(f);take.push(f);
   }
   for(const f of take){
     const at=d=>take[(f.k+d+n)%n].pose;
     f.velocity=sub(at(1),at(-1)).map(v=>v*rate*.5);
     f.future=[at(2),at(5)];f.take=take;
   }
 }
 return frames;
}
export function nearest(frames,now,velocity,goals,playing){
 let best,cost=Infinity;
 for(const f of frames){
   const p=f.pose;
   // Keep current hands, elbow plane and stance continuous. Score the
   // requested hand / tip trajectory at two different look-ahead times.
   let s=1.4*sq(now,p,0,6)+.42*sq(now,p,6,9)+.55*sq(now,p,9,15)+.62*sq(now,p,15,21)
     +.011*sq(velocity,f.velocity,0,6)+.004*sq(velocity,f.velocity,6,9)+.002*sq(velocity,f.velocity,9,21);
   for(let j=0;j<2;j++){
     const w=j?.65:1;
     s+=w*(1.45*sq(goals[j],f.future[j],0,6)+.78*sq(goals[j],f.future[j],6,9));
   }
   if(playing){
     const delta=Math.abs(playing.k-f.k);
     if(playing.clip!==f.clip)s+=.085;
     else if(Math.min(delta,f.take.length-delta)>3)s+=.04;
   }
   if(s<cost){best=f;cost=s}
 }
 return {best,cost};
}
const databases=new WeakMap();
export function matcher(rig){
 let frames,playing,cursor=0,previous,until=0,sequence,cost=0,searches=0;
 return {
   // Build lazily before the next call to rig.sample, which overwrites the scratch pose.
   prepare(){
     if(frames)return;
     frames=databases.get(rig);
     if(!frames){frames=indexClips(rig);databases.set(rig,frames)}
   },
   observe(actual){previous=actual},
   search(dt,now,goals,id){
     if(id!==sequence){sequence=id;until=0}
     if(until<=0){
       const v=previous?sub(now,previous).map(x=>Math.max(-5,Math.min(5,x/Math.max(dt,.008)))):now.map(()=>0);
       const hit=nearest(frames,now,v,goals,playing);
       playing=hit.best;cursor=playing.k;cost=hit.cost;searches++;until=.105;
     }
     const take=playing.take;
     const f=take[Math.floor(cursor)],g=take[(f.k+1)%take.length];
     playing=f;
     const alpha=cursor-f.k;
     cursor=(cursor+dt/step)%take.length;until-=dt;
     return {sample:mix(f.pose,g.pose,alpha),clip:f.clip,index:f.k,cost,searches,count:frames.length,at(i){
       const m=f.local[i].slice();blend(m,g.local[i],alpha);return m;
     }};
   }
 };
}
