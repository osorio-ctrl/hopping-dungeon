// WebGPU port of CalculateDensities, CalculatePressureForce and
// CalculateViscosity from Fluid-Sim (Sebastian Lague, see LICENSE-Lague.txt).
// The CPU grid is shared with the foam pass. A dispatch boundary makes all
// densities visible before pressure is evaluated. Velocities are double buffered.
const shader=`
struct Grain { pos: vec4f, vel: vec4f }
@group(0) @binding(0) var<storage,read> grains: array<Grain>;
@group(0) @binding(1) var<storage,read> heads: array<i32>;
@group(0) @binding(2) var<storage,read_write> densities: array<vec2f>;
@group(0) @binding(3) var<storage,read_write> result: array<vec4f>;
@group(0) @binding(4) var<uniform> params: vec4f;
const H=1.85;
const R=55.5;
const K2=15.0/(2.0*3.14159265*H*H*H);
const K3=2.0*K2;
const K6=315.0/(64.0*3.14159265*H*H*H);

fn first(cell:vec3i, k:i32)->i32{
  let p=cell+vec3i(k%3-1,(k/3)%3-1,k/9-1);
  let key=((p.x*73856093)^(p.y*19349663)^(p.z*83492791))&65535;
  return heads[key];
}
@compute @workgroup_size(64)
fn densityPass(@builtin(global_invocation_id) id:vec3u){
  let i=id.x;
  if(i>=u32(params.x)){return;}
  let x=grains[i].pos.xyz;
  let cell=vec3i(floor(x/R));
  var rho=vec2f(0.0);
  for(var k=0;k<27;k++){
    var j=first(cell,k);
    while(j>=0){
      let p=grains[j].pos;
      let delta=x-p.xyz;
      let d2=dot(delta,delta);
      if(d2<R*R){
        let q=1.0-sqrt(d2)/R;
        rho+=vec2f(K2*q*q,K3*q*q*q);
      }
      j=i32(p.w);
    }
  }
  densities[i]=rho;
}
@compute @workgroup_size(64)
fn forcePass(@builtin(global_invocation_id) id:vec3u){
  let i=id.x;
  if(i>=u32(params.x)){return;}
  let x=grains[i].pos.xyz;
  let velocity=grains[i].vel.xyz;
  let cell=vec3i(floor(x/R));
  let a=densities[i];
  var acc=vec3f(0.0);
  var trapped=0.0;
  for(var k=0;k<27;k++){
    var j=first(cell,k);
    while(j>=0){
      let p=grains[j].pos;
      let delta=x-p.xyz;
      let d2=dot(delta,delta);
      if(u32(j)!=i && d2<R*R){
        let d=max(0.001,sqrt(d2));
        let q=1.0-d/R;
        let b=densities[j];
        let pressure=0.5*(max(-0.025,a.x-params.y)+max(-0.025,b.x-params.y));
        let nearP=0.5*(a.y+b.y);
        let force=4600.0/H*(2.0*K2*q*pressure/(a.x*b.x)+3.0*K3*q*q*0.09*nearP/(a.y*b.y));
        let dir=delta/d;
        let dv=grains[j].vel.xyz-velocity;
        let poly=1.0-d2/(R*R);
        acc+=force*dir+9.0*K6*poly*poly*poly*dv;
        trapped+=(length(dv)+dot(dv,dir))*q;
      }
      j=i32(p.w);
    }
  }
  result[i]=vec4f(velocity+params.z*acc,trapped);
}`;

export async function initGPU(){
  const adapter=await navigator.gpu?.requestAdapter();
  if(!adapter)return null;
  const device=await adapter.requestDevice();
  let failed=false;
  device.lost.then(()=>{failed=true});
  device.addEventListener('uncapturederror',()=>{failed=true});
  const U=GPUBufferUsage,stage=GPUShaderStage.COMPUTE;
  const mod=device.createShaderModule({code:shader});
  const messages=await mod.getCompilationInfo();
  if(messages.messages.some(m=>m.type==='error'))throw Error(messages.messages.map(m=>m.message).join('\n'));
  const layout=device.createBindGroupLayout({entries:['read-only-storage','read-only-storage','storage','storage','uniform'].map((type,binding)=>({binding,visibility:stage,buffer:{type}}))});
  const common=device.createPipelineLayout({bindGroupLayouts:[layout]});
  const pipelines=await Promise.all(['densityPass','forcePass'].map(entryPoint=>device.createComputePipelineAsync({layout:common,compute:{module:mod,entryPoint}})));
  const buf=(size,usage)=>device.createBuffer({size,usage});
  const n=16000;
  const input=new Float32Array(n*8),inputUsage=U.STORAGE|U.COPY_DST;
  const buffers=[buf(n*32,inputUsage),buf(65536*4,inputUsage),buf(n*8,U.STORAGE),buf(n*16,U.STORAGE|U.COPY_SRC),buf(16,U.UNIFORM|U.COPY_DST)];
  const group=device.createBindGroup({layout,entries:buffers.map((buffer,binding)=>({binding,resource:{buffer}}))});
  const download=buf(n*16,U.MAP_READ|U.COPY_DST);
  return {async solve(s,dt){
    if(failed)throw Error('WebGPU no disponible');
    const count=s.n;
    s.indexGrid(false);
    for(let i=0;i<count;i++){
      const t=i*8;
      input[t]=s.px[i];input[t+1]=s.py[i];input[t+2]=s.pz[i];input[t+3]=s.next[i];
      input[t+4]=s.u[i];input[t+5]=s.v[i];input[t+6]=s.w[i];
    }
    device.queue.writeBuffer(buffers[0],0,input,0,count*8);
    device.queue.writeBuffer(buffers[1],0,s.first);
    device.queue.writeBuffer(buffers[4],0,new Float32Array([count,.775+.10*s.cohesion,dt,0]));
    const enc=device.createCommandEncoder();
    for(const pipeline of pipelines){
      const pass=enc.beginComputePass();
      pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.dispatchWorkgroups(Math.ceil(count/64));pass.end();
    }
    enc.copyBufferToBuffer(buffers[3],0,download,0,count*16);
    device.queue.submit([enc.finish()]);
    await download.mapAsync(GPUMapMode.READ,0,count*16);
    const data=new Float32Array(download.getMappedRange(0,count*16).slice(0));
    download.unmap();
    if(failed||!data.every(Number.isFinite))throw Error('Error de cálculo WebGPU');
    return data;
  }};
}
