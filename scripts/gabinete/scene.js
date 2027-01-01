const unit=.043,pi=Math.PI
async function unpack(s){
 const raw=Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).json()
}
let lib,inv,assets,errante,selected,rec,idx=0,floor=0,piece='Silla',refOn=false,focus=null,items=[],cur='',angles=[],room=-1,request=0,marks={},displayNames=[]
const pc=c=>typeof c==='string'?parseInt(c,16):c;
let colors,principal=0,front=0
function box(x,y,z,w,h,d,ca,sa,tint,mat,cut,bx=0,by=0,bz=0){
 const col=pc(tint)
 batch.push(x,y,z,w,h,d,(col>>16&255)/255,(col>>8&255)/255,(col&255)/255,ca,sa,mat,cut,bx,by,bz)
}
function paste(k,x,y,z,w,h,d,a,tag,color){
 let prefab=lib[k]
 if(!prefab)throw Error('Pieza ausente '+k)
 let [sx,sy,sz,parts]=prefab,ca=Math.cos(a),sa=Math.sin(a)
 let step=unit
 let tiny=parts.length>600&&Math.max(w,h,d)<1.9&&mode!==2
 if(tiny){
  const addr=k+':mini',old=lib[addr]
  if(!old){
   const cells=new Map(),nx=16,ny=12,nz=8;
   for(const [x1,y1,z1,w1,h1,d1,c,m] of parts){
   const xx=Math.round(x1/sx*nx),yy=Math.round(y1/sy*ny),zz=Math.round(z1/sz*nz)
   const key=xx*100+yy,other=cells.get(key)
   if(!other||Math.abs(zz)>=Math.abs(other[2]))cells.set(key,[xx,yy,0,1,1,Math.max(1,Math.abs(zz)*2+1),c,m])
   }
   lib[addr]=[nx,ny,nz,[...cells.values()]]
  }
  ;[sx,sy,sz,parts]=lib[addr]
 }
 let X=w/sx/step,Y=h/sy/step,Z=d/sz/step
 for(let j=0;j<parts.length;j++){
 const [i,v,k,wx,hy,dz,t,m]=parts[j]
 let l=Math.round((i-wx*.5)*X),b=Math.round((v-hy*.5)*Y),back=Math.round((k-dz*.5)*Z)
 let u=Math.max(1,Math.round((i+wx*.5)*X)-l),hh=Math.max(1,Math.round((v+hy*.5)*Y)-b),dd=Math.max(1,Math.round((k+dz*.5)*Z)-back)
 let dx=(l+u*.5)*step,dy=(b+hh*.5)*step,off=(back+dd*.5)*step
 box(x+ca*dx-sa*off,y+dy,z+sa*dx+ca*off,u*step,hh*step,dd*step,ca,sa,t==='*'?color||colors['@']:colors[t]||t,m,tag,dx,dy,off)
 }
}
let storage=false,pickTargets=[],instance=null
function assemble(groups){
 for(const [x,z,a,tag,base,objects] of groups){
  if(!objects.length)continue
  const ca=Math.cos(a),sa=Math.sin(a)
  for(const [k,i,j,r,w,h,d,c] of objects){
  let y=mode===1?j:j+base
  if(mode===0&&k==='curtains')continue
  if(mode===1&&tag===1&&(r*unit>.29||k.startsWith('flor')||k.startsWith('awning')))continue
  let X=(x+i*ca-r*sa)*unit,Z=(z+i*sa+r*ca)*unit
  if(mode===1&&!tag)pickTargets.push([k,X,y*unit,Z,w*unit,h*unit,d*unit,c])
  paste(k,X,y*unit,Z,w*unit,h*unit,d*unit,a,tag,c)
  }
 }
}
function slab(P,y,h,col,mat,layer=0,shrink=1){
 const [cx,,cz]=center
 let points=P.map(([x,z])=>[Math.round((cx+(x-cx)*shrink)/unit),Math.round((cz+(z-cz)*shrink)/unit)])
 const zs=points.map(p=>p[1]),max=Math.max(...zs)
 let prev=new Map()
 for(let row=Math.min(...zs);row<max;row++){
 const z=row+.5,xs=[]
 for(let j=0;j<points.length;j++){
 let [x,a]=points[j], [u,b]=points[(j+1)%points.length]
 if((a>z)!==(b>z))xs.push(Math.round(x+(u-x)*(z-a)/(b-a)))}
 xs.sort((a,b)=>a-b)
 let next=new Map()
 for(let j=0;j<xs.length;j+=2){
 let x=xs[j],w=xs[j+1]-x
 if(w<=0)continue
 let k=x+':'+w,l=prev.get(k)
 if(l!==undefined){batch[l+5]+=unit;batch[l+2]+=unit*.5;batch[l+15]+=unit*.5}
 else{l=batch.length;box((x+w*.5)*unit,y+h/2,z*unit,w*unit,h,unit,1,0,col,mat,0,(x+w*.5)*unit,layer,z*unit)}
 next.set(k,l)
 }
 prev=next
 }
}
function addRef(x,y,z,a){
 const ca=Math.cos(a),sa=Math.sin(a),v=.05375
 for(let [i,j,k,s,c] of errante){
 box(x+(ca*i-sa*k)*v,y+j*v,z+(sa*i+ca*k)*v,s*v,s*v,s*v,ca,sa,c,0,0)
 }
 for(let dir of [-1,1]){
 let i=dir*.167,k=.368
 box(x+ca*i-sa*k,y+2.57,z+sa*i+ca*k,.08,.095,.027,ca,sa,0x3d281e,0,0)
 }
}
function objectSize(k){return instance?.slice(4,7)||inv[k]?.slice(1,4)||(k==='rug'?[3.7,.043,2.7]:lib[k].slice(0,3).map(n=>n*unit))}
function inspectModel(){
 batch=[];items=[];pickTargets=[];room=-1;let lower=0;const p=selected
 colors={'@':p[5][0],'+':p[5][1],'#':p[5][2],'%':p[5][3]}
 if(mode===2){
 let a=objectSize(piece)
 let [w,h,d]=a;center=[0,h/2,0];radius=Math.hypot(...a)*.72
 paste(instance?.[0]||assets[piece]||piece,0,0,0,w,h,d,0,['curtains','awning0'].includes(piece)?3:0,instance?.[7]||'8c4d40')
 front=0;lower=-.015
 if(refOn){addRef(-w/2-1.16,0,0,0);radius=Math.max(radius,4)}
 }else{
 const [P,fronts,extra,layers,rooms,mid]=rec
 let X=P.map(t=>t[0]),Z=P.map(t=>t[1]),width=Math.max(...X)-Math.min(...X),depth=Math.max(...Z)-Math.min(...Z)
 let [x,z,a]=p[10]
 front=-a
 let high=mode===1?Math.min(5,p[12]):Math.max(p[6],p[8]*p[11]+(p[14]?4:2))
 center=[(Math.min(...X)+Math.max(...X))*.5,high*.5,(Math.min(...Z)+Math.max(...Z))*.5]
 radius=Math.hypot(width+5,depth+5,high+2)*.62
 const y=p[8]*p[11]
 if(mode===0){
 lower=-.48
 slab(P,-.49,.5,'7c6d5f',9)
 for(let [walls] of layers)assemble(walls.filter(g=>g[3]===1))
 assemble(fronts);assemble(extra)
 let cap=p[6]-y,clock=p[1]==='Torre del reloj'
 let h=clock?8.62:Math.min(cap,3.33)
 if(clock)slab(P,y+8.28,.35,colors['%'],8)
 else{
 slab(P,y-.06,.47,colors['%'],8)
 const n=Math.min(17,Math.max(1,Math.round((h-.4)/.16)))
 if(h>.42)for(let i=0;i<n;i++)slab(P,y+.4+i*(h-.4)/n,(h-.4)/n+.012,colors['%'],8,i,1-(i+1)/n*[.14,.23,.31,.08][p[13]])
 }
 if(refOn)addRef(x-3.64*Math.sin(a),-.47,z+3.64*Math.cos(a),a)
 }else{
 lower=-.49
 slab(P,-.49,.49,'b38155',2)
 const [walls,muebles]=layers[floor]
 assemble(walls)
 if(storage)assemble(muebles.slice(1))
 else assemble(muebles.slice(0,1))
 items=rooms[floor]
 if(refOn){let [t,u,v]=items[0]||['',center[0]/unit,center[2]/unit];addRef(u*unit,0,v*unit,a)}
 }
 }
 count=batch.length/16+1
 box(center[0],lower-.14,center[2],Math.max(800,radius*34),.22,Math.max(800,radius*34),1,0,0xfff1db,12,0)
 gl.bindBuffer(gl.ARRAY_BUFFER,instances);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(batch),gl.STATIC_DRAW)
 update(true);refreshPanel()
}
function home(){
 focus=null;room=-1
 yaw=front+.54;pitch=mode===1?.94:mode===2?.36:.407
 orbit=center.slice();let ratio=canvas.clientWidth/canvas.clientHeight
 fit(ratio);update(true)
}
function fit(ratio=canvas.clientWidth/canvas.clientHeight){
 let [u,v]=axes(yaw,pitch),bounds=[-Infinity,-Infinity,Infinity,Infinity]
 for(let k=0;k<batch.length-16;k+=16){
 let x=batch[k]-center[0],y=batch[k+1]-center[1],z=batch[k+2]-center[2],c=batch[k+9],s=batch[k+10]
 for(let i=0;i<2;i++){
 let a=i?v:u,g=x*a[0]+y*a[1]+z*a[2],w=(Math.abs(c*a[0]+s*a[2])*batch[k+3]+Math.abs(a[1])*batch[k+4]+Math.abs(-s*a[0]+c*a[2])*batch[k+5])*.5
 bounds[i]=Math.max(bounds[i],g+w);bounds[2+i]=Math.min(bounds[2+i],g-w)
 }}
 orbit=add(add(center,u,(bounds[0]+bounds[2])*.5),v,(bounds[1]+bounds[3])*.5)
 size=(canvas.clientWidth<660?1.33:1.18)*Math.max((bounds[0]-bounds[2])/ratio,bounds[1]-bounds[3])*.5
}
function entrance(){
 let [x,z,a,w,l]=selected[10];yaw=-a+.22;pitch=.177
 const h=selected[14]?6.3:4
 orbit=[x-Math.sin(a),h-.61,z+Math.cos(a)]
 size=Math.max(6.03,Math.min(11,l*.6),7*canvas.clientHeight/canvas.clientWidth)
 update(true)
}
function goRoom(i){
 let [t,x,z]=items[i];room=i;orbit=[x*unit,1.6,z*unit]
 size=Math.max(5.5,7*canvas.clientHeight/canvas.clientWidth);pitch=.86;update(true)
}
function pickObject(e){
 if(mode!==1)return home()
 const rect=canvas.getBoundingClientRect(),[u,v,dir]=axes(yaw,pitch)
 const src=add(add(orbit,u,(e.clientX-rect.left-rect.width/2)*size*2/rect.height),v,(rect.height/2-e.clientY+rect.top)*size*2/rect.height)
 let hit=null,best=-Infinity
 for(const t of pickTargets){
  let [k,x,y,z,w,h,d]=t,near=-Infinity,far=Infinity
  for(let i=0;i<3;i++){
   let delta=[x,y+h/2,z][i]-src[i],half=[w,h,d][i]/2,ray=dir[i]||1e-10
   let a=(delta-half)/ray,b=(delta+half)/ray
   near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))
  }
  if(near<=far&&far>best){hit=t;best=far}
 }
 if(!hit)return home()
 let key=Object.keys(assets).find(q=>assets[q]===hit[0])||hit[0]
 if(!Object.hasOwn(deco,key)&&!Object.hasOwn(inv,key))return home()
 select(idx,2,key,hit)
}
function saveOBJ(){
 const name=mode===2?piece:selected[0]+'-'+(mode===1?'P'+floor:'fachada')
 const data=['# Hopping Dungeon · '+name+' · metres\n']
 let off=1
 for(let k=0;k<batch.length-16;k+=16){
 let [x,y,z,w,h,d,r,g,b,c,s]=batch.slice(k,k+11),str=''
 for(let v=0;v<8;v++){
 let i=(v&1?.5:-.5)*w,j=(v&2?.5:-.5)*h,l=(v&4?.5:-.5)*d
 str+='v '+[x+c*i-s*l,y+j,z+s*i+c*l,r,g,b].map(n=>n.toFixed(4)).join(' ')+'\n'
 }
 for(let f of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]])str+='f '+f.map(n=>off+n).join(' ')+'\n'
 off+=8;data.push(str)
 }
 let link=document.createElement('a');link.href=URL.createObjectURL(new Blob(data,{type:'text/plain'}));link.download=name+'.obj';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),15000)
}
