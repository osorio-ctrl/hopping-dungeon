import {corners,faces} from '../../blocks.js';
const {floor,abs,min,max,hypot,round}=Math;
const key=(x,z)=>floor(x/16)*4096+floor(z/16);
const bucket=(x,z)=>floor(x/256)*4096+floor(z/256);

// Multiple islands, tunnels and seabed towns can share a column. Keep
// their vertical spans separate. The fine grid uses this same coast mask.
export function archipelago(caps,wet,skirts,roads,rail,extra,sea){
  const map=new Map(caps);
  function support(x,y,z){
    const id=key(x,z);
    let arr=map.get(id);
    if(!arr)map.set(id,arr=[]);
    if(!arr.some(t=>abs(t[2]-y)<=16))map.set(id,[...arr,[floor(x/16)*16+8,floor(z/16)*16+8,y,y-18]]);
  }
  function terrace(x,y,z,w,d){
    for(let i=floor((x-w)/16);i<=floor((x+w)/16);i++)
    for(let j=floor((z-d)/16);j<=floor((z+d)/16);j++)support(i*16+8,y,j*16+8);
  }
  // Only carry a foundation past the last cap where a surveyed lot,
  // station or street needs it. Never fill the gap below a bridge.
  for(const [id,lots] of skirts){
    const i=round(id/4096);
    for(const p of lots)support(i*16+8,p.floor,(id-i*4096)*16+8);
  }
  for(const {p:[x,y,z]} of rail.stops.values())terrace(x,y,z,24,24);
  terrace(4600,-383.7,-728,57,43);
  for(const {at:[x,y,z],R} of extra.towns)
    for(let i=-R;i<=R;i+=8)for(let j=-R;j<=R;j+=8)if(hypot(i,j)<=R)support(x+i,y,z+j);
  for(const t of roads)if(t.street&&!t.vertical&&!t.kind){
    const count=max(1,Math.ceil(t.len/7));
    for(let i=0;i<=count;i++)support(t.x+t.dx*i/count,t.y+t.dy*i/count,t.z+t.dz*i/count);
  }
  function has(x,z,y){
    const list=map.get(key(x,z));
    if(list)for(const t of list)if(abs(t[2]-y)<=24)return true;
    return false;
  }
  return {map,wet,sea,has};
}

// One solid batch for the islands and submerged skyline, one transparent
// batch for the V7 sea. Rebuild only after crossing a spatial bucket.
const vertex=`in vec3 corner;
in vec4 column;
in vec4 shape;
out vec3 local;
flat out vec2 type;
void main(){
  local=column.xyz+corner*shape.xyz;
  type=vec2(column.w,shape.w);
  gl_Position=czm_modelViewProjection*vec4(local.x,-local.z,local.y,1.);
}`;
const fragment=`in vec3 local;
flat in vec2 type;
uniform vec4 observer;
uniform vec4 windowLand;
uniform float seconds;
void main(){
  vec3 p=local;
  vec3 eye=czm_inverseModelView[3].xzy*vec3(1.,1.,-1.);
  float dist=distance(eye,p);
  vec3 n=normalize(cross(dFdx(p),dFdy(p)));
  vec3 deep=vec3(.028,.19,.26);
  float depth=clamp((observer.w-p.y)/150.,0.,1.);
  if(type.x>2.5){
    vec2 q=floor(p.xz*2.)*.5;
    float swell=sin(q.x*.47+q.y*.21+seconds*1.15)+sin(q.y*.62-seconds*.85)+sin((q.x-q.y)*.18+seconds*.42);
    float shine=smoothstep(2.1,2.8,swell);
    float rim=1.-abs(normalize(p-eye).y);
    vec3 water=mix(vec3(.024,.28,.38),vec3(.13,.61,.64),.36+.14*swell+rim*.22);
    out_FragColor=vec4(water+vec3(.34,.39,.38)*shine,.32+.26*rim+.21*shine);
    return;
  }
  // Keep the central precision mesh exposed even at the tallest step.
  if(type.x<.5&&windowLand.w>.5&&abs(type.y-windowLand.z)<=24.){
    vec2 d=abs(p.xz-windowLand.xy);
    if(max(d.x,d.y)<639.98&&(abs(n.y)>.95||p.y>windowLand.z-13.))discard;
  }
  vec3 delta=eye-observer.xyz;
  float along=clamp(dot(p-observer.xyz,delta)/max(.01,dot(delta,delta)),0.,1.);
  if(windowLand.w<-.5&&distance(p,observer.xyz+along*delta)<14.)discard;
  float grain=fract(sin(dot(floor(p*.75),vec3(.72,2.31,.35)))*613.);
  float band=fract(sin(floor(p.y*.38)+floor(p.x*.04)+floor(p.z*.04))*217.);
  vec3 stone=mix(vec3(.235,.205,.25),vec3(.49,.39,.32),.23+.39*band+.21*grain);
  vec3 cover=mix(vec3(.16,.34,.21),vec3(.38,.56,.27),grain);
  vec3 sand=mix(vec3(.32,.37,.38),vec3(.65,.68,.54),grain);
  vec3 c=mix(stone,mix(cover,sand,smoothstep(0.,18.,observer.w-p.y)),step(.8,n.y));
  if(type.x>.5){
    c=type.x>1.5?vec3(.18,.29,.37):vec3(.48,.51,.54);
    if(type.x<1.5&&abs(n.y)<.5&&fract(p.y*.32)>.47&&fract((p.x+p.z)*.42)>.56)c=vec3(.94,.84,.52);
  }
  c*=.74+.32*max(0.,dot(n,normalize(vec3(-.4,.8,.38))));
  c=mix(c,c*vec3(.34,.86,.98)+deep*.39,depth);
  float fog=smoothstep(110.,2200.,dist);
  out_FragColor=vec4(mix(c,mix(vec3(.19,.36,.44),deep,depth),fog*.81),1.);
}`;

