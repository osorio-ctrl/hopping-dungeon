// Local model coordinates, one unit per wing pixel.
export const plus=(a,b,t=1)=>[a[0]+t*b[0],a[1]+t*b[1],a[2]+t*b[2]];
export const times=(a,t)=>[a[0]*t,a[1]*t,a[2]*t];
export const minus=(a,b)=>plus(a,b,-1);
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const norm=a=>Math.hypot(...a);
export const normal=a=>times(a,1/(norm(a)||1));
export const cross=([x,y,z],[i,j,k])=>[y*k-z*j,z*i-x*k,x*j-y*i];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>plus(a,minus(b,a),t);
export const rotate=([x,y,z],a)=>[x,y*Math.cos(a)+z*Math.sin(a),z*Math.cos(a)-y*Math.sin(a)];

// Intersect only exposed faces. The sample terrain is built from the same
// boxes as its draw calls. A host can instead supply a scene ray query.
export function castBoxes(boxes,o,v,limit){
 let best=null;
 for(const {p,size} of boxes){
   let enter=0,leave=limit,axis=-1;
   for(let i=0;i<3;i++){
     const m=p[i]-o[i],half=size[i]/2;
     if(Math.abs(v[i])<1e-7){if(Math.abs(m)>half){leave=-1;break}continue}
     const a=m/v[i],b=half/Math.abs(v[i]);
     if(a-b>enter){enter=a-b;axis=i}
     leave=Math.min(leave,a+b);
     if(leave<enter)break;
   }
   if(axis<0||enter>leave||enter>=limit)continue;
   const n=[0,0,0];n[axis]=-Math.sign(v[axis]);
   best={point:plus(o,v,enter),n};limit=enter;
 }
 return best;
}

export function foothold(hip,goal,up,forward,cast){
 // Cast around the toe rather than vertically from the hip, including
 // tangents on both sides of an inside corner. Retain the nearest valid hit.
 const side=cross(up,forward),o=plus(goal,up,8);
 let best=null,score=Infinity;
 for(const dir of [times(up,-1),forward,times(forward,-1),side,times(side,-1),
   minus(forward,up),times(plus(up,forward),-1),minus(side,up),times(plus(side,up),-1)]){
   const hit=cast(o,normal(dir),18);
   if(!hit)continue;
   const arm=minus(hit.point,hip),length=norm(arm),d=norm(minus(hit.point,goal));
   if(length>24.9||length<4||d>=score||dot(arm,hit.n)>0)continue;
   if(cast(hip,normal(arm),length-.02))continue;
   score=d;best=hit;
 }
 const direct=minus(goal,hip),hit=cast(hip,normal(direct),24.9);
 if(hit&&norm(minus(hit.point,goal))<score)best=hit;
 return best;
}

