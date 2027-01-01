import {Studio} from './engine.js';
// V6. Polígonos en XZ y alturas métricas. La huella del atlas se conserva además en coordenadas mundiales.
const Fit6=(()=>{
const S=Studio
const {min,max,abs,cos,sin,PI,sqrt,hypot,round,floor}=Math
const TAU=PI*2,R=x=>Math.round(x*1e5)/1e5
const shapes=['Aleatoria','Triángulo','Cuadrilátero irregular','Círculo','En L','Arco','Óvalo','Polígono','En U','Cuadrado']
function rng(str){let s=777;for(let c of str)s=Math.imul(s^c.charCodeAt(0),16777619);return ()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296}
const add=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t],sub=(a,b)=>add(a,b,-1),dot=(a,b)=>a[0]*b[0]+a[1]*b[1],mix=(a,b,t=.5)=>add(a,sub(b,a),t)
const len=a=>hypot(...a),dist=(a,b)=>len(sub(a,b)),unit=a=>a.map(x=>x/(len(a)||1)),cross=(a,b)=>a[0]*b[1]-a[1]*b[0]
const edges=q=>q.map((p,i)=>[p,q[(i+1)%q.length]]),area=q=>edges(q).reduce((s,[a,b])=>s+cross(a,b),0)/2
function box(q){let x=q.map(p=>p[0]),z=q.map(p=>p[1]),l=min(...x),t=min(...z),w=max(...x)-l,d=max(...z)-t;return {l,t,w,d,x:l+w/2,z:t+d/2}}
function inside(p,q){
 let ok=false
 for(let i=0,j=q.length-1;i<q.length;j=i++){
 let [x,y]=q[i],[a,b]=q[j]
 if((y>p[1])!==(b>p[1])&&p[0]<(a-x)*(p[1]-y)/(b-y)+x)ok=!ok
 }
 return ok
}
function toSeg([x,y],[a,b],[u,v]){
 let dx=u-a,dz=v-b,f=max(0,min(1,((x-a)*dx+(y-b)*dz)/(dx*dx+dz*dz||1)))
 return hypot(x-a-dx*f,y-b-dz*f)
}
function clearance(p,q){let best=Infinity;for(let i=0;i<q.length;i++)best=min(best,toSeg(p,q[i],q[(i+1)%q.length]));return inside(p,q)?best:-best}
function center(q){
 let {l,t,w,d}=box(q),point,best=-1
 for(let i=1;i<10;i++)for(let j=1;j<10;j++){let p=[l+w*i/10,t+d*j/10],r=clearance(p,q);if(r>best){best=r;point=p}}
 for(let s=max(w,d)/16;s>.04;s*=.5){let c=point;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){let p=add(c,[i,j],s),r=clearance(p,q);if(r>best){best=r;point=p}}}
 return {point,best}
}
function makeShape(shape,rand){
 let w=28+rand()*18,d=26+rand()*16
 let ring=(n,r,a=0,span=TAU,rad=1)=>Array.from({length:n},(_,i)=>{let t=a+span*i/(span===TAU?n:n-1),k=r*(rad===1?1:.76+rand()*.24);return [cos(t)*w*k,sin(t)*d*k]})
 if(shape==='Triángulo')return [[0,d],[w*(.18+.64*rand()),0],[w,d*(.8+.2*rand())]]
 if(shape==='Cuadrilátero irregular')return [[0,0],[w,.16*d],[w*(.66+.3*rand()),d],[w*.11,d*.8]]
 if(shape==='Cuadrado')return [[0,0],[w,0],[w,w],[0,w]]
 if(shape==='En L')return [[0,0],[w,0],[w,d*.43],[w*.48,d*.43],[w*.48,d],[0,d]]
 if(shape==='En U')return [[0,0],[w,0],[w,d],[w*.7,d],[w*.7,d*.39],[w*.32,d*.39],[w*.32,d],[0,d]]
 if(shape==='Arco'){let span=PI*(1.02+rand()*.38),a=-PI/2-span*.5;return [...ring(19,.64,a,span),...ring(19,.29,a,span).reverse()]}
 if(shape==='Círculo')d=w
 if(shape==='Óvalo')d=w*.66
 return shape==='Polígono'?ring(6+floor(rand()*6),.54,0,TAU,.8):ring(30,.5)
}
function split(q,seed){
 const {x,z,w,d}=box(q)
 for(let a of [w>=d?0:PI/2,w>=d?PI/2:0,PI/4,-PI/4,PI/6,-PI/6]){
 let n=[cos(a),sin(a)],arr=q.map(p=>dot(p,n)),lo=min(...arr),hi=max(...arr)
 for(let t of [seed,.495,.375,.625,.275,.725]){
 let b=lo+(hi-lo)*t,side=arr.map(k=>k-b)
 if(side.some(x=>abs(x)<.00001))continue
 let A=[],B=[],cuts=[]
 for(let j=0;j<q.length;j++){
 let h=(j+1)%q.length
 ;(side[j]<0?A:B).push(q[j])
 if(side[j]*side[h]<0){let v=mix(q[j],q[h],side[j]/(side[j]-side[h]));A.push(v);B.push(v);cuts.push(v)}
 }
 if(cuts.length!==2||dist(...cuts)<5.1||min(abs(area(A)),abs(area(B)))<58)continue
 if([A,B].every(t=>{let b=box(t);return min(b.w,b.d)>5.55&&center(t).best>3.26}))return [A,B]
 }
 }
}
function overlap([a,b],[c,d]){
 let u=unit(sub(b,a))
 if(abs(cross(u,sub(c,a)))>.0001||abs(cross(u,sub(d,a)))>.0001)return
 let l=dot(u,sub(c,a)),r=dot(u,sub(d,a)),s=max(0,min(l,r)),t=min(dist(a,b),max(l,r))
 return t-s>.0001?[add(a,u,s),add(a,u,t)]:null
}
function profile(use,g){
 if(S.uses.includes(use))return use
 for(let [re,v] of [[/Hotel/,'Hotel'],[/Escuela|Universidad|Instituto|Guardería/,'Escuela'],[/Salud|salud|Clínica|médic|Hospital|Farmacia|rehabilitación/,'Clínica'],[/Biblioteca|Librería|Archivo|Museo|Iglesia|Catedral|Galería|Cine|Teatro|Auditorio|cultural/,'Biblioteca'],[/Panad/,'Panadería'],[/Café|Cafeter|Restaurante|Comedor/,'Cafetería'],[/Oficina|Banco|Tribunales|Ayuntamiento/,'Oficinas']])if(re.test(use))return v
 return ['Casa','Tienda','Biblioteca','Escuela','Oficinas','Casa','Taller','Taller','Taller','Taller'][g]||'Casa'
}
const cache={}
function source(use){
 if(!cache[use])cache[use]=S.generate({use,seed:'ORILLA-24',levels:2,below:1})
 return cache[use]
}
function program(use,level,original){
 if(level<0)return ['Máquinas','Depósito','Lavandería','Archivo','Baño','Despensa']
 if(/^Templo de Londres/.test(original))return level?['Sala','Vestidor','Auditorio','Estudio','Baño']:['Recepción','Sala','Vestidor','Baño','Estudio']
 if(/^Castillo victoriano/.test(original))return level?['Estudio','Dormitorio','Biblioteca','Vestidor','Baño']:['Recepción','Sala','Comedor','Cocina','Auditorio','Baño']
 if(/Iglesia|Catedral|Auditorio|Teatro|Cine|Circo/.test(original))return ['Auditorio','Recepción','Baño','Estudio','Archivo']
 if(/Museo|Galería/.test(original))return ['Exposición','Recepción','Baño','Archivo','Tienda']
 if(/Farmacia/.test(original))return ['Tienda','Depósito','Consulta','Baño']
 if(/Torre del reloj|Faro/.test(original))return ['Máquinas','Estudio','Depósito']
 if(/Central|tratamiento|bombeo|electric|datos|ventilación|energía|Subestación|oxígeno|Refrigeración|mareomotriz/.test(original))return ['Máquinas','Taller','Oficina','Baño']
 if(level>0&&/Casa|Hotel/.test(use))return ['Dormitorio','Baño','Dormitorio','Estudio','Vestidor','Lavandería']
 return ({Casa:['Sala','Cocina','Baño','Dormitorio','Comedor','Estudio'],Hotel:['Recepción','Sala','Comedor','Baño','Cocina','Lavandería'],Tienda:['Tienda','Caja','Depósito','Baño','Exposición','Probadores'],Cafetería:['Café','Barra','Cocina','Baño','Comedor','Despensa'],Panadería:['Tienda','Obrador','Baño','Despensa','Café'],Oficinas:['Oficina','Reunión','Baño','Recepción','Archivo','Cocina'],Escuela:['Aula','Baño','Biblioteca','Aula','Laboratorio','Comedor'],Clínica:['Consulta','Espera','Baño','Laboratorio','Recepción'],Biblioteca:['Biblioteca','Lectura','Baño','Estudio','Archivo'],Taller:['Taller','Depósito','Máquinas','Baño','Oficina']})[use]
}
function layout(q,num,rand){
 let cells=[q],blocked=new Set()
 while(cells.length<num){
 let a=cells.filter(c=>!blocked.has(c)).sort((a,b)=>abs(area(b))-abs(area(a)))[0];if(!a)break
 let parts=split(a,.425+rand()*.15)
 if(!parts)blocked.add(a);else cells.splice(cells.indexOf(a),1,...parts)
 }
 const rooms=cells.map((polygon,i)=>({polygon,i,...box(polygon),...center(polygon),edges:edges(polygon),access:[]}))
 let walls=[],outer=[]
 for(let [a,b] of edges(q)){
 let pieces=[]
 for(let r of rooms)for(let e of r.edges){let o=overlap([a,b],e);if(o)pieces.push({a:o[0],b:o[1],i:r.i,skin:true})}
 outer.push(...pieces)
 }
 for(let r of rooms)for(let t of rooms)if(t.i>r.i)for(let e of r.edges)for(let f of t.edges){
 let o=overlap(e,f);if(o)walls.push({a:o[0],b:o[1],i:r.i,j:t.i})
 }
 let winding=Math.sign(area(q))
 function choosePoint(w){
 let r=rooms[w.i],u=unit(sub(w.b,w.a)),v=[-u[1]*winding,u[0]*winding],L=dist(w.a,w.b),best=-Infinity
 for(let t of [.5,.35,.65,.22,.78]){
 let p=mix(w.a,w.b,t)
 let quality=min(L*min(t,1-t),clearance(add(p,v,1.7),r.polygon),w.skin?10:clearance(add(p,v,-1.7),rooms[w.j].polygon))
 let score=(L<2.8?-80:0)+quality*15+min(12,L)*.16-dist(p,r.point)*.1
 if(score>best){best=score;w.at=t*L;w.p=p;w.v=v;w.quality=quality;w.score=score}
 }}
 ;[...outer,...walls].forEach(choosePoint)
 let front=outer.slice().sort((a,b)=>b.score-a.score)[0]
 // Reunir lados muy cortos de las circunferencias en un portal continuo.
 front.door=true
 let reached=new Set([front.i])
 while(reached.size<rooms.length){
 let edge=walls.filter(w=>reached.has(w.i)!==reached.has(w.j)).sort((a,b)=>b.score-a.score)[0]
 if(!edge)throw Error('Subdivisión inconexa')
 edge.door=true;reached.add(edge.i);reached.add(edge.j)
 }
 for(let w of [...walls,front])if(w.door){
 for(let i of [w.i,w.j])if(i!=null)rooms[i].access.push([w.p,add(w.p,w.v,i===w.i?1.65:-1.65)])
 }
 let order=[...reached]
 return {rooms,walls:[...outer,...walls],front,order}
}
const pool={}
function templates(K,profile){
 if(K==='Tienda'&&profile==='Panadería')K='TiendaPan'
 if(pool[K])return pool[K]
 for(let u of K==='Tienda'?['Tienda']:K==='TiendaPan'?['Panadería']:S.uses)for(let f of source(u).floors)for(let r of f.rooms)if(r.kind===(K==='TiendaPan'?'Tienda':K)){
 let a=f.objects.filter(o=>o.room===r.id),roots=a.filter(o=>!o.parent&&o.rel==='suelo')
 let units=roots.filter(o=>!o.faces).map(root=>{
 let arr=[root,...roots.filter(t=>t.faces===root.id)]
 for(let t of arr)arr.push(...a.filter(o=>o.parent===t.id))
 let b=box(arr.flatMap(t=>t.poly));return {root,arr,b}
 })
 return pool[K]=units
 }
 return []
}
function guide6(a,b,q,avoid=null,margin=0){
 const usable=(p,t)=>clearance(p,q)>=t-.00001&&(!avoid||hypot(max(0,abs(avoid[0]-p[0])-1.06),max(0,abs(avoid[1]-p[1])-1.06))>=t)
 const pass=(u,v,t)=>{let n=Math.ceil(dist(u,v)/.35);for(let i=0;i<=n;i++){if(!usable(mix(u,v,i/(n||1)),t))return false}return true}
 if(pass(a,b,margin))return [a,b]
 for(let tolerance of margin?[margin,.45,.03]:[0]){
 let step=.54,Q=[[a,-1]],seen=new Set(['0,0'])
 if(!usable(a,tolerance)||!usable(b,tolerance))continue
 for(let i=0;i<Q.length;i++){
 let [p,prev]=Q[i]
 if(pass(p,b,tolerance)){
 let route=[b]
 for(let j=i;j>=0;j=Q[j][1])route.push(Q[j][0])
 route.reverse()
 let out=[a]
 for(let n=0;n<route.length-1;){let j=route.length-1;while(j>n+1&&!pass(route[n],route[j],tolerance))j--;out.push(route[j]);n=j}
 return out
 }
 for(let [x,z] of [[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,-1],[1,-1],[-1,1]]){
 let next=add(p,[x,z],step),key=round((next[0]-a[0])/step)+','+round((next[1]-a[1])/step)
 if(!seen.has(key)&&usable(next,tolerance)&&pass(p,next,tolerance)){seen.add(key);Q.push([next,i])}
 }
 }
 }
 return [a,b]
}
function generate(opts={}){

 let seed=opts.seed||'BRUMA',rand=rng(seed+'|v6'),parcel=opts.plot,spec=opts.spec
 let choose=rng(seed+'|programa'),use=parcel?profile(parcel.use,parcel.group):opts.use||S.uses[floor(choose()*S.uses.length)]
 let shape=parcel?'Catastro':!opts.shape||opts.shape==='Aleatoria'?shapes[1+floor(rand()*(shapes.length-1))]:opts.shape
 let world=parcel?parcel.foot:makeShape(shape,rand),bounds=box(world),origin=[bounds.l,parcel?.floor||0,bounds.z],q=world.map(([x,z])=>[x-origin[0],z-origin[2]])
 let levels=spec?.floors||Number(opts.levels)||1+floor(choose()*4),below=parcel?0:opts.below??floor(choose()*3)
 let pitch=spec?spec.wall/levels:7.85,clear=pitch-.5,areaM2=abs(area(q)),total=levels+below
 let plan=layout(q,min(14,max(1,floor(areaM2/120+.68))),rand)
 let M={schema:'Leviathan/V6',use,seed,variant:shape,units:'m',axes:'XZ locales en planta, Y relativa al acceso. Sumar originXYZ para el atlas.',originXYZ:origin,plotId:parcel?.id,originalUse:parcel?.use||use,footprintWorld:world,footprint:q,length:bounds.w,depth:bounds.d,area:areaM2,levels,below,clear,pitch,height:spec?.height??levels*pitch,roofReserve:spec?spec.height-spec.wall:0,player:{height:3.511,radius:.96,eye:2.06,camera:7},systems:S.services,floors:[],vertical:[],checks:{rooms:0,objects:0,details:0,entrances:0,branches:0,views:0,alerts:[],compact:[]},polygonal:true}
 let serial=0,checks=M.checks
 let candidates=new Map()
 for(let r of plan.rooms){
 let ps=[r.point]
 for(let j=1;j<290;j++){
 let p=[r.l+(j*.754877666%1)*r.w,r.t+(j*.56984029%1)*r.d]
 if(inside(p,r.polygon))ps.push(p)
 }
 candidates.set(r.i,ps.map(p=>({p,c:clearance(p,r.polygon)})).filter(t=>t.c>.27).sort((a,b)=>a.c-b.c))
 }
 let hub=plan.rooms[plan.order[0]]
 let service=hub.point
 let lift
 if(total>1){
 let list=candidates.get(hub.i).filter(t=>t.c>1.55).map(t=>({p:t.p,score:min(1.85,t.c)*5+min(4,...hub.access.map(([a,b])=>toSeg(t.p,b,hub.point)))*2+min(5,dist(t.p,plan.front.p))}))
 lift=list.sort((a,b)=>b.score-a.score)[0]?.p||hub.point
 }

 if(lift&&abs(hub.point[0]-lift[0])<2.09&&abs(hub.point[1]-lift[1])<2.09){
 let top=candidates.get(hub.i).slice().reverse().find(t=>t.c>=1.15&&(abs(t.p[0]-lift[0])>2.13||abs(t.p[1]-lift[1])>2.13))
 if(top)hub.point=service=top.p
 }
 for(let a of plan.rooms){
 a.guides=a.access.map(([p,v])=>{
 if(clearance(v,a.polygon)<.94){
 let t=candidates.get(a.i).filter(x=>x.c>1.05).sort((x,y)=>dist(x.p,p)-dist(y.p,p))[0];if(t)v=t.p
 }
 return [p,...guide6(v,a.point,a.polygon,a===hub?lift:null,.98)]
 })
 }
 for(let k=-below;k<levels;k++){
 const base=pitch*k,prefix='N'+k+'-',F={k,base,ceiling:base+clear,name:k<0?'Sótano '+(-k):k===0?'Planta baja':'Piso '+(k+1),rooms:[],objects:[],openings:[],walls:[],paths:[],routes:[],nodes:[],connections:[]}
 M.floors.push(F)
 let types=program(use,k,M.originalUse).slice()
 let order=plan.order.slice()
 // Los recintos privados se asignan primero a hojas del árbol de accesos.
 let available=order.slice(),mapping={}
 for(let j=0;j<order.length;j++)mapping[order[j]]=types[j%types.length]
 for(let i of order.slice(1))if(/Baño|Dormitorio|Vestidor|Máquinas/.test(mapping[i])&&plan.rooms[i].access.length>1){
 let alt=available.find(x=>x!==order[0]&&plan.rooms[x].access.length===1&&!/Baño|Dormitorio|Vestidor|Máquinas/.test(mapping[x]))
 if(alt!=null){[mapping[i],mapping[alt]]=[mapping[alt],mapping[i]];available=available.filter(x=>x!==alt)}
 }
 for(let a of plan.rooms){
 let ix=plan.order.indexOf(a.i),kind=mapping[a.i],id=prefix+'R'+(a.i+1)
 let r={id,kind,role:'habitación',polygon:a.polygon,w:a.w,d:a.d,x:a.point[0],z:a.point[1],area:abs(area(a.polygon)),clear,base,objects:[],doors:[],groups:[],entry:a.access[0][0],sgn:a.point[1]<0?-1:1,finish:{floor:/Baño|Cocina|Taller/.test(kind)?'cerámica':'madera',wall:'yeso'}}
 F.rooms.push(r)
 }
 for(let w of plan.walls){
 let L=dist(w.a,w.b),front=w===plan.front,isDoor=w.door&&(!front||k===0)
 let wall={a:w.a,b:w.b,thickness:w.skin?.26:.2,height:clear,openings:[],skin:!!w.skin,material:w.skin?'piedra':'yeso'}
 F.walls.push(wall)
 let gap=0,at=w.at
 if(isDoor)gap=min(4.128,2*min(at,L-at)-.12)
 if(front&&isDoor&&gap<2.38)gap=L
 if(!isDoor&&w.skin&&k>=0&&L>4.4){gap=min(4.6,L*.54);at=L/2}
 if(!gap)continue
 let ids=[F.rooms[w.i].id];if(w.j!=null)ids.push(F.rooms[w.j].id);else if(isDoor)ids.push('calle')
 let opening={id:prefix+'P'+(F.openings.length+1),kind:isDoor?front?'entrada':'corredera':'ventana',at,center:mix(w.a,w.b,at/L),axis:unit(sub(w.b,w.a)),width:gap,height:isDoor?5.246:2.56,sill:isDoor?0:2.15,connects:ids}
 wall.openings.push(opening.id);F.openings.push(opening)
 for(let r of F.rooms)if(ids.includes(r.id))r.doors.push(opening.id)
 if(isDoor)F.connections.push({a:ids[0],b:ids[1],via:opening.id})
 }
 for(let r of F.rooms){
 let a=plan.rooms[F.rooms.indexOf(r)],occupied=[],K=r.kind,point=a.point
 let paths=a.guides
 r.walk={radius:.96,routes:paths};F.paths.push(...paths)
 let wet=/Cocina|Baño|Máquinas|Taller|Obrador|Lavandería|Laboratorio/.test(K),temp=wet?23:21
 let outlet=point,source=a.access[0][1]
 r.climate={volumeM3:r.area*clear,targetC:temp,airC:R(temp+rand()*1.2-.6),humidityPct:round((wet?56:40)+rand()*10),supplyM3h:round(r.area*clear*1.2),extractM3h:round(r.area*clear*(wet?1.4:1.1)),source:[source[0],base+clear-.25,source[1]],outlet:[outlet[0],base+clear-.25,outlet[1]],daylight:k<0?0:round(45+rand()*35)}
 function push(o){
 o.Y=o.y+base;o.top=o.y+o.h;o.Ytop=o.Y+o.h;o.room=r.id
 F.objects.push(o);r.objects.push(o.id);checks.objects++;if(o.role==='detalle')checks.details++
 return o
 }
 function id(){return 'B'+(++serial)}
 function basic(name,p,w,d,h,y,ports=[],role='mueble',material='metal',shape='rectángulo',poly){
 let mat=S.materials[material],lamp=name==='Luminaria',age=round(rand()*54)
 return push({id:id(),x:p[0],z:p[1],w,d,h,y,name,role,shape,angle:0,poly:poly||S.poly(...p,w,d),ports,rel:role==='techo'?'techo':'suelo',parent:null,meta:{material,color:mat[0],ageYears:age,condition:age<3?'nuevo':age<22?'usado':'antiguo',wear:age/60,roughness:mat[2],reflectance:1-mat[2],temperatureC:r.climate.airC,brightness:lamp?.91:.05,lumens:lamp?1600:0,collision:role!=='techo',massKg:R(w*d*h*mat[1]*.008),body:'fijo',movable:false,breakable:false,pickup:false,powered:ports.includes('E'),state:lamp?'encendido':'reposo'}})
 }
 if(lift&&a===hub){
 let l=basic('Ascensor',lift,2.12,2.12,clear,0,['E'],'núcleo')
 occupied.push({p:lift,w:2.12,d:2.12})
 if(k<levels-1)M.vertical.push({type:'ascensor',from:r.id,to:'N'+(k+1)+'-R'+(a.i+1),object:l.id,path:[[...lift.slice(0,1),base,lift[1]],[lift[0],base+pitch,lift[1]]],deltaY:pitch})
 }
 let pts=candidates.get(a.i)
 function find(w,d){
 let rad=hypot(w,d)*.5
 for(let {p,c} of pts){
 if(c<rad+.17)continue
 if(occupied.some(t=>abs(t.p[0]-p[0])<(.25+(t.w+w)/2)&&abs(t.p[1]-p[1])<(.25+(t.d+d)/2)))continue
 if(paths.some(q=>q.some((u,j)=>j&&toSeg(p,q[j-1],u)<rad+1.01)))continue
 occupied.push({p,w,d});return p
 }
 }
 function placeKit(t){
 let b=t.b
 for(let f of [1,.84,.71]){
 let w=b.w*f,d=b.d*f,p=find(w,d);if(!p)continue
 let map=new Map(t.arr.map(o=>[o.id,id()])),transform=([x,z])=>[p[0]+(x-b.x)*f,p[1]+(z-b.z)*f]
 for(let o of t.arr){
 let [x,z]=transform([o.x,o.z]),obj={...o,id:map.get(o.id),x,z,w:o.w*f,d:o.d*f,poly:o.poly.map(transform),meta:{...o.meta,massKg:R(o.meta.massKg*f*f)},parent:map.get(o.parent)||null,faces:map.get(o.faces)}
 if(o.storage)obj.storage={...o.storage,interior:o.storage.interior.map(transform),children:o.storage.children.map(u=>map.get(u))}
 if(/Farmacia/.test(M.originalUse)&&['Bolso','Zapatos','Prenda doblada','Caja de regalo'].includes(obj.name))obj.name='Caja de farmacia'
 if(/Librería/.test(M.originalUse)&&['Bolso','Zapatos','Prenda doblada','Caja de regalo'].includes(obj.name))obj.name='Libro'
 push(obj)
 }
 r.groups.push({anchor:map.get(t.root.id),members:[...map.values()].slice(1)})
 return true
 }
 return false
 }
 let count=0
 function fixture(n,w,d,h,ports=[],mat='madera',y=0){
 let p=find(w,d);if(!p)return
 count++
 return basic(n,p,w,d,h,y,ports,'mueble',mat)
 }
 function top(a,n,w,d,h,material='metal',ports=[]){
 if(!a)return
 let item=basic(n,[a.x,a.z],w,d,h,a.top,ports,'detalle',material)
 item.parent=a.id;item.rel='sobre';item.meta.collision=false
 }
 if(K==='Auditorio'){
 let title=/Iglesia|Catedral/.test(M.originalUse)?'Altar':'Escenario'
 let focus=fixture(title,3.7,1.8,1.32)||fixture(title,1.72,1.12,1.52)||fixture(title,1.16,.84,1.52)
 top(focus,title==='Altar'?'Libro abierto':'Micrófono',.73,.48,.14,'papel')
 for(let j=0;j<min(14,r.area/19);j++){
 let bench=fixture('Banco de público',3.4,1,1.8)||fixture('Banco de público',1.62,.88,1.53)
 if(bench&&focus){bench.faces=focus.id;bench.seatY=.95}
 }
 let lectern=fixture('Atril',.82,.68,1.92);top(lectern,'Partitura',.57,.39,.07,'papel')
 }
 if(K==='Máquinas'&&/IA|datos|telecomunicaciones/.test(M.originalUse))for(let i=0;i<4;i++)fixture('Bastidor de servidores',1.42,1.8,3.7,['E','X'],'metal')
 if(K==='Máquinas'&&M.originalUse==='Torre del reloj')fixture('Mecanismo de reloj',2.7,2.7,3.4,['E'],'metal')
 if(K==='Aula'){
 let t=fixture('Pizarra móvil',3.7,.55,3.64,[],'metal')||fixture('Pizarra',1.61,.49,3.3,[],'metal')
 if(r.area<85){let d=fixture('Pupitre',1.8,1.11,1.51);top(d,'Cuaderno',.92,.55,.04,'papel')}
 }
 if(K==='Máquinas'&&r.area<100){
 let vent=/ventilación|oxígeno|Refrigeración/.test(M.originalUse)
 let v=fixture(vent?'Unidad de aire':'Bomba',1.38,1.41,2.88,vent?['I','X','E']:['AF','D','E'],'metal')
 top(v,'Panel de control',.79,.51,.22,'metal',['E'])
 }
 if(K==='Sala'&&r.area<118&&plan.rooms.length===1&&levels===1){
 let t=fixture('Encimera compacta',2.25,1.15,1.76,['E','AF','D'],'piedra')||fixture('Encimera compacta',1.35,1.03,1.76,['E','AF','D'],'piedra')
 top(t,'Tabla de corte',1.12,.85,.09,'madera')
 let d=fixture('Sofá cama',2.53,1.42,1.65,[],'textil')
 top(d,'Cojín',.78,.82,.29,'textil')
 }
 let kinds=[K]
 if(plan.rooms.length<4&&use==='Casa'&&k===0)kinds.push(...['Dormitorio','Cocina','Baño'].filter(t=>!F.rooms.some(z=>z.kind===t)))
 let sets=kinds.map(t=>templates(t,use).slice().sort((a,b)=>priority(a.root.name)-priority(b.root.name)))
 function priority(n){return /Sofá|Cama|Pupitre|Banco de |Mesa de |Máquinas|Lavamanos|Encimera|Escritorio|Mostrador|Expositor|Camilla|Librero/.test(n)?0:/Planta|Maceta|Cubo/.test(n)?3:1}
 for(let ii=0;ii<12;ii++)for(let set of sets){let t=set[ii];if(t&&count<max(3,r.area/11)&&placeKit(t))count++}
 if(K==='Cocina'||kinds.includes('Cocina')){
 if(!F.objects.some(o=>o.room===r.id&&o.name==='Fregadero'))fixture('Fregadero compacto',1.55,1.1,1.71,['AF','AC','D'],'metal')
 if(!F.objects.some(o=>o.room===r.id&&o.ports.includes('G')))fixture('Cocina compacta',1.58,1,1.82,['G','E'],'metal')
 }
 if(count<2&&r.area<100){
 let o=fixture(/Taller|Máquinas/.test(K)?'Estante de herramientas':'Repisa',1.35,.63,1.69,[],'madera')
 top(o,/Aula|Oficina|Estudio|Biblioteca/.test(K)?'Cuaderno':'Caja',.72,.41,.16,'papel')
 }
 if(!count){
 const name=({Dormitorio:'Cama compacta',Aula:'Pupitre',Baño:'Lavamanos',Taller:'Banco de trabajo',Biblioteca:'Librero',Café:'Barra',Consulta:'Camilla',Sala:'Sillón',Tienda:'Expositor',Máquinas:'Cuadro eléctrico'})[K]||'Mesa auxiliar'
 fixture(name,1.38,1.36,1.65,K==='Baño'?['AF','AC','D']:['E'])
 }
 if(!count){let v=pts.find(t=>t.c>.52&&(!lift||dist(t.p,lift)>2));if(v)basic('Panel de '+K.toLowerCase(),v.p,.45,.33,.62,4.25,['E'],'equipo')}
 let lamp=lift&&a===hub&&abs(point[0]-lift[0])<1.85&&abs(point[1]-lift[1])<1.36?pts.find(t=>t.c>.62&&dist(t.p,lift)>2.12)?.p||point:point
 basic('Luminaria',lamp,lamp===point?1.45:.76,.48,.19,clear-.22,['E'],'techo','vidrio')
 let supply=pts.find(t=>t.c>.66&&dist(t.p,lamp)>1.61&&(!lift||dist(t.p,lift)>2))?.p
 let exhaust=pts.slice().reverse().find(t=>t.c>.66&&dist(t.p,lamp)>1.61&&dist(t.p,supply||point)>1.2&&(!lift||dist(t.p,lift)>2))?.p
 if(supply&&exhaust){
 basic('Difusor',supply,.82,.54,.17,clear-.23,['I'],'techo')
 basic('Rejilla de extracción',exhaust,.82,.54,.17,clear-.23,['X'],'techo')
 r.climate.source=[supply[0],base+clear-.23,supply[1]];r.climate.outlet=[exhaust[0],base+clear-.23,exhaust[1]]
 }
 if(/Sala|Aula|Café|Dormitorio|Oficina/.test(K)&&a.best>3.5&&(!lift||dist(point,lift)>3.52)){
 let fan=basic('Ventilador de techo',point,2.45,2.45,.39,clear-.82,['E'],'techo','metal','aspas',Array.from({length:20},(_,i)=>add(point,[cos(i*PI/10),sin(i*PI/10)],i%5<2?1.2:.22)))
 }
 r.climate.estimatedElectricW=F.objects.filter(o=>o.room===r.id&&o.ports.includes('E')).reduce((n,o)=>n+(o.meta.lumens?round(o.meta.lumens/90):/Horno|Placa/.test(o.name)?690:35),0)
 r.climate.airflow=wet?'extracción prioritaria':'aporte prioritario'
 r.climate.flowVector=r.climate.outlet.map((v,i)=>v-r.climate.source[i])
 let pivot=point,angles=[]
 let objects=F.objects.filter(o=>o.room===r.id&&o.meta.collision)
 let free=7
 for(let arm of [7,5,3,1.8]){
 for(let angle=0;angle<360;angle+=6){
 let d=[sin(angle*PI/180),cos(angle*PI/180)],ok=true
 for(let s=.2;s<=arm+.001;s+=.4){
 let p=add(pivot,d,s*.95)
 if(clearance(p,a.polygon)<.22||objects.some(o=>o.y<2.3+s*.32&&o.top>1.82+s*.32&&abs(o.x-p[0])<o.w/2+.2&&abs(o.z-p[1])<o.d/2+.2)){ok=false;break}
 }
 if(ok)angles.push(angle)
 }
 if(angles.length){free=arm;break}
 }
 r.camera={pivot:[pivot[0],2.06,pivot[1]],arm:angles.length?free:0,yawDegrees:angles,pitch:.32}
 checks.rooms++;checks.entrances++;if(angles.length&&free===7)checks.views++;else checks.compact.push(r.id)
 }

 const pathsTo=new Map([[hub.i,[hub.point]]])
 for(let w of plan.order.slice(1)){
 let t=plan.walls.find(a=>a.door&&!a.skin&&(a.i===w&&pathsTo.has(a.j)||a.j===w&&pathsTo.has(a.i)))
 let prev=t.i===w?t.j:t.i
 let across=i=>plan.rooms[i].guides.find(q=>q[0]===t.p)
 pathsTo.set(w,[...pathsTo.get(prev),...across(prev).slice(0,-1).reverse(),...across(w).slice(1)])
 }
 for(let [key,v] of Object.entries(S.services)){
 let y=base+(key==='D'?-.21:clear+.05+.046*Object.keys(S.services).indexOf(key)),n=prefix+key,rev=key==='D'||key==='X',xyz=[service[0],y,service[1]],loads=F.objects.filter(o=>o.ports.includes(key))
 let node={id:n,key,xyz,terminals:loads.map(o=>o.id),flow:loads.length?'activo':'reserva cerrada',direction:rev?'retorno':'suministro'}
 F.nodes.push(node)
 if(k<levels-1)M.vertical.push({type:'montante',service:key,from:n,to:'N'+(k+1)+'-'+key,path:[xyz,[xyz[0],y+pitch,xyz[2]]]})
 function route(label,ps,terminal){
 if(rev)ps.reverse()
 F.routes.push({key,label,link:n,terminal,points:ps,length:R(ps.slice(1).reduce((a,b,i)=>a+hypot(...b.map((v,j)=>v-ps[i][j])),0)),radius:/I|X/.test(key)?.125:.065})
 }
 if(!k)route('acometida',[[plan.front.p[0],y,plan.front.p[1]],xyz],'exterior')
 for(let o of loads){
 let i=F.rooms.findIndex(r=>r.id===o.room),p=pathsTo.get(i).map(([x,z])=>[x,y,z])
 let r=plan.rooms[i]
 if(r.polygon.some((v,j,q)=>cross(sub(v,q[(j+q.length-1)%q.length]),sub(q[(j+1)%q.length],v))*Math.sign(area(q))<-.0001)){
 let path=guide6(r.point,[o.x,o.z],r.polygon)
 for(let [x,z] of path.slice(1,-1))p.push([x,y,z])
 }
 p.push([o.x,y,o.z],[o.x,o.Y+min(.2,o.h/2),o.z]);route('ramal',p,o.id);checks.branches++
 }
 }
 }
 return M
}
return {generate,shapes,box,area,inside,clearance,center,layout,profile,templates}
})()


export {Fit6};
