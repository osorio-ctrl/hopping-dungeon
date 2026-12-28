import {tails,airborne} from './hair.js';
// Runtime for the voxel skin produced by tools/rubi/build.py.
// The exporter emits parent-first joints, uniformly spaced LINEAR keys,
// up to two joint influences per vertex, and tightly packed float transformation tracks.
export function decode(binary){
  const len=new DataView(binary.buffer,binary.byteOffset).getUint32(12,true);
  const data=JSON.parse(new TextDecoder().decode(binary.subarray(20,20+len)));
  const offset=28+len;
  const {nodes,skins,animations,accessors,bufferViews}=data;
  function floats(i){
    const b=bufferViews[accessors[i].bufferView];
    return new Float32Array(binary.buffer,binary.byteOffset+offset+b.byteOffset,b.byteLength/4);
  }
  const bind=floats(skins[0].inverseBindMatrices);
  const bones=skins[0].joints.map(i=>({
    name:nodes[i].name,translation:nodes[i].translation.slice(),rotation:[0,0,0,1],scale:[1,1,1],
    local:new Float32Array(16),global:new Float32Array(16)
  }));
  bones.forEach((b,i)=>nodes[i].children?.forEach(j=>bones[j].parent=b));
  const matrices=new Float32Array(16*bones.length);
  const clips=Object.fromEntries(animations.map(anim=>{
    const tracks=anim.channels.filter(({target})=>
      !airborne(anim.name)||!tails.includes(target.node)
    ).map(({sampler,target})=>{
      const {input,output}=anim.samplers[sampler];
      return {arr:bones[target.node][target.path],values:floats(output),count:accessors[input].count};
    });
    return [anim.name,{duration:floats(anim.samplers[0].input).at(-1),tracks}];
  }));
  function sample(clip,t){
    // Discard any previous clip's hair rotation before the physical solve.
    if(airborne(clip))for(const i of tails){
      const q=bones[i].rotation;
      q[0]=q[1]=q[2]=0;q[3]=1;
    }
    for(const {arr,values,count} of clips[clip].tracks){
      const f=t*(count-1),i=Math.min(Math.floor(f),count-2),u=f-i,k=arr.length;
      for(let j=0;j<k;j++)arr[j]=(1-u)*values[i*k+j]+u*values[(i+1)*k+j];
    }
    for(const [i,b] of bones.entries()){
      const [x,y,z,w]=b.rotation,s=2/(x*x+y*y+z*z+w*w),m=b.local;
      const [a,c,d]=b.scale;
      m[0]=a*(1-s*(y*y+z*z));m[1]=a*s*(x*y+z*w);m[2]=a*s*(x*z-y*w);
      m[4]=c*s*(x*y-z*w);m[5]=c*(1-s*(x*x+z*z));m[6]=c*s*(y*z+x*w);
      m[8]=d*s*(x*z+y*w);m[9]=d*s*(y*z-x*w);m[10]=d*(1-s*(x*x+y*y));
      m.set(b.translation,12);m[15]=1;
    }
    return palette();
  }
  function palette(){
    for(const [i,b] of bones.entries()){
      const g=b.global,m=b.local;
      if(!b.parent)g.set(m);
      else{
        const p=b.parent.global;
        for(let col=0;col<16;col+=4)for(let r=0;r<4;r++)
          g[col+r]=p[r]*m[col]+p[4+r]*m[col+1]+p[8+r]*m[col+2]+p[12+r]*m[col+3];
      }
      const j=i*16;
      matrices.set(g,j);
      for(let r=0;r<3;r++)
        matrices[j+12+r]+=g[r]*bind[j+12]+g[4+r]*bind[j+13]+g[8+r]*bind[j+14];
    }
    return matrices;
  }
  return {data,offset,bones,clips,sample,palette};
}
