import {meshStream} from './isosurface.js'
import {optics} from './coast.js'
// The inspection camera has a world-space spine and a Y-up sea. The SPH
// packer uses ENU, so undo the default westward heading in the vertex stage.
export function whaleViewer(gl,program,header,flow){
 const stream=meshStream()
 const shader=program(gl,header+`
 layout(location=0)in vec3 site;
 out vec3 world;
 void main(){
   world=vec3(site.x,site.z,-site.y);
   vec3 v=world-eye;
   float depth=dot(v,look),nearZ=max(.65,range*.0004);
   gl_Position=vec4(dot(v,right)*size.y/size.x/zoom,dot(v,up)/zoom,depth*(1.+nearZ/66000.)-2.*nearZ,depth);
 }`,header+optics+`
 in vec3 world;out vec4 frag;
 void main(){
   vec3 v=normalize(eye-world);
   vec3 n=normalize(cross(dFdx(world),dFdy(world)));
   if(dot(n,v)<0.)n=-n;
   vec2 tile=mix(world.xz,vec2(world.x,world.y+clock*390.),1.-abs(n.y));
   vec3 col=coastSurface(tile*.011,clock,n,v,normalize(vec3(-.45,.8,.3)),2.6,vec3(.46,.64,.61),0.,1.);
   frag=vec4(col,.77+.21*pow(1.-abs(dot(n,v)),3.));
 }`)
 const vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer()
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb)
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0)
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bindVertexArray(null)
 let count=0
 return use=>{
   const d=flow.deck,parcels=d.pack({x:-1,y:0},flow.parts)
   const result=stream.update(parcels,d,d.water.time)
   gl.bindVertexArray(vao)
   if(result){
     count=result.m?.indices.length||0
     if(count){
       gl.bindBuffer(gl.ARRAY_BUFFER,vb)
       gl.bufferData(gl.ARRAY_BUFFER,result.m.points,gl.STREAM_DRAW)
       gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,result.m.indices,gl.STREAM_DRAW)
     }
   }
   if(count&&d.end){
     use(shader);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
     gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);gl.disable(gl.BLEND)
   }
   gl.bindVertexArray(null)
 }
}
