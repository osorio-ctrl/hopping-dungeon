// The upper half of the existing terrain texture stores the exact
// voxel footprint. No second sampler on mobile and no separate GLSL
// approximation of the cave boundary.
export function portalUniforms(C){
  return {caveEye:new C.Cartesian4(),caveSide:new C.Cartesian3(),caveAlong:new C.Cartesian3(),caveStep:1};
}
export const portalMap=u=>Object.fromEntries(['caveEye','caveSide','caveAlong','caveStep','spellMap'].map(k=>[k,()=>u[k]]));
export function footprint(net){
 const bytes=new Uint8Array(256*256*4);
 for(const c of net.cells.values()){
   const x=c.i+128,y=c.j;
   if(x<0||x>=256||y<0||y>=256)continue;
   const k=(x+y*256)*4;
   if(c.open||c.cap)bytes[k]=255;
   else{
     // DEM skirts and coarser tiles must not hang through the vault.
     const code=Math.max(1,Math.min(65535,32768+Math.ceil((c.ceiling-net.datum)*8)));
     bytes[k+1]=code>>8;bytes[k+2]=code&255;
   }
 }
 return bytes;
}
export const portalSource=`
bool caveOpen(vec3 fromEye){
  vec2 q=caveEye.xy+vec2(dot(fromEye,caveSide),dot(fromEye,caveAlong));
  ivec2 cell=ivec2(floor(q/caveStep))+ivec2(128,0);
  if(any(lessThan(cell,ivec2(0)))||any(greaterThanEqual(cell,ivec2(256))))return false;
  vec3 mask=texelFetch(spellMap,cell+ivec2(0,256),0).rgb;
  if(mask.r>.5)return true;
  float roof=dot(round(mask.gb*255.),vec2(256.,1.));
  if(roof<.5)return false;
  float h=caveEye.z+dot(fromEye,cross(caveSide,caveAlong));
  return h<(roof-32768.)*.125+.08;
}`;
export const portalHeader=`
uniform vec4 caveEye;
uniform vec3 caveSide,caveAlong;
uniform float caveStep;
uniform sampler2D spellMap;
`+portalSource;
