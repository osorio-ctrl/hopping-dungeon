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
   if(!axis.live&&abs(cosine)>.91)points.splice(i,1);else i++;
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
   const bend=c?min(95,distance(a,b)*.45,distance(b,c)*.45):0;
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
 const need=abs(rise)/.125+(axis.live?126:66)-run.at(-1);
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
 const total=run.at(-1),flat=axis.live?35:min(15,total*.105),ramp=min(35,total*.14);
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
export const square={x:4600,y:-383.7,z:-744,station:42,lift:39};
export const atSquare=(x,y,z)=>abs(x-square.x)<85&&abs(z-square.z)<97&&abs(y-square.y)<7;
