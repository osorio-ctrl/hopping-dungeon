import {errantGlb} from '../mage/errant.js';
import {plus,minus,times,normal,norm,dot,cross} from './steps.js';
import {limit,unit,mix,smooth} from './pilot.js';
import {sample,support} from './grip.js';
import {joint} from './paws.js';
const {sin,cos,sqrt,exp}=Math;
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const transform=(B,v)=>plus(plus(times(B[0],v[0]),B[1],v[1]),B[2],v[2]);
function swing(B,from,to){
 const a=unit(transform(B,from)),b=unit(to),v=cross(a,b),d=1+dot(a,b);
 if(d<.00001)return swing(swing(B,from,Math.abs(a[0])<.9?X:Y),from,b);
 return B.map(r=>{const q=cross(v,r);return plus(plus(r,q),cross(v,q),1/d)});
}
function tangent(v,n){return plus(v,n,-dot(n,v))}
function outside(v,n,k){
 if(dot(v,n)>=k)return v;
 return plus(times(unit(tangent(v,n),normal(cross(n,Math.abs(n[0])>.85?Y:X))),sqrt(1-k*k)),n,k);
}

// A damped suspended body in inertial axes. At the hand we include the
// velocity of the actual moving voxel, including wing beats and angular motion.
export class Suspension{
 reset(){this.prev=null;this.down=null;this.rate=[0,0,0];this.wind=[0,0,0];this.handV=[0,0,0]}
 constructor(){this.reset()}
 step(dt,anchor,n,pilot,t){
   const B=pilot.basis,p=B.world(anchor),out=B.world(n);
   const relative=this.prev&&dt?times(minus(p,this.prev),1/dt):this.handV;
   const target=mix(this.handV,relative,1-exp(-11*dt));
   const acceleration=dt?times(minus(target,this.handV),1/dt):[0,0,0];
   this.handV=target;this.prev=p;
   const gust=[6*sin(t*1.74+p[1]*.22),3*cos(t*2.2+p[0]*.1),4*sin(t*.83+p[2]*.15)];
   const flow=minus(times(gust,.18+.82*pilot.air),plus(pilot.windVelocity||pilot.velocity,target));
   this.wind=mix(this.wind,flow,1-exp(-7*dt));
   const force=plus(plus([0,-22,0],this.wind,.52),acceleration,-.1);
   if(!this.down)this.down=outside(unit(force),out,.42);
   for(let left=dt;left>0;){
     const h=Math.min(left,1/100);left-=h;
     this.rate=times(plus(this.rate,tangent(force,this.down),h*.84),exp(-3.7*h));
     this.down=outside(unit(plus(this.down,this.rate,h)),out,.36);
     this.rate=tangent(this.rate,this.down);
   }
   return {down:B.local(this.down),flow:B.local(this.wind),rate:B.local(this.rate)};
 }
}