// Analytic two-link IK with the bend pole outside the body.
export function solve(a,target,pole,upper=11.5,lower=16.5){
 const eps=Math.min(.001,(upper+lower)*.00005);
 const axis=normal(minus(target,a)),d=clamp(norm(minus(target,a)),Math.abs(upper-lower)+eps,upper+lower-eps);
 const h=(upper*upper-lower*lower+d*d)/(2*d);
 const perpendicular=normal(plus(pole,axis,-dot(axis,pole)));
 return {knee:plus(plus(a,axis,h),perpendicular,Math.sqrt(Math.max(0,upper*upper-h*h))),
         foot:plus(a,axis,d)};
}
export function legs(){
 const feet=[];
 for(const s of [-1,1])for(let i=-1;i<=1;i++){
   feet.push({s,i,group:(i===0)^(s>0),hip:[4.4*s,-3,1+5*i],toe:[s*(i?15:19),-13,1+13*i]});
 }
 let turn=0;
 return (dt,body,angle,cast,time,sleep=0,rebase)=>{
   const local=v=>rotate(v,angle),up=local([0,1,0]),forward=local([0,0,1]);
   let moving=false;
   for(const f of feet){
     if(rebase&&f.p){
       f.p=rebase(f.p);
       if(f.n)f.n=rebase(f.n,true);
       if(f.step){
         for(const key of ['from','to','lift','n'])f.step[key]=rebase(f.step[key],key==='lift'||key==='n');
       }
     }
     f.a=plus(body,local(f.hip));
     const goal=plus(body,local(mix(f.toe,[f.s*11,-9,2+f.i*10],sleep)));
     f.hit=cast&&foothold(f.a,goal,up,forward,cast);
     if(!f.hit){
       f.step=null;f.planted=false;
       const tucked=plus(body,local([f.s*(9-f.i),-10+Math.sin(time*3+f.i),f.i*9-5]));
       f.p=f.p?mix(f.p,tucked,1-Math.exp(-10*dt)):tucked;
       continue;
     }
     if(sleep&&f.hit){f.step=null;f.planted=false}
     if(!f.planted){
       f.p=f.hit.point;f.n=f.hit.n;f.planted=true;
     }
     if(f.step){
       const b=f.step,t=Math.min(1,b.t+=dt/.23);
       f.p=plus(mix(b.from,b.to,t*t*(3-2*t)),b.lift,Math.sin(t*Math.PI)*2.9);
       if(t===1){f.step=null;f.n=b.n}else moving=true;
     }
     f.drift=norm(minus(f.hit.point,f.p));
   }
   if(!moving){
     for(const group of [turn,1-turn]){
       const tripod=feet.filter(f=>f.group===group&&f.hit);
       if(!tripod.some(f=>f.drift>4.4||norm(minus(f.a,f.p))>22.8))continue;
       for(const f of tripod)if(f.drift>.4){
         f.step={from:f.p,to:f.hit.point,n:f.hit.n,lift:normal(plus(f.n,f.hit.n)),t:0};
       }
       turn=1-group;break;
     }
   }
   return feet.map(f=>{
     const {knee,foot}=solve(f.a,f.p,local(mix([f.s,1,.7*f.i],[f.s,0,-1.18],sleep)));
     return {hip:f.a,knee,foot,n:f.n||up,contact:f.planted&&!f.step&&norm(minus(foot,f.p))<.00001};
   });
 };
}

// A straight walk and a continuous, reversible floor to cliff traverse.
// Both use the same contact solver and never move the rock under planted feet.
export function terrain(wall){
 const blocks=[];
 for(let i=-4;i<=4;i++)for(let j=-8;j<=8;j++){
   const k=Math.abs(i*23+j*13+i*j*7)%5;
   const depth=k*.48;
   blocks.push({p:[i*20,-5+depth/2,j*18],size:[20,10+depth,18],k});
   if(wall&&j>=-1)blocks.push({p:[i*20,j*18+9,98-depth/2],size:[20,18,12+depth],k});
 }
 return blocks;
}
export function traverse(t,wall){
 const bounce=.32*Math.sin(t*5.8);
 if(!wall)return {body:[0,13+bounce,83*Math.sin(t*.105)],angle:0};
 const r=22,l=r*Math.PI/2,path=l/2+71*Math.sin(.14*t-.63);
 const angle=clamp(path/r,0,Math.PI/2);
 const body=[0,35-(r-bounce)*Math.cos(angle)+Math.max(0,path-l),
              57+(r-bounce)*Math.sin(angle)+Math.min(0,path)];
 return {angle,body};
}

// Exact support of each oriented box in the thorax frame, including hair.
// The guard extends by more than one merged wing strip in each direction.
export function legBounds(data,pitch){
 const c=Math.cos(pitch),s=Math.sin(pitch);
 let x=0,y=-Infinity,z=0;
 for(let i=0;i<data.length;i+=16){
   if(data[i+15]!==8)continue;
   let X=Math.abs(data[i]),Y=c*data[i+1]-s*data[i+2],Z=Math.abs(s*data[i+1]+c*data[i+2]);
   for(let k=i+3;k<i+12;k+=3){
     X+=.5*Math.abs(data[k]);
     Y+=.5*Math.abs(c*data[k+1]-s*data[k+2]);
     Z+=.5*Math.abs(s*data[k+1]+c*data[k+2]);
   }
   x=Math.max(x,X);y=Math.max(y,Y);z=Math.max(z,Z);
 }
 return [x+7,y+.65,z+7];
}
