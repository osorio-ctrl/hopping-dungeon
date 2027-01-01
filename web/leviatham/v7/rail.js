// Survey coordinates are metres (east, elevation, south). Leave the V7
// graph immutable, including the access shafts used by the street lifts.
const {min,max,abs,ceil,hypot,PI,cos,sin}=Math;
const distance=(a,b)=>hypot(a[0]-b[0],a[2]-b[2]);
const mix=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u);
const curves=new WeakMap();
export const isRail=r=>r?.kind==='Metro'||r?.kind==='Estación';
export function railCurve(axis){
 if(curves.has(axis))return curves.get(axis);
 const first=axis[0],last=axis.at(-1);
 // Collapse zero-run shafts and the old six-metre elbow tessellation.
 const points=[first];
 for(const p of axis.slice(1,-1)){
   if(distance(p,points.at(-1))<14||distance(p,last)<18)continue;
   points.push(p);
 }
 points.push(last);
 for(let i=1;i<points.length-1;){
   const a=points[i-1],b=points[i],c=points[i+1];
   const cosine=((b[0]-a[0])*(c[0]-b[0])+(b[2]-a[2])*(c[2]-b[2]))/(distance(a,b)*distance(b,c));
   if(abs(cosine)>.91)points.splice(i,1);else i++;
 }
 let longest=0;
 for(let i=1;i<points.length;i++)if(distance(points[i-1],points[i])>distance(points[longest],points[longest+1]))longest=i-1;
 const rise=last[1]-first[1],path=[first],run=[0];
 function push(p){
   const d=distance(path.at(-1),p);if(d<1e-5)return;
   path.push(p);run.push(run.at(-1)+d);
 }
 const line=p=>{
   const a=path.at(-1),n=ceil(distance(a,p)/2);
   for(let j=1;j<=n;j++)push(mix(a,p,j/n));
 };
 let loop;
 for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],c=points[i+1];
   const bend=c?min(75,distance(a,b)*.42,distance(b,c)*.42):0;
   const end=c?mix(b,a,bend/distance(a,b)):b;
   if(i-1===longest){
     const start=path.at(-1),d=distance(start,end);
     line(mix(start,end,.5));loop={index:path.length-1,x:(end[0]-start[0])/d,z:(end[2]-start[2])/d};
   }
   line(end);
   if(c){
     const out=mix(b,c,bend/distance(b,c)),n=ceil(bend*1.6);
     for(let j=1;j<=n;j++){const t=j/n;push(mix(mix(end,b,t),mix(b,out,t),t))}
   }
 }
 // A short horizontal reach cannot absorb several hundred metres of
 // altitude. A tangent spiral adds running length beside the original axis.
 const need=abs(rise)/.125+54-run.at(-1);
 if(need>0&&rise&&loop){
   const {index:i,x,z}=loop,a=path[i],turns=ceil(need/(2*PI*82));
   const r=max(34,need/(turns*2*PI)),steps=ceil(PI*r),side=rise>0?1:-1;
   const tail=path.splice(i+1);run.length=i+1;
   for(let j=1;j<=steps*turns;j++){
     const t=2*PI*j/steps,u=r*sin(t),v=side*r*(1-cos(t));
     push([a[0]+x*u-z*v,0,a[2]+z*u+x*v]);
   }
   for(const p of tail)push(p);
 }
 const total=run.at(-1),flat=min(15,total*.105),ramp=min(35,total*.14);
 const climb=d=>d<=flat?0:d<flat+ramp?(d-flat)**2/(2*ramp):d-flat-ramp/2;
 const span=2*climb(total/2),arc=[0];
 const samples=path.map(([x,_,z],i)=>{
   const u=run[i],p=u<total/2?climb(u)/span:1-climb(total-u)/span;
   return [x,first[1]+rise*p,z];
 });
 samples[0]=first;samples[samples.length-1]=last;
 for(let j=1;j<samples.length;j++)arc.push(arc[j-1]+hypot(run[j]-run[j-1],samples[j][1]-samples[j-1][1]));
 const length=arc.at(-1);
 function at(s){
   let lo=0,hi=arc.length-1;
   while(hi-lo>1){const m=(lo+hi)>>1;if(arc[m]<s)lo=m;else hi=m}
   return mix(samples[lo],samples[hi],(s-arc[lo])/(arc[hi]-arc[lo]));
 }
 const result={length,samples,arc,at};curves.set(axis,result);return result;
}
export function vehicleRide(q,exit){
 const {edge,reverse,to}=exit,curve=railCurve(edge.path),{length}=curve;
 const sign=reverse?-1:1;
 // Limit lateral acceleration, then work backwards from each bend so
 // the consist starts braking before reaching it. Integrate a timetable
 // once, independent of the display's frame rate.
 const {arc,samples}=curve,n=arc.length,vel=new Float64Array(n),times=new Float64Array(n);
 const accel=4.5;
 for(let i=1;i<n-1;i++){
   const a=samples[i-1],b=samples[i],c=samples[i+1];
   const turn=abs((b[0]-a[0])*(c[2]-b[2])-(b[2]-a[2])*(c[0]-b[0]));
   const radius=distance(a,b)*distance(b,c)*distance(a,c)/(2*turn||1e-12);
   vel[i]=min(39,Math.sqrt(3.6*radius),Math.sqrt(vel[i-1]**2+2*accel*(arc[i]-arc[i-1])));
 }
 for(let i=n-2;i>0;i--)vel[i]=min(vel[i],Math.sqrt(vel[i+1]**2+2*accel*(arc[i+1]-arc[i])));
 for(let i=1;i<n;i++)times[i]=times[i-1]+2*(arc[i]-arc[i-1])/(vel[i]+vel[i-1]);
 const duration=times[n-1];
 function position(t){
   if(t<=0)return 0;if(t>=duration)return length;
   let i=0,j=n-1;
   while(j-i>1){const m=(i+j)>>1;if(times[m]<t)i=m;else j=m}
   const u=t-times[i];
   return arc[i]+u*(vel[i]+.5*(vel[j]-vel[i])*u/(times[j]-times[i]));
 }
 const ride={edge,to,reverse,curve,length,vehicle:true,s:0,speed:1,time:0,duration,
  step(dt){
   if(this.paused)return false;
   this.time=min(duration,this.time+dt*this.speed);
   const t=this.time,b=duration-t;
   const d=this.position=position(reverse?b:t);
   this.s=reverse?length-d:d;
   [q.x,q.y,q.z]=curve.at(d);
   const a=curve.at(d-sign*3),c=curve.at(d+sign*3);
   q.travel=Math.atan2(c[0]-a[0],a[2]-c[2]);
   return t>=duration;
  }};
 ride.step(0);return ride;
}
export const square={x:4600,y:-383.7,z:-744,station:42,lift:39};
export const atSquare=(x,y,z)=>abs(x-square.x)<85&&abs(z-square.z)<97&&abs(y-square.y)<7;
export function railExit(v,q,heading){
 const platform=v.route?.kind==='Estación'?v.atlas.transit.stops[Number(v.route.id.slice(4))-1].platform:
   !v.route&&atSquare(q.x,q.y,q.z)&&hypot(q.x-square.x,q.z-square.z)<19?v.atlas.transit.stops[square.station].platform:null;
 if(!platform)return;
 let best=-Infinity,result;
 for(const e of platform.exits){
   if(e.edge.type!=='Metro')continue;
   const curve=railCurve(e.edge.path),p=curve.at(e.reverse?curve.length-8:8),a=platform.p;
   const score=(p[0]-a[0])*sin(heading)-(p[2]-a[2])*cos(heading);
   if(score>best){result=e;best=score}
 }
 return result;
}