export function islandView(C,scene){
 const context=scene.context,step=8;
 const observer=new C.Cartesian4(),windowLand=new C.Cartesian4();
 let seconds=0,program,last,bins,source,solid,water;
 function batch(wet){
   const mesh=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.STATIC_DRAW,typedArray:new Float32Array(corners(0,0,0,1,1,1).flat())});
   const indexBuffer=C.Buffer.createIndexBuffer({context,usage:C.BufferUsage.STATIC_DRAW,indexDatatype:C.IndexDatatype.UNSIGNED_SHORT,typedArray:Uint16Array.from(faces.flatMap(([a,b,c,d])=>[a,b,c,a,c,d]))});
   const {map,wet:waterCells}=source.chart.islands;
   let capacity=waterCells.size;
   if(!wet){
     capacity=2*source.plots.length;
     for(const cells of map.values())capacity+=cells.length;
   }
   const data=new Float32Array(capacity*step);
   const buffer=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.DYNAMIC_DRAW,sizeInBytes:data.byteLength});
   const vertexArray=new C.VertexArray({context,indexBuffer,attributes:[0,1,2].map(i=>({index:i,vertexBuffer:i?buffer:mesh,componentsPerAttribute:i?4:3,componentDatatype:C.ComponentDatatype.FLOAT,instanceDivisor:i?1:0,strideInBytes:i?32:12,offsetInBytes:i===2?16:0}))});
   program??=C.ShaderProgram.fromCache({context,attributeLocations:{corner:0,column:1,shape:2},vertexShaderSource:vertex,fragmentShaderSource:fragment});
   const cmd=new C.DrawCommand({vertexArray,shaderProgram:program,uniformMap:{observer:()=>observer,windowLand:()=>windowLand,seconds:()=>seconds},
     pass:wet?C.Pass.TRANSLUCENT:C.Pass.OPAQUE,count:wet?6:36,offset:wet?12:0,cull:false,
     renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:!wet,blending:wet?C.BlendingState.ALPHA_BLEND:undefined})});
   return {data,cmd,upload(count){cmd.instanceCount=count/step;if(count)buffer.copyFromArrayView(data.subarray(0,count))}};
 }
 function prepare(atlas){
   source=atlas;bins=new Map();last=null;
   solid??=batch(false);water??=batch(true);
   function add(x,y,z,kind,w,h,d,level){
     const k=bucket(x,z);
     let bin=bins.get(k);
     if(!bin)bins.set(k,bin=[]);
     bin.push(x,y,z,kind,w,h,d,level);
   }
   const {map,wet,sea}=atlas.chart.islands;
   for(const list of map.values())for(const [x,z,y,base] of list){
     const bottom=max(base,y-64);
     add(x,(y+bottom)/2,z,0,16,y-bottom,16,y);
   }
   for(const id of wet){
     const i=round(id/4096);
     add(i*16+8,sea,(id-4096*i)*16+8,3,16,0,16,sea);
   }
   for(const p of atlas.plots){
     if(p.floor>=sea)continue;
     const [x,z]=p.center,h=max(3,p.height||6);
     let w=0,d=0;
     for(const [a,b] of p.foot){w=max(w,abs(a-x));d=max(d,abs(b-z))}
     add(x,p.floor+h/2,z,1,w*1.7,h,d*1.7,p.floor);
     add(x,p.floor+h,z,2,w*1.8,1.25,d*1.8,p.floor);
   }
 }
 function draw(v,q,matrix,list,dt){
   seconds+=dt;
   if(source!==v.atlas)prepare(v.atlas);
   const {x,y,z}=q,layer=v.chart.layer;
   const i=floor(x/256),j=floor(z/256),riding=!!v.between;
   const height=riding?round(y/16)*16:layer;
   const id=[i,j,height,riding,floor(x/96),floor(z/96)].join('/');
   if(last!==id){
     last=id;let m=0,n=0;
     for(let u=i-8;u<=i+8;u++)for(let w=j-8;w<=j+8;w++){
       const bin=bins.get(4096*u+w);
       if(!bin)continue;
       for(let k=0;k<bin.length;k+=step){
         const top=bin[k+7],kind=bin[k+3];
         if(kind===3){for(let a=0;a<step;a++)water.data[n++]=bin[k+a];continue}
         if(top>height+(riding?4:24))continue;
         if(kind&&abs(top-height)<(riding?190:7)&&hypot(bin[k]-x,bin[k+2]-z)<(riding?570:1030))continue;
         for(let a=0;a<step;a++)solid.data[m++]=bin[k+a];
         if(!riding&&!kind&&abs(top-height)<=24){
           const bottom=bin[k+1]-bin[k+5]/2;
           solid.data[m-7]=(height+min(bottom,height-16))/2;
           solid.data[m-3]=height-min(bottom,height-16);
         }
       }
     }
     solid.upload(m);water.upload(n);
   }
   C.Cartesian4.fromElements(x,y,z,v.chart.islands.sea,observer);
   C.Cartesian4.fromElements(v.terrainX??x,v.terrainZ??z,layer,riding?-1:v.terrainReady?1:0,windowLand);
   for(const {cmd} of [solid,water])if(cmd.instanceCount){cmd.modelMatrix=matrix;list.push(cmd)}
 }
 return {draw,destroy(){solid?.cmd.vertexArray.destroy();water?.cmd.vertexArray.destroy();program?.destroy()}};
}