// The inspection scale keeps the original Ruby mesh readable on both giant animals.
export const scale=5.6;
export function skeleton(data){
 const ids=data.skins[0].joints.slice(0,31);
 const bones=ids.map(i=>data.nodes[i].translation.slice()),parent=[];
 ids.forEach((id,i)=>data.nodes[id].children?.forEach(k=>parent[ids.indexOf(k)]=i));
 const rest=[];
 bones.forEach((v,i)=>rest[i]=i?plus(rest[parent[i]],v):v);
 const matrices=new Float32Array(41*16),dynamics=new Suspension();
 const P=[],A=[],locks=[];
 let lastUp,front,effort,active,tilt,probe,delay;
 const pins=[];
 function reset(){dynamics.reset();locks.length=0;pins.length=0;front=null;lastUp=null;effort=null;active=null;probe=null;delay=tilt=0}
 reset();
 // Reuse the material point while it stays reachable. A new foothold
 // follows a lifted arc, leaving the opposite boot loaded until it lands.
 function brace(i,scene,dt,n,goal,root,reach,free,allow){
   if(!scene)return free;
   const pin=pins[i]??={retry:0};
   let target=pin.ref&&sample(pin.ref,scene).p;
   const lost=!target||norm(minus(target,root))>reach+.02;
   pin.retry-=dt;
   if(lost){pin.ref=null;target=null}
   if((lost||norm(minus(target,goal))>1.24)&&pin.retry<=0&&
      (active===null||active===i)&&(allow||!pin.last)){
     const ref=support(scene,goal,n,root,reach-.03);
     pin.retry=ref ? .16 : .1;
     if(ref){
       pin.ref=ref;target=sample(ref,scene).p;
       pin.from=pin.last||target;pin.phase=pin.last?0:1;
     }
   }
   if(!target){
     if(active===i)active=null;
     pin.last=pin.last?mix(pin.last,free,1-exp(-16*dt)):free;
     return pin.last;
   }
   pin.phase=Math.min(1,pin.phase+dt/(.11+.03*effort));
   if(pin.phase<1){
     active=i;
     pin.last=plus(mix(pin.from,target,smooth(pin.phase)),n,.29*sin(Math.PI*pin.phase));
   }else{
     if(active===i)active=null;
     pin.last=target;
   }
   return pin.last;
 }
 function pose(grip,sim,dt,t){
   const {n,p,other,side,k}=grip;
   const hand=other?mix(p,other,smooth((k-.3)/.4)):p;
   const {down,flow,rate}=dynamics.step(dt,hand,n,sim,t);
   // Chest and face point into the hold. Project head-up along the surface,
   // letting the lower body swing independently of the hands.
   const inward=times(n,-1);
   const vertical=sim.basis.local(Y);
   // Tangential drag resists the climb. Normal drag matters only if
   // it pulls the rider off the surface. Gravity loads an overhang most.
   const slope=dot(vertical,n),peel=Math.max(0,dot(flow,n));
   const drag=norm(tangent(flow,n));
   const load=limit(.09+.37*(1-slope)+.57*(drag/57)**2+.52*(peel/55)**2+.035*norm(rate),.08,1);
   effort=effort==null?load:effort+(load-effort)*(1-exp(-dt*9));
   let contacts=0;
   const guideUp=unit(tangent(vertical,n),unit(tangent(Math.abs(n[2])>.85?X:Z,n)));
   const desiredUp=unit(plus(tangent(times(down,-1),n),guideUp,.31),guideUp);
   const previous=lastUp&&unit(tangent(lastUp,n),desiredUp);
   const up=previous?unit(mix(previous,desiredUp,1-exp(-10*dt)),desiredUp):desiredUp;
   lastUp=up;
   // A single fur normal is often misleading at the brow. Probe below the
   // hand and tilt the pelvis toward the actual profile underneath the boots.
   if(grip.scene){
     const below=plus(hand,up,-4.4);
     delay-=dt;
     if(delay<=0){
       probe=support(grip.scene,below,n,hand,6);
       delay=.105;
     }
     const depth=probe?dot(minus(below,sample(probe,grip.scene).p),n):0;
     const target=limit(depth/4.4,-.24,.39);
     tilt=front?tilt+(target-tilt)*(1-exp(-12*dt)):target;
   }
   const y=unit(plus(up,n,tilt));
   const z0=unit(tangent(inward,y));
   const fallback=unit(tangent(Math.abs(y[2])>.85?X:Z,y));
   const desired=unit(z0,fallback);
   const z=front&&dot(front,desired)>.6?unit(tangent(mix(front,desired,1-exp(-14*dt)),y),desired):desired;
   const x=unit(cross(y,z)),B=[x,y,cross(x,y)];front=B[2];
   const speed=limit(norm(flow)/45,0,1.6);
   const stream=unit(flow,down);
   const limb=(origin,i)=>plus(origin,transform(B,bones[i]),scale);
   const offset=(a,b,c)=>transform(B,[scale*a,scale*b,scale*c]);
   const shoulder=(s,target)=>minus(target,offset((-.055+.016*effort)*s,.174,.277-.05*effort));
   let spine=minus(shoulder(side,p),offset(.148*side,.196,0));
   if(other){
     // Bring the torso within reach of both hands before releasing the old one.
     const end=minus(shoulder(-side,other),offset(-.148*side,.196,0));
     const a=minus(p,offset(.148*side,.196,0)),b=minus(other,offset(-.148*side,.196,0));
     const across=minus(a,b),axis=unit(across,x);
     const reach=scale*(norm(bones[12])+norm(bones[13])+norm(bones[14]));
     const slack=sqrt(Math.max(0,reach*reach-.25*dot(across,across)));
     const bridge=plus(mix(a,b,.5),unit(tangent(plus(down,z,-1.4),axis),n),Math.min(1.45,slack*.98));
     spine=k<.5?mix(spine,bridge,smooth((k-.08)/.38)):mix(bridge,end,smooth((k-.54)/.38));
   }
   P[3]=spine;P[1]=minus(spine,offset(0,.183,0));P[0]=minus(P[1],offset(0,.583,0));
   P[4]=limb(spine,4);P[2]=limb(P[1],2);
   A[0]=A[1]=A[3]=B;
   A[2]=swing(B,[0,-1,0],plus(down,stream,.35*speed));
   A[4]=swing(B,Z,plus(plus(z,y,.12),x,.14*side+.05*sin(2*t)));
   for(const i of [5,6]){A[i]=A[4];P[i]=plus(P[4],transform(A[4],bones[i]),scale)}
   for(const s of [-1,1]){
     const j=s<0?7:19,a=j+4;
     P[a]=limb(spine,a);
     const free=unit(plus(plus(plus(down,x,s*(.38+.12*sin(t*2))),stream,speed*.62),z,.22));
     const loose=plus(P[a],free,.353*scale);
     const arm=scale*(norm(bones[a+1])+norm(bones[a+2])+norm(bones[a+3]));
     const reserve=plus(plus(P[a],offset(s*(.068+.046*effort),.13,.25)),tangent(stream,n),-.36*effort);
     let goal;
     if(s===side){
       goal=p;
       pins[a]={ref:grip.anchor,last:p,phase:1,retry:0};
       if(other&&k>.54){
         const move=smooth((k-.54)/.46);
         goal=plus(mix(p,reserve,move),n,.32*sin(Math.PI*move));
         pins[a]={last:goal,retry:0};
       }
     }else if(other){
       const start=pins[a]?.ref?sample(pins[a].ref,grip.scene).p:pins[a]?.last||loose;
       const move=smooth(k/.46);
       goal=plus(mix(start,other,move),n,.39*sin(Math.PI*move));
     }else if(effort>.24||pins[a]?.ref){
       goal=brace(a,grip.scene,dt,n,reserve,P[a],arm,loose,true);
     }else goal=loose;
     if(other&&(active===a))active=null;
     // Two-link elbow with a short wrist extension, palm locked to the grip.
     const axis=unit(minus(goal,P[a])),l1=norm(bones[a+1])*scale;
     const l2=(norm(bones[a+2])+norm(bones[a+3]))*scale;
     const dist=limit(norm(minus(goal,P[a])),Math.abs(l1-l2)+.001,l1+l2-.0001);
     const reach=(dist*dist+l1*l1-l2*l2)/(2*dist);
     const guide=unit(tangent(plus(times(x,s),z,-.47),axis),z);
     P[a+1]=plus(plus(P[a],axis,reach),guide,sqrt(Math.max(0,l1*l1-reach*reach)));
     P[a+3]=plus(P[a],axis,dist);
     const ref=s===side?(!other||k<=.54)&&p:other?k>=.46&&other:
       pins[a]?.ref&&pins[a].phase===1&&goal;
     if(ref&&norm(minus(P[a+3],ref))<.003)contacts++;
     P[a+2]=mix(P[a+1],P[a+3],norm(bones[a+2])*scale/l2);
     for(let b=a;b<a+3;b++)A[b]=swing(B,bones[b+1],minus(P[b+1],P[b]));
     A[a+3]=A[a+2];
     P[j]=limb(P[1],j);
     const kick=.15*sin(t*3.7+1.4*s)+.17*dot(rate,z);
     const thigh=unit(plus(plus(plus(down,x,.19*s),z,.18+kick),stream,.28*speed));
     const calf=unit(plus(plus(plus(down,x,.09*s),z,-.23-.14*s*kick),stream,.62*speed));
     for(let b=j;b<=j+1;b++){
       const dir=b===j?thigh:calf;
       A[b]=swing(B,bones[b+1],dir);P[b+1]=plus(P[b],dir,scale*norm(bones[b+1]));
     }
     A[j+2]=A[j+3]=swing(B,[0,-1,0],calf);
     P[j+3]=plus(P[j+2],transform(A[j+2],bones[j+3]),scale);
     if(grip.scene){
       const toe=offset(...bones[j+3]),origin=plus(P[j],toe);
       const upwind=times(tangent(stream,n),-.44*effort);
       const stance=plus(plus(P[j],offset(s*(.086+.081*effort),-.388+.07*effort,.25)),upwind);
       const l1=scale*norm(bones[j+1]),l2=scale*norm(bones[j+2]);
       // During strong gusts move boots only around a double-hand transfer.
       const allow=!other||effort<.61||k>.42&&k<.62||k>.94;
       const tip=brace(j,grip.scene,dt,n,stance,origin,l1+l2,P[j+3],allow);
       if(pins[j].ref||norm(minus(tip,P[j+3]))>.1){
         const leg=joint(P[j],minus(tip,toe),plus(times(x,s),z,.42),l1,l2);
         P[j+1]=leg.mid;P[j+2]=leg.end;
         for(let b=j;b<=j+1;b++)A[b]=swing(B,bones[b+1],minus(P[b+1],P[b]));
         A[j+2]=A[j+3]=B;
         P[j+3]=plus(leg.end,toe);
         if(pins[j].ref&&pins[j].phase===1&&norm(minus(P[j+3],tip))<.003)contacts++;
       }
     }
     const h=j+8;
     P[h]=plus(P[4],transform(A[4],bones[h]),scale);
     for(let b=h;b<h+3;b++){
       const lag=b-h;
       const target=unit(plus(plus(plus(transform(B,unit(bones[b+1])),stream,speed*(.62+.24*lag)),x,s*.14+.07*sin(t*6-lag)),rate,-.18));
       const old=locks[b]?sim.basis.local(locks[b]):target;
       const trial=unit(mix(old,target,1-exp(-dt*(13-2*lag))),target);
       const clearance=dot(minus(P[b],hand),n);
       const d=outside(trial,n,limit((.5-clearance)/(norm(bones[b+1])*scale),-.95,.8));
       locks[b]=sim.basis.world(d);A[b]=swing(B,bones[b+1],d);
       P[b+1]=plus(P[b],d,norm(bones[b+1])*scale);
     }
     A[h+3]=A[h+2];
   }
   for(let i=0;i<31;i++){
     const o=16*i;
     A[i].forEach((axis,c)=>matrices.set(times(axis,scale),o+c*4));
     matrices.set(minus(P[i],times(transform(A[i],rest[i]),scale)),o+12);matrices[o+15]=1;
   }
   return {matrices,effort,contacts,feet:[P[10],P[22]],chest:B[2],gaze:A[4][2],center:P[3],palm:P[side<0?14:26],second:P[side<0?26:14],wind:norm(flow)};
 }
 return {pose,reset};
}


