import {sprites} from './sprites.js';
import {offset,point} from './field.js';
import {clamp} from '../world.js';
const {sin,cos,PI}=Math,tau=2*PI;
const hash=i=>{const n=sin(i*7.329)*43758.55;return n-Math.floor(n)};
const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const gold=[1,.51,.084],white=[1,.94,.76],blue=[.19,.7,1];
export const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
// Emission-only pass. Convolve each luminous speck analytically with narrow
// and broad lobes. This keeps the bright core at pixel resolution without
// blurring the HUD or paying for a full screen pyramid on a phone.
function batch(C,scene){
 const capacity=5800,values=new Float32Array(capacity*8),context=scene.context;
 const buffer=C.Buffer.createVertexBuffer({context,sizeInBytes:values.byteLength,usage:C.BufferUsage.STREAM_DRAW});
 const va=new C.VertexArray({context,attributes:[0,1].map(index=>({index,vertexBuffer:buffer,
  componentsPerAttribute:4,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:32,offsetInBytes:index*16}))});
 const shader=C.ShaderProgram.fromCache({context,attributeLocations:{orb:0,radiance:1},vertexShaderSource:`
 in vec4 orb;
 in vec4 radiance;
 out vec4 glow;
 void main(){
  vec4 p=czm_modelView*vec4(orb.xyz,1.);
  gl_Position=czm_projection*p;
  gl_PointSize=clamp(abs(orb.w)*czm_projection[1][1]*czm_viewport.w/max(0.2,-p.z),1.5,220.);
  glow=radiance;
 }`,fragmentShaderSource:`
 in vec4 glow;
 void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float r=dot(p,p);
  if(r>1.)discard;
  float core=1.-smoothstep(.022,.062,r);
  vec3 bloom=glow.rgb*(.48*exp(-13.*r)+.14*exp(-4.6*r));
  vec3 energy=(bloom+core*(glow.rgb+.22))*glow.w;
  out_FragColor=vec4(energy,clamp(max(energy.r,max(energy.g,energy.b)),0.,1.));
 }`});
 const command=new C.DrawCommand({vertexArray:va,shaderProgram:shader,primitiveType:C.PrimitiveType.POINTS,
  pass:C.Pass.OPAQUE,cull:false,modelMatrix:new C.Matrix4(),renderState:C.RenderState.fromCache({
   depthTest:{enabled:true},depthMask:false,blending:{...C.BlendingState.ADDITIVE_BLEND,
     functionSourceRgb:C.BlendFunction.ONE,functionSourceAlpha:C.BlendFunction.ZERO,
     functionDestinationAlpha:C.BlendFunction.ONE_MINUS_SOURCE_ALPHA}})});
 let count=0;
 scene.primitives.add({isDestroyed(){return va.isDestroyed()},update(frame){
   if(!count||!frame.passes.render)return;
   command.count=count;
   buffer.copyFromArrayView(values.subarray(0,count*8));
   frame.commandList.push(command);
 },destroy(){va.destroy();shader.destroy()}});
 function dot(x,y,z,r,col,power=1){
   if(count>=capacity||power<.004||r<=0||!Number.isFinite(x+y+z+r))return;
   let i=count++*8;
   values[i++]=x;values[i++]=y;values[i++]=z;values[i++]=r;
   values[i++]=col[0];values[i++]=col[1];values[i++]=col[2];values[i]=power;
 }
 return {dot,begin(q,h){count=0;C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(q.lon,q.lat,h),C.Ellipsoid.WGS84,command.modelMatrix)}};
}
export function effects(C,scene,field,height,simulation){
 const materials=sprites(C,scene,simulation);
 const {dot,begin}=batch(C,scene);
 let lamp;
 function ring([x,y,z],r,col,gain,t,n=72,tilt=0,runic=false){
   for(let i=0;i<n;i++){
     const a=t+i*tau/n,s=sin(a)*r,c=cos(a)*r;
     dot(x+c,y+s*cos(tilt),z+s*sin(tilt),.23+r*.035,col,gain);
     if(runic&&i%6===0)for(let j=0;j<5;j++){
       const k=1.08+j*.047;
       dot(x+c*k,y+s*k*cos(tilt),z+s*k*sin(tilt),.2,col,gain);
     }
   }
 }
 function line(a,b,col,gain,t,arc=0,lightning=false){
   const n=lightning?108:78;
   for(let i=0;i<=n;i++){
     const u=i/n,[x,y,z]=lerp(a,b,u),k=sin(PI*u),j=lightning?.34*k:0;
     dot(x+j*sin(u*63+t*25),y+j*sin(u*98+t*11),z+k*arc+j*cos(i*1.7),lightning?.37:.52,col,gain);
   }
 }
 function draw(focus,h,time,ruby,casts,shield,orbit){
   begin(focus,h);lamp=materials(focus,h,casts,dot);
   if(focus.range>650||!Number.isFinite(h))return;
   const xyz=q=>[...offset(focus,q),(q.h??height(q.lon,q.lat)??h)-h];
   const light=([x,y,z],r,col,power)=>scene.localLights.emit(point(focus,x,y),h+z,r,col,power);
   const flow=focus.air||{u:0,v:0};
   for(const e of field.sources){
     if(e.trail)continue;
     const [x,y,z]=xyz(e),t=e.age,k=1-t/e.duration;
     if(Math.hypot(x,y)>100)continue;
     if(e.rain)for(let i=0;i<185;i++){
       const v=(hash(i)+time*1.55)%1;
       dot(x+(hash(i+521)*25-12)*e.area+v*flow.u*.25,y+(hash(i+992)*25-12)*e.area+v*flow.v*.25,z+v*11,.16,blue,k);
     }
     if(t<4&&(e.steam||['fog','steam','boil','geyser','spring'].includes(e.op)))for(let i=0;i<105;i++){
       const p=(hash(i)+time*.51)%1;
       dot(x+sin(i*92)*(p*2+1),y+cos(i*92)*(p*2+1),z+p*(e.op==='geyser'?9:4),p*2+.4,blue,(1-p)*.42);
     }
   }
   if(orbit?.q){
     const {q,angle,spell,age,aim}=orbit;
     const center=xyz(q),col=rgb(spell.color),k=Math.min(1,age*3.2);
     const [x,y,z]=center;
     light(center,9+orbit.level,col,k*2.8);
     const r=(.31+.07*orbit.level)*k;
     dot(x,y,z,2.4*r,col,.76);
     for(let j=0;j<3;j++)ring(center,r*(.84+.12*j),col,.25,time*(j+2),34,time*1.65+j*1.1);
     for(let i=1;!aim&&i<=34;i++){
       const u=i/34,a=angle-u*.95,alt=.37*(sin(a*2)-sin(angle*2));
       dot(x+2.12*k*(sin(a)-sin(angle)),y+2.12*k*(cos(a)-cos(angle)),z+alt,
         .37*(1-u),i%4?col:white,k*(1-u)*.65);
     }
     if(spell.a%4===0||spell.b%4===0)lamp={q,rgb:col,strength:.32*k,size:7};
     if(aim){
       const end=xyz(aim.target);end[2]+=.28;
       ring(end,.48,white,.96,time,36,0,true);
       // Sample the perimeter on the terrain, including hills and craters.
       const n=Math.min(128,Math.ceil(40+aim.radius*3));
       for(let i=0;i<n;i++){
         const a=tau*i/n;
         if(aim.target.wall){
           const dx=end[0],dy=end[1],side=aim.radius*sin(a)/Math.max(.001,Math.hypot(dx,dy));
           dot(dx+dy*side,dy-dx*side,end[2]+aim.radius*cos(a),.4,i%4?col:white,.97);
           continue;
         }
         const q=point(aim.target,aim.radius*sin(a),aim.radius*cos(a));
         const [x,y,z]=xyz(q);
         dot(x,y,Number.isFinite(z)?z+.22:end[2],.36+aim.radius*.033,i%4?col:white,.97);
       }
       for(let i=0;i<=24;i++){
         const u=i/24,p=lerp(center,end,u);
         dot(p[0],p[1],p[2]+1.3*sin(PI*u),.34,i%3?col:white,.95);
       }
     }
   }
   if(shield){
     const {level,op,color,spell,area}=shield;
     light([0,0,1.8],9*area,color,1.8);
     for(let i=0;i<=level;i++)ring([0,0,1.8],2.3*area,color,.54,time+i*.22,84,i*.88);
     for(let i=0;i<level*3;i++){
       const a=time*(1.7+spell.a*.067)+i*tau/(level*3);
       const x=2.23*area*sin(a),y=2.23*area*cos(a),z=1.8+sin(a*3)*.64;
       dot(x,y,z,.91,color,.92);
       if(['blades','veil','glide','aurora'].includes(op))line([x,y,z],[x+.6*cos(a),y-.6*sin(a),z+.43],color,.055,time);
     }
   }
   for(const e of casts){
     if(e.ball||e.jet){
       const p=e.ball||e.lastPoint,anchor=simulation.anchor;
       if(p&&anchor){
         const color=p.op==='fire'?[1,.32,.055]:rgb(e.spell.color);
         const power=e.struck?Math.max(0,1-(e.age-e.hit)*1.9)*5:2.8;
         scene.localLights.emit(point(anchor,p.x,p.y),p.z,10+e.level,color,power);
       }
       if(e.ball||e.age>=e.release)continue;
     }
     const {spell,level,age,release,hit,target,dir}=e,op=spell.op,f=spell.family,col=level===3&&['inferno','phoenix','sun','flame'].includes(op)?blue:op==='solar'&&level<3?gold:rgb(spell.color);
     const to=xyz(target),from=xyz(e.origin||e.orb||ruby||{...focus,h:h+2.5});
     const heavy=['void','lava','stone'].includes(f);
     const thunder=f==='storm'||['current','storm'].includes(op);
     const delay=age-hit,charge=clamp(age/release,0,1);
     to[2]+=.36;
     if(age<release){
       light(from,8,col,2*charge);
       light([0,0,.65],6,col,1.4*charge);
       ring(from,.22+charge*.92,col,.56,time*3,52,.6);
       ring([0,0,.45],1+1.1*charge,col,.53,-time*1.6,84,0,true);
       dot(...from,1.2+charge*2.1,col,1.14);
       for(let i=0;i<40;i++){
         const a=i*14+time*5,k=(hash(i)+1-charge)%1;
         dot(from[0]+cos(a)*k*2,from[1]+sin(a)*k*2,from[2]+sin(i)*k*2,.24,col,1-k);
       }
       if(heavy)ring([to[0],to[1],to[2]+4+charge],3.1*charge,col,.76,time,96,0,true);
       lamp={q:focus,rgb:col,strength:.38*charge,size:6};
       continue;
     }

     const u=clamp((age-release)/(hit-release),0,1);
     const meteor=['meteor','star','asteroid','doom','comet','shower','thunder'].includes(op);
     const start=meteor?[to[0]-sin(dir)*3,to[1]-cos(dir)*3,to[2]+13]:from;
     if(delay<.23&&(thunder||f==='light'||op==='healray')){
       light(lerp(start,to,.5),14,col,3.2);
       const beams=op==='solar'&&level>1?3:1;
       for(let b=0;b<beams;b++){
         const end=to.slice(),spread=(b-(beams-1)/2)*3.7;
         end[0]+=cos(dir)*spread;end[1]-=sin(dir)*spread;
         line(start,end,col,.86,time,0,thunder);
       }
       if(thunder)line([to[0],to[1],to[2]+15],to,col,1.2,time,0,true);
     }else if(delay<0){
       for(let j=0;j<34;j++){
         const k=Math.max(0,u-j*.009),p=lerp(start,to,k);
         p[2]+=sin(PI*k)*(meteor?0:heavy?3.2:1.3);
         if(!j)light(p,11,col,2.9);
         dot(...p,(1-j/36)*(meteor?2.2:.98),j%3?col:white,(1-j/35)*.54);
         const a=j*2+time*19;
         dot(p[0]+.39*sin(a),p[1]+.39*cos(a),p[2]+.38*cos(a*2),.22,col,.8);
       }
     }
     if(delay<0)continue;
     const [x,y,z]=to,k=clamp(1-delay/1.32,0,1);
     if(k>0){
       light([x,y,z+.48],10+level*2,col,5*k*k);
       if(!target.wall)lamp={q:target,rgb:col,strength:1.58*k*k,size:12+level*10};
       dot(x,y,z,5.4*k,col,k*.91);
       ring(to,(1-k*k)*(3+level*2)*e.area,col,k,time,114,0,true);
       for(let i=0;i<138;i++){
         const a=i*2.4,r=(.5+hash(i)*7)*(1-k*k)*e.area,v=hash(i+127)*(heavy?15:9);
         const dz=delay*(v-9.81*delay);
         if(dz>0)dot(x+r*sin(a),y+r*cos(a),z+dz,.16+hash(i+93)*.68,i%4?col:white,k);
       }
     }
     if(['phoenix','embers','forge','shower','flurry','sun'].includes(op)&&delay<2.6){
       for(let i=0;i<level*3;i++)for(let j=0;j<16;j++){
         const a=tau*i/(level*3)+delay*4-j*.035;
         const r=op==='sun'?2:5;
         dot(x+r*cos(a),y+r*sin(a),z+2+sin(a*2),1.05-j*.055,col,.82-j*.04);
       }
     }
     if(e.shots?.length>1&&delay<1.6){
       const wave=clamp(delay*1.2,0,1);
       for(const shot of e.shots){
         const end=xyz(shot.q);end[2]+=.42;
         const hue=rgb(shot.spell.color);
         if(thunder||op==='rod'||op==='fence')line(to,end,col,.45*k,time,1,true);
         else if(!['ash','inferno'].includes(op)){
           const p=lerp(to,end,wave);
           p[2]+=Math.sin(wave*PI)*2;
           ring(p,.3+wave*1.7,hue,.68*k,-time*4,36);
           dot(...p,1.8,hue,k);
         }
       }
     }
     if(f==='ice'||f==='life'||op==='roots'){
       for(let i=0;i<27;i++)for(let j=0;j<13;j++){
         const a=i*2.4,r=hash(i)*5+j*.044+(level===3&&f==='ice'?delay*4:0);
         dot(x+r*sin(a),y+r*cos(a),z+j*(.08+hash(i+21)*.24)*Math.min(1,delay*4),.59-j*.033,col,.54*Math.max(0,1-delay/2.7));
       }
     }
   }
   return lamp;
 }
 return draw;
}
