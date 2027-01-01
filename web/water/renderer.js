import {vertex,fragment,seaGrid} from './local.js'

// WebGL2 only. The caller supplies a full-screen target containing the scene
// and read-only colour/depth inputs. Coordinates are local to the water body.
// The renderer never clears the scene or loads another copy of the terrain.
export function createSea(gl,mobile=false){
 const program=gl.createProgram()
 function compile(kind,source){
   const shader=gl.createShader(kind)
   gl.shaderSource(shader,source);gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
     const message=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw Error(message)
   }
   gl.attachShader(program,shader);gl.deleteShader(shader)
 }
 compile(gl.VERTEX_SHADER,vertex);compile(gl.FRAGMENT_SHADER,fragment)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 function mesh(regional){
   const {points,index}=seaGrid(mobile,regional),vao=gl.createVertexArray()
   const vb=gl.createBuffer(),ib=gl.createBuffer()
   gl.bindVertexArray(vao)
   gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW)
   gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,8,0)
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW)
   gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null)
   return {vao,vb,ib,index}
 }
 const near=mesh(false),far=mesh(true)
 let mask,revision=-1
 const u={}
 for(const key of ['shelter','pressureTracks','pressureCount','bed','lake','deckLake','mask','depthMap','parcels','clip','shift','camera','solar','lunar','clock','depthParams','energy','weight','radius','shadeSheet','shadeEye','shadeTree','shadeEast','shadeNorth',
   'shadeSlope','mothLight','mothWings','seaBasis','skyEye','beam','whaleMap','whaleOrigin','whaleU','whaleV'])
   u[key]=gl.getUniformLocation(program,key)
 // Texture units 4 and 5 borrow the existing depth maps only while drawing.
 function vec(key,v){if(v.w===undefined)gl.uniform3f(u[key],v.x,v.y,v.z);else gl.uniform4f(u[key],v.x,v.y,v.z,v.w)}
 function shadowInputs({shadows,whale,sky,basis}){
   const sheet=shadows?.shadeSheet?._texture
   const origin=whale?.whaleOrigin()
   const map=origin?.w>0&&whale.whaleMap()._texture
   gl.uniform1i(u.shadeSheet,sheet?4:0);gl.uniform1i(u.whaleMap,map?5:0)
   if(sheet||map)gl.uniformMatrix3fv(u.seaBasis,false,basis)
   if(sheet){
     gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,sheet)
     for(const k of ['shadeEye','shadeTree','shadeSlope','mothLight','mothWings','shadeEast','shadeNorth'])vec(k,shadows[k])
   }else{gl.uniform4f(u.mothLight,0,0,0,0);gl.uniform4f(u.shadeEye,0,0,0,0);gl.uniform4f(u.shadeTree,0,0,0,0)}
   if(map){
     gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,map)
     vec('whaleOrigin',origin);vec('whaleU',whale.whaleU());vec('whaleV',whale.whaleV())
     vec('skyEye',sky.skyEye);vec('beam',sky.beam)
   }else gl.uniform4f(u.whaleOrigin,0,0,0,0)
 }
 function draw(view,state,bed,depth,parcels){
   gl.useProgram(program)
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,bed);gl.uniform1i(u.bed,0)
   gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,depth);gl.uniform1i(u.depthMap,1)
   gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,parcels);gl.uniform1i(u.parcels,2)
   gl.uniform1i(u.lake,state.mask?1:0)
   gl.uniform1i(u.deckLake,view.deckLake?1:0)
   gl.uniform1f(u.shelter,state.shelter||0)
   if(state.mask){
     gl.activeTexture(gl.TEXTURE3)
     if(!mask){
       mask=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,mask)
       gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
       gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
     }else gl.bindTexture(gl.TEXTURE_2D,mask)
     if(revision!==state.maskRevision){
       // Four-channel upload keeps unpack alignment independent of the host.
       const rgba=new Uint8Array(65*65*4)
       for(let j=0;j<state.mask.length;j++)rgba[4*j]=state.mask[j]
       gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,65,65,0,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
       revision=state.maskRevision
     }
     gl.uniform1i(u.mask,3)
   }else gl.uniform1i(u.mask,0)
   shadowInputs(view)
   gl.uniformMatrix4fv(u.clip,false,view.clip)
   gl.uniform3fv(u.depthParams,view.depth)
   gl.uniform3fv(u.camera,view.eye);gl.uniform3fv(u.solar,view.sun);gl.uniform3fv(u.lunar,view.moon)
   gl.uniform2f(u.shift,state.swell.ox,state.swell.oy)
   gl.uniform1i(u.pressureCount,state.pressure?.count||0)
   if(state.pressure?.count)gl.uniform4fv(u.pressureTracks,state.pressure.data)
   gl.uniform1f(u.clock,state.seconds)
   gl.uniform1f(u.energy,state.energy)
   gl.uniform1f(u.weight,state.weight)
   gl.uniform1f(u.radius,view.radius)
   const {vao,index}=view.eye[2]>120?far:near
   gl.bindVertexArray(vao)
   gl.drawElements(gl.TRIANGLES,index.length,gl.UNSIGNED_SHORT,0)
   gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0)
   return index.length/3
 }
 return {draw,triangles:near.index.length/3,destroy(){
   if(mask)gl.deleteTexture(mask)
   gl.deleteProgram(program)
   for(const {vao,vb,ib} of [near,far]){gl.deleteVertexArray(vao);gl.deleteBuffer(vb);gl.deleteBuffer(ib)}
 }}
}