export function skinRenderer(gl,binary){
 binary=errantGlb(binary,true);
 const length=new DataView(binary.buffer,binary.byteOffset).getUint32(12,true),start=28+length;
 const data=JSON.parse(new TextDecoder().decode(binary.subarray(20,20+length)));
 const mesh=data.meshes.find(m=>m.name==='Errante').primitives[0];
 const program=gl.createProgram();
 const vert=`#version 300 es
 precision highp float;
 layout(location=0) in vec3 p;
 layout(location=1) in vec3 n;
 layout(location=2) in vec4 rgb;
 layout(location=3) in vec4 joint;
 layout(location=4) in vec4 weight;
 uniform mat4 skin[41];
 uniform vec3 focus,eye,right,up;
 uniform float radius,aspect;
 out vec3 color;
 void main(){
   mat4 m=skin[int(joint.x)]*weight.x+skin[int(joint.y)]*weight.y;
   vec3 v=(m*vec4(p,1.)).xyz-focus;
   float d=dot(v,eye)/(radius*3.);
   gl_Position=vec4(dot(v,right)/(radius*aspect),dot(v,up)/radius,-d,1.-d);
   vec3 N=normalize(mat3(m)*n);
   float key=max(0.,dot(N,normalize(up+.6*eye-.5*right)));
   color=pow(rgb.rgb,vec3(.4545))*(.74+.41*key)+.04*pow(1.-abs(dot(N,eye)),3.);
 }`;
 const frag=`#version 300 es
 precision highp float;
 in vec3 color;
 out vec4 rgba;
 void main(){rgba=vec4(color,1.);}`;
 for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
   const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
   gl.attachShader(program,s);
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);
 function buffer(id,target){
   const a=data.accessors[id],v=data.bufferViews[a.bufferView],b=gl.createBuffer();
   gl.bindBuffer(target,b);gl.bufferData(target,binary.subarray(start+v.byteOffset,start+v.byteOffset+v.byteLength),gl.STATIC_DRAW);
   return a;
 }
 ['POSITION','NORMAL','COLOR_0','JOINTS_0','WEIGHTS_0'].forEach((attr,i)=>{
   const a=buffer(mesh.attributes[attr],gl.ARRAY_BUFFER);gl.enableVertexAttribArray(i);
   gl.vertexAttribPointer(i,i<2?3:4,a.componentType,!!a.normalized,0,0);
 });
 const indices=buffer(mesh.indices,gl.ELEMENT_ARRAY_BUFFER);
 const loc=Object.fromEntries(['focus','eye','right','up','aspect','radius','skin[0]'].map(k=>[k,gl.getUniformLocation(program,k)]));
 return {...skeleton(data),draw(view,matrices){
   gl.useProgram(program);gl.bindVertexArray(vao);
   for(const k of ['focus','eye','right','up'])gl.uniform3fv(loc[k],view[k]);
   for(const k of ['aspect','radius'])gl.uniform1f(loc[k],view[k]);
   gl.uniformMatrix4fv(loc['skin[0]'],false,matrices);
   gl.drawElements(gl.TRIANGLES,indices.count,indices.componentType,0);
 }};
}
