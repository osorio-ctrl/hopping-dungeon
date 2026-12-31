
'use strict'
const Studio=(()=>{
const {sin,cos,PI,abs,floor,ceil,round,min,max,hypot}=Math
const R=v=>round(v*1000)/1000
const uses=['Casa','Hotel','Cafetería','Panadería','Tienda','Oficinas','Escuela','Clínica','Biblioteca','Taller']
const catalogs={
 Casa:[['Sala','Comedor','Cocina','Estudio','Dormitorio','Baño'],['Dormitorio','Vestidor','Baño','Estudio','Dormitorio','Lavandería'],['Jardín interior','Dormitorio']],
 Hotel:[['Recepción','Comedor','Cocina','Sala','Baño','Lavandería'],['Dormitorio','Dormitorio','Baño','Dormitorio','Dormitorio','Baño'],['Sala','Vestidor']],
 Cafetería:[['Café','Barra','Cocina','Comedor','Baño','Despensa'],['Café','Comedor','Cocina','Oficina','Baño','Despensa'],['Café','Comedor']],
 Panadería:[['Tienda','Barra','Obrador','Café','Baño','Despensa'],['Comedor','Cocina','Obrador','Oficina','Baño','Despensa'],['Comedor','Depósito']],
 Tienda:[['Tienda','Exposición','Caja','Probadores','Baño','Depósito'],['Tienda','Exposición','Caja','Oficina','Baño','Depósito'],['Tienda','Taller']],
 Oficinas:[['Recepción','Oficina','Reunión','Archivo','Cocina','Baño'],['Oficina','Oficina','Reunión','Archivo','Cocina','Baño'],['Estudio','Sala']],
 Escuela:[['Recepción','Aula','Biblioteca','Comedor','Cocina','Baño'],['Aula','Aula','Biblioteca','Estudio','Laboratorio','Baño'],['Aula','Reunión']],
 Clínica:[['Recepción','Consulta','Consulta','Espera','Laboratorio','Baño'],['Espera','Consulta','Consulta','Oficina','Laboratorio','Baño'],['Consulta','Archivo']],
 Biblioteca:[['Recepción','Biblioteca','Estudio','Lectura','Archivo','Baño'],['Lectura','Biblioteca','Estudio','Aula','Archivo','Baño'],['Biblioteca','Lectura']],
 Taller:[['Recepción','Taller','Depósito','Oficina','Baño','Máquinas'],['Estudio','Taller','Taller','Oficina','Baño','Depósito'],['Taller','Archivo']]
}
const materials={
 madera:['#ba8758',640,.68],metal:['#819099',7800,.28],cerámica:['#ede8d9',2200,.21],vidrio:['#83c8cc',2500,.08],textil:['#82a39a',180,.92],cuero:['#a4583d',860,.53],papel:['#d6c39b',760,.9],plástico:['#cc9e65',1050,.43],vegetal:['#57865a',350,.88],piedra:['#b1aaa1',2650,.78],cera:['#e6c981',960,.49],alimento:['#d58b43',700,.74],agua:['#6babc5',1000,.06],yeso:['#f0ebe1',940,.88],goma:['#464c4d',1000,.73]}
const services={AF:['Agua fría','#2082c4'],AC:['Agua caliente','#d65344'],G:['Gas','#cd8315'],E:['Electricidad','#7755bd'],D:['Desagüe','#795340'],I:['Impulsión','#158c82'],X:['Extracción','#c65790']}
function poly(x,z,w,d){return [[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]].map(p=>p.map(R))}
function outline(shape,x,z,w,d,rot=0){
 let a=rot*PI/180,c=cos(a),s=sin(a),u=abs(s)>.5?d:w,v=abs(s)>.5?w:d
 let points=['círculo','cilindro','óvalo'].includes(shape)?Array.from({length:20},(_,i)=>[cos(i*PI/10),sin(i*PI/10)]):
 shape==='aspas'?Array.from({length:20},(_,i)=>{let r=i%5===1||i%5===2?1:.21;return [cos(i*PI/10)*r,sin(i*PI/10)*r]}):
 shape==='hoja'?[[-1,-.48],[.9,-.46],[1,0],[.3,.95],[-.12,.95],[-.12,.4],[-1,.4]]:
 shape==='L'?[[-1,-1],[1,-1],[1,1],[.26,1],[.26,.03],[-1,.03]]:
 shape==='cruz'?[[-1,-.33],[-.33,-.33],[-.33,-1],[.33,-1],[.33,-.33],[1,-.33],[1,.33],[.33,.33],[.33,1],[-.33,1],[-.33,.33],[-1,.33]]:
 shape==='ochava'?[[-.8,-1],[.8,-1],[1,-.8],[1,.8],[.8,1],[-.8,1],[-1,.8],[-1,-.8]]:[[-1,-1],[1,-1],[1,1],[-1,1]]
 return points.map(([i,j])=>[R(x+(i*u*c-j*v*s)/2),R(z+(j*v*c+i*u*s)/2)])
}
function rng(seed){let h=2166136261;for(let c of String(seed))h=Math.imul(h^c.charCodeAt(),16777619);return ()=>{h=(h+0x6D2B79F5)|0;let t=Math.imul(h^h>>>15,1|h);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296}}
function generate(opts={}){
 const seed=String(opts.seed||'LON-504'),rand=rng(seed),pick=a=>a[floor(rand()*a.length)],j=(a,b)=>R(a+rand()*(b-a)),integer=(a,b)=>floor(j(a,b+.999))
 const mainRand=rng(seed+'|programa'),choose=a=>a[floor(mainRand()*a.length)]; const use=uses.includes(opts.use)?opts.use:choose(uses),levels=min(12,max(1,Number(opts.levels)||choose([1,1,2,2,3,4]))),below=opts.below==null?choose([0,0,1,1,2]):max(0,min(4,+opts.below))
 const variant=opts.shape||'Libre',N=rand()<.51?3:4,half=2.65,side=rand()<.5?-1:1
 const clear=pick([6.8,7.1,7.4,7.8]),pitch=R(clear+1.05),age=pick([1,3,9,22,48,81]),T=j(8,27)
 let cols=[],end=0
 let dep=pick([16,17,18,19]),align=variant==='Rectángulo'
 for(let k=0;k<N;k++){
 let w=j(16.8,20.2),d=[0,1].map(b=>align?dep:variant==='Patio'&&k===1&&b===0?15.4:variant==='Patio'?j(20,22):j(15.4,20.3))
 if(variant==='Libre'&&k>0&&seed!=='')for(let b=0;b<2;b++)if(rng(seed+'|fachada|'+k+'|'+b)()<.27)d[b]=cols[k-1].d[b];cols.push({x:end,w,d});end=R(end+w)
 }
 const core=12.9,L=R(end+core),Z=align?dep+half:7.75
 let edge=(s,b)=>{
 let a=[]
 for(let k=0;k<N;k++){
 let {x,w,d}=cols[k],z=R(s*(half+d[b]))
 if(a.length&&abs(a.at(-1)[1]-z)<.0005)a.pop();else a.push([x,z]);a.push([R(x+w),z])
 }
 a.push([end,s*Z],[L,s*Z]);return a
 }
 const shell=align?[[0,-Z],[L,-Z],[L,Z],[0,Z]]:[...edge(-1,0),...edge(1,1).reverse()]
 const model={schema:'Leviathan/interiores-1',seed,use,levels,below,variant,units:'m',axes:'X este, Y altura, Z sur. Centro XZ y base Y. Ángulo horario desde +Z en planta.',ground:0,player:{height:3.511,radius:.96,camera:7,eye:2.06},weather:{outsideC:T},ageYears:age,clear,pitch,footprint:shell,columns:cols,coreX:end,length:L,facade:Z,halfHall:half,systems:services,floors:[],vertical:[],checks:{},rules:{slab:.45,plenum:.6,wall:.3,door:3.4,headroom:4.8,scope:'Reserva procedural de juego. Sin obra, cálculo hidráulico ni simulación de gases.'}}
 let serial=0
 for(let k=-below;k<levels;k++){
 let base=R(k*pitch),F={k,base,ceiling:R(base+clear),name:k<0?'Sótano '+(-k):k===0?'Planta baja':'Piso '+(k+1),rooms:[],objects:[],walls:[],openings:[],paths:[],routes:[],nodes:[],connections:[]}
 model.floors.push(F)
 let plan=k<0?['Depósito','Archivo','Máquinas',use==='Casa'||use==='Hotel'?'Lavandería':'Taller','Despensa','Baño']:catalogs[use][k?1:0].slice()
 let rows=[plan.slice(0,3),plan.slice(3)]
 if(N===4)rows.forEach((r,i)=>r.push(k<0?pick(['Depósito','Archivo']):catalogs[use][2][i]))
 if(k===0&&use==='Casa'&&rand()>.48)rows[1][0]=pick(['Lavandería','Dormitorio','Biblioteca'])
 if(side===1)rows.reverse()
 function room(kind,x,z,w,d,sgn=1,role='habitación'){
 let id='N'+k+'-R'+(F.rooms.length+1),target=/Máquinas|Depósito|Archivo|Despensa/.test(kind)?18:/Baño|Vestidor/.test(kind)?23:21
 let r={id,kind,role,x:R(x),z:R(z),w:R(w),d:R(d),sgn,area:R((w-.3)*(d-.3)),polygon:poly(x,z,w,d),clear,base,climate:{targetC:target,airC:j(target-.8,target+.9),humidityPct:integer(39,58),daylight:k<0?0:integer(38,83)},objects:[],doors:[]}
 F.rooms.push(r);return r
 }
 let hall=room('Distribuidor',end/2,0,end,half*2,1,'circulación'),hub=room('Núcleo',end+core/2,0,core,2*Z,1,'comunicación vertical')
 function wall(a,b,open=[],skin=false){
 let out={a:a.map(R),b:b.map(R),thickness:skin?.38:.3,material:skin?'piedra':'yeso',height:clear,openings:[]}
 F.walls.push(out)
 for(let spec of open){
 let [at,w,kind,ids,sill=0,height=4.8]=spec
 let len=hypot(b[0]-a[0],b[1]-a[1]),p=[R(a[0]+(b[0]-a[0])*at/len),R(a[1]+(b[1]-a[1])*at/len)]
 let o={id:'N'+k+'-P'+(F.openings.length+1),kind,center:p,width:w,axis:a[0]===b[0]?'z':'x',sill,height,at:R(at),connects:ids}
 out.openings.push(o.id);F.openings.push(o)
 for(let r of F.rooms)if(ids.includes(r.id))r.doors.push(o.id)
 if(ids.length===2)F.connections.push({a:ids[0],b:ids[1],via:o.id})
 }
 }
 wall([0,-half],[0,half],k===0?[[half,3.9,'entrada',['calle',hall.id]]]:k>0?[[half,3.5,'ventana',[hall.id],1.4,3.5]]:[],true)
 wall([end,-half],[end,half],[[half,4.2,'paso',[hall.id,hub.id]]])
 F.paths.push([[0,0],[end+1.85,0]])
 for(let [b,list] of rows.entries()){
 let s=b?1:-1,prior=null
 for(let [c,kind] of list.entries()){
 let {x,w,d}=cols[c],D=d[b],outer=R(s*(half+D)),r=room(kind,x+w/2,s*(half+D/2),w,D,s)
 let mid=x+w/2,doorX=mid
 r.doorX=R(doorX);r.entry=[R(doorX),s*half];r.bay=c
 wall([x,s*half],[x+w,s*half],[[doorX-x,3.4,'corredera',[hall.id,r.id]]])
 let win=(c===0?[[D*.61,4.6,'ventana',[r.id],2.3,3.1]]:[])
 if(c===0)wall([0,s*half],[0,outer],k<0?[]:win,true)
 else{
 let shared=min(D,prior.d)
 let pair=prior.kind+'|'+kind,join=['Sala|Comedor','Comedor|Cocina','Barra|Cocina','Barra|Obrador','Dormitorio|Vestidor','Cocina|Obrador','Café|Barra','Tienda|Barra'].includes(pair)
 wall([x,s*half],[x,s*(half+shared)],join?[[2.65,3.1,'paso',[prior.id,r.id]]]:[])
 if(abs(D-prior.d)>.005)wall([x,s*(half+shared)],[x,s*(half+max(D,prior.d))],[],true)
 }
 let high=/Baño|Vestidor|Aula|Archivo|Depósito/.test(kind)
 wall([x,outer],[x+w,outer],k<0?[]:[.21,.79].map(f=>[w*f,w*.22,'ventana',[r.id],high?4.3:2.55,high?1.55:2.85]),true)
 if(c===N-1&&abs(Z-outer*s)>.001)wall([end,s*Z],[end,outer],[],true)
 F.paths.push([[R(mid),0],[R(mid),R(s*(half+3.9))]])
 prior=r
 }
 wall([end,s*half],[end,s*Z]);wall([end,s*Z],[L,s*Z],[],true)
 }
 wall([L,-Z],[L,Z],k<0?[]:[[Z-3.4,4.5,'ventana',[hub.id],2.7,2.7]],true)
 const dict=new Map()
 function place(r,name,x,z,w,d,h,y=0,mat='madera',shape='rectángulo',extra={}){
 let {parent=null,role='mueble',ports=[],angle=0,rel='suelo',fixed=false,...more}=extra
 let id='O'+String(++serial).padStart(5,'0'),M=materials[mat],wear=min(1,(age/85)*j(.18,1)),lamp=/Lámpara|Luminaria|Aplique/.test(name),micro=role==='detalle'
 let obj={id,room:r.id,name,role,x:R(x),z:R(z),w:R(w),d:R(d),h:R(h),y:R(y),Y:R(base+y),top:R(y+h),Ytop:R(base+y+h),angle,shape,poly:outline(shape,x,z,w,d,angle),
 parent:parent?.id||null,rel,ports,meta:{material:mat,color:M[0],roughness:M[2],wear:R(wear),condition:wear<.095?'nuevo':wear<.42?'usado':'antiguo',ageYears:round(age*j(.25,1)),collision:!micro&&role!=='marca',body:fixed?'fijo':micro?'dinámico':'cinemático',movable:!fixed,pickup:micro&&!fixed,breakable:['vidrio','cerámica','madera'].includes(mat),massKg:R(w*d*h*M[1]*(micro?.18:.075)),temperatureC:/Horno|Placa de cocción/.test(name)?46:/Frigorífico/.test(name)?5:r.climate.airC,brightness:lamp?.86:.04,lumens:lamp?role==='techo'?1800:500:0,reflectance:R(1-M[2]),powered:ports.includes('E'),state:lamp?'encendido':'reposo'},...more}
 const scale=model.player.height/1.75
 let volume=w*d*h
 let fraction=/Cuchillo|Tenedor|Cuchara|Batidor/.test(name)?.018:/Vaso|Taza|Jarrón|Olla|Sartén/.test(name)?.04:micro?.18:.075
 obj.meta.massKg=R(max(.001,volume*M[1]*fraction/scale**3))
 obj.meta.volumeBoxM3=Number(volume.toFixed(6))
 if(/Cuchillo|Tenedor|Cuchara|Batidor/.test(name))obj.meta.massKg=name==='Cuchillo de chef'?.28:name==='Tenedor'?.056:.102
 if(/Espejo|Placa de estancia|Pizarra|Reloj|Lámina/.test(name))obj.meta.mount='pared'
 if(/Grifo|Esponja|Taza|Cuchillo|Sartén|Olla|Rodillo|Tomate/.test(name))obj.meta.group='preparación'
 if(/Grifo|Televisor|Monitor|Micrófono|Flexo|Lámpara|Impresora|Terminal/.test(name)&&parent){obj.meta.pickup=false;obj.meta.movable=false;obj.meta.body='fijo'}
 if(/Flexo/.test(name)){obj.meta.lumens=480;obj.meta.brightness=.7;obj.meta.state='encendido'}
 if(/Novela|Atlas|Cuaderno|Manual|Álbum/.test(name)&&more.spine)obj.meta.color=({'ocre':'#c99b55','azul':'#597a87','verde':'#7f956c','ocre rojo':'#ab6552'})[more.spine]
 F.objects.push(obj);r.objects.push(id);dict.set(id,obj);return obj
 }
 function furnish(r){
 const decor=rng(seed+'|detalle|'+r.id)
 const choice=a=>a[floor(decor()*a.length)]
 let W=r.w,D=r.d,S=r.sgn,X=r.x,Z=r.z-S*D/2,flip=rand()<.5?-1:1,K=r.kind,C=clear,work=/Cocina|Barra|Obrador/.test(K)
 let fx=u=>X+flip*u,fz=v=>Z+S*v
 function put(name,u,v,w,d,h,mat='madera',shape='rectángulo',ports=[],y=0,ext={}){
 return place(r,name,fx(u),fz(v),w,d,h,y,mat,shape,{ports,angle:S<0?180:0,fixed:ports.length>0,...ext})
 }
 function on(t,name,u,v,w,d,h,mat='cerámica',shape='rectángulo',ports=[],extra={}){
 return place(r,name,t.x+u*flip,t.z+v*S,w,d,h,t.top,mat,shape,{parent:t,rel:'sobre',role:'detalle',ports,angle:S<0?180:0,...extra})
 }
 function items(t,names,mat='papel'){
 let cell=t.w/names.length
 names.forEach((n,i)=>on(t,n,cell*(i+.5)-t.w/2,0,min(.49,cell*.7),min(.54,t.d*.68),j(.1,.35),mat))
 }
 function plant(u,v){
 let pot=put('Maceta',u,v,1.1,1.1,1.05,'cerámica','cilindro')
 on(pot,pick(['Helecho','Ficus','Palmera de salón']),0,0,.98,.98,j(1.2,2.45),'vegetal','aspas',[],{fixed:true})
 }
 function books(t,n=9){
 for(let i=0;i<n;i++)on(t,pick(['Novela','Atlas','Manual','Cuaderno','Álbum']),t.w*((i+.5)/n-.5),0,min(.19,t.w/n*.83),.49,j(.53,.85),'papel','rectángulo',[],{spine:pick(['ocre','azul','ocre rojo','verde'])})
 }
 function shelf(u,v,name='Librero'){
 let t=put(name,u,v,4,1.25,3.5,'madera','rectángulo',[],0,{fixed:true})
 if(name==='Librero')books(t,12);else items(t,['Caja','Estuche','Carpeta','Caja rotulada'])
 return t
 }
 function chair(u,v,angle=0,n='Silla'){
 return put(n,u,v,1.18,1.18,1.97,'madera','ochava',[],0,{angle:(S<0?180:0)+angle*flip,seatY:.91})
 }
 function desk(u,v,computer=true){
 let t=put('Escritorio',u,v,3.95,1.64,1.56)
 chair(u,v-1.62)
 if(computer){
 on(t,'Monitor',0,.39,1.6,.28,1.13,'plástico','rectángulo',['E'])
 on(t,'Teclado',0,-.4,1.12,.42,.075,'plástico')
 on(t,'Ratón',.98,-.4,.23,.32,.14,'plástico','óvalo')
 }else on(t,'Cuaderno abierto',0,0,1.3,.78,.06,'papel')
 on(t,'Portalápices',-1.36,.32,.33,.33,.44,'metal','cilindro')
 on(t,'Flexo',1.46,.32,.42,.42,1,'metal','cilindro',['E'])
 return t
 }
 function meal(u,v,n=4,kind='Mesa de comedor'){
 let t=put(kind,u,v,n===4?4.7:6.25,2.55,1.54,'madera',choice(['ochava','rectángulo']))
 for(let s of [-1,1])for(let b=0;b<n/2;b++){
 let x=(b-(n/2-1)/2)*1.87
 chair(u+x,v+s*2.17,s>0?180:0)
 if(K==='Reunión'){
 on(t,'Bloc de notas',x,s*.71,.96,.75,.085,'papel')
 on(t,'Bolígrafo',x+.61,s*.72,.08,.47,.08,'metal')
 on(t,'Vaso de agua',x-.71,s*.36,.25,.25,.39,'vidrio','cilindro')
 continue
 }
 on(t,'Plato',x,s*.78,.65,.65,.075,'cerámica','cilindro')
 on(t,'Cuchillo de mesa',x+.5,s*.78,.09,.51,.04,'metal','hoja')
 on(t,'Tenedor',x-.48,s*.78,.085,.45,.04,'metal')
 on(t,'Vaso',x+.36,s*.32,.24,.24,.39,'vidrio','cilindro')
 }
 if(K==='Reunión')on(t,'Micrófono de conferencia',0,0,.58,.46,.16,'metal','cilindro',['E'])
 else on(t,'Jarrón',0,0,.39,.39,.68,'cerámica','cilindro')
 return t
 }
 function wash(u,v){
 let t=put('Lavamanos',u,v,2.4,1.6,1.74,'cerámica','ochava',['AF','AC','D'])
 on(t,'Grifo',0,.55,.26,.28,.58,'metal','cilindro')
 on(t,'Jabón',.87,.12,.3,.23,.35,'plástico','óvalo')
 put('Espejo',u,D-.31,2.45,.12,2.23,'vidrio','rectángulo',[],2.22,{rel:'muro',fixed:true})
 }
 function lounge(){
 let sofa=put('Sofá',0,D-1.68,6.3,2.15,2.08,'textil','ochava',[],0,{seatY:.92})
 for(let s of [-1,1])on(sofa,'Cojín',s*2.1,0,1.02,.89,.35,'textil','ochava')
 let t=put('Mesa baja',0,D-5.48,4.1,1.86,.94,'madera',choice(['óvalo','ochava','rectángulo']))
 items(t,['Libro','Revista','Mando a distancia'])
 for(let s of [-1,1])put('Butaca',s*4.8,D-5.2,2.36,2.25,2.2,'cuero','ochava',[],0,{angle:s*90*flip})
 plant(W/2-1.4,D-1.8)
 }

 if(K==='Sala'||K==='Espera'){
 lounge()
 if(K==='Sala'){
 let t=put('Mueble audiovisual',-W/2+1.12,6.62,1.44,4.85,1.18)
 on(t,'Televisor',0,0,.31,4,2.2,'plástico','rectángulo',['E'])
 shelf(-5.2,D-1.05)
 }else{
 for(let j=0;j<3;j++)chair(-W/2+1.45,5.28+j*1.53,90,'Silla de espera')
 put('Dispensador de agua',W/2-1.32,5.9,1.32,1.3,2.6,'plástico','ochava',['AF','E'])
 }
 }else if(K==='Dormitorio'){
 let bed=put(pick(['Cama doble','Cama matrimonial']),0,D-2.84,4.3,4.95,1.19,'textil','rectángulo',[],0,{head:'fachada'})
 for(let s of [-1,1]){
 on(bed,'Almohada',s*.95,1.48,1.72,.94,.31,'textil','ochava')
 let t=put('Mesilla',s*3.49,D-1.36,1.95,1.55,1.37)
 on(t,'Lámpara de noche',.34,.25,.62,.62,1.22,'cerámica','cilindro',['E'])
 on(t,s<0?'Despertador':'Libro',-.53,-.18,.53,.57,.22,s<0?'metal':'papel')
 }
 on(bed,'Edredón',0,-.76,4,2.82,.18,'textil')
 put('Armario',-W/2+1.19,7.9,1.81,5.83,4.32,'madera','rectángulo',[],0,{fixed:true})
 desk(W/2-2.7,7.55,false);plant(W/2-1.28,D-1.41)
 }else if(K==='Comedor'||K==='Reunión'||K==='Café'){
 if(K==='Café'){
 for(let x of [-4.3,4.3])meal(x,D*.6)
 }else{
 meal(0,D*choice([.56,.57,.6]),K==='Reunión'?6:choice([4,6,6]),K==='Reunión'?'Mesa de reunión':'Mesa de comedor')
 let t=put(K==='Reunión'?'Consola':'Aparador',0,D-1.17,6.85,1.62,1.88)
 if(K==='Reunión')put('Pantalla de presentación',0,D-.33,5.8,.18,2.47,'plástico','rectángulo',['E'],2.43,{fixed:true,rel:'muro'})
 else{on(t,'Frutero',1.1,0,1,.91,.5,'cerámica','óvalo');on(t,'Jarra',-1.4,0,.46,.46,.8,'vidrio','cilindro')}
 }
 plant(-W/2+1.4,D-1.5);plant(W/2-1.4,D-1.45)
 }else if(work){
 let sink=put('Fregadero',-4.3,D-1.38,3.55,1.98,1.86,'metal','rectángulo',['AF','AC','D'])
 on(sink,'Grifo alto',0,.65,.3,.29,.87,'metal','cilindro')
 on(sink,'Esponja',1.2,.34,.41,.3,.15,'goma')
 let prep=put('Encimera',0,D-1.38,4.9,1.98,1.86,'piedra','rectángulo',[],0,{fixed:true})
 let board=on(prep,'Tabla de corte',-.84,0,2.11,1.22,.1,'madera','ochava')
 on(board,'Cuchillo de chef',-.3,.04,.25,.91,.055,'metal','hoja')
 on(board,'Tomate',.47,-.07,.36,.36,.32,'alimento','cilindro')
 on(prep,'Salero',1.82,.45,.24,.24,.35,'vidrio','cilindro')
 on(prep,'Aceitera',1.21,.4,.31,.31,.77,'vidrio','cilindro')
 let hob=put(K==='Barra'?'Cafetera profesional':K==='Obrador'?'Horno de pan':'Placa de cocción',4.3,D-1.38,3.55,1.98,K==='Obrador'?3.82:1.86,'metal','rectángulo',K==='Barra'?['E','AF','D']:['G','E'])
 if(K==='Cocina'){
 on(hob,'Olla',-.72,0,1.19,1.19,.84,'metal','cilindro')
 on(hob,'Sartén',.82,0,1.25,1.2,.25,'metal','cilindro')
 }
 put('Campana extractora',4.3,D-1.31,3.6,1.85,.68,'metal','rectángulo',['E','X'],4.77,{rel:'muro'})
 put('Frigorífico',-W/2+1.65,D-5.06,2.4,2.4,4.02,'metal','ochava',['E'])
 put('Cubo de residuos',-W/2+1.26,5.57,1.27,1.27,1.48,'plástico','cilindro')
 let rowDepth=K==='Barra'?.46:choice([.46,.49,.52]);let island=put(K==='Barra'?'Barra de servicio':K==='Obrador'?'Mesa de amasado':'Isla',0,D*rowDepth,6.98,2.18,1.86,'madera','ochava')
 if(K==='Obrador'){
 on(island,'Rodillo',-1,0,1.6,.33,.33,'madera')
 on(island,'Masa',1.4,.14,1.15,.88,.48,'alimento','óvalo')
 put('Amasadora',W/2-1.6,8,2,2,2.7,'metal','cilindro',['E'])
 }else{
 for(let x of [-2.25,0,2.25]){
 on(island,'Taza',x,0,.37,.37,.42,'cerámica','cilindro')
 if(K==='Barra')chair(x,D*.46-1.99,0,'Taburete')
 }
 }
 }else if(K==='Baño'||K==='Lavandería'){
 wash(0,D-1.4)
 if(K==='Baño'){
 let t=put('Inodoro',-W/2+2.54,D-2.12,1.68,2.78,1.69,'cerámica','óvalo',['AF','D'])
 put('Portarrollos',-W/2+.48,D-2.63,.45,.68,.5,'metal','cilindro',[],1.13,{fixed:true,rel:'muro'})
 put('Ducha',W/2-2.82,D-2.86,4.55,4.65,.16,'piedra','rectángulo',['AF','AC','D'])
 put('Rociador',W/2-2.82,D-1.25,.81,.81,.18,'metal','cilindro',['AC','AF'],4.65,{rel:'muro'})
 put('Toallero',W/2-.43,6.64,.28,2.35,.22,'metal','rectángulo',[],2.5,{rel:'muro',fixed:true})
 put('Armario de toallas',-W/2+1.18,6.62,1.76,3.68,3.5)
 }else{
 for(let x of [-4.86,4.86])put(x<0?'Lavadora':'Secadora',x,D-1.74,2.51,2.7,2.15,'metal','ochava',x<0?['E','AF','D']:['E','X'])
 let t=put('Mesa de doblado',4.58,7.42,4.42,2.32,1.8)
 items(t,['Toallas','Sábanas','Prendas'],'textil')
 put('Cesto de ropa',-5.7,7.5,1.86,1.86,1.65,'textil','cilindro')
 }
 }else if(K==='Aula'||K==='Lectura'){
 put(K==='Aula'?'Pizarra':'Panel de lectura',0,D-.4,7.9,.22,2.5,'metal','rectángulo',[],1.79,{rel:'muro',fixed:true})
 let rail=put('Repisa',0,D-.76,6.2,.47,.14,'madera','rectángulo',[],1.55,{rel:'muro',fixed:true})
 for(let n=0;n<4;n++)on(rail,n===3?'Borrador':'Rotulador',n*.87-1.4,0,.44,.16,.12,'plástico')
 for(let u of [-4.35,4.35])for(let v of [D-9.8,D-5.66]){
 let t=put('Pupitre doble',u,v,5.18,1.59,1.5)
 for(let j of [-1.25,1.25]){
 chair(u+j,v-1.46)
 on(t,'Cuaderno',j,0,1.03,.77,.045,'papel')
 on(t,'Lápiz',j+.72,-.08,.073,.46,.065,'madera')
 }
 }
 put('Atril docente',-4.64,D-2.19,2.34,1.35,2.05)
 }else if(K==='Estudio'||K==='Oficina'||K==='Consulta'){
 desk(-4.28,D-3.81)
 if(K==='Oficina'){desk(4.28,D-3.81);desk(-4.28,6.2);if(decor()<.6)desk(4.28,6.2);else{let t=put('Mesa auxiliar',4.28,6.2,3.2,1.88,1.52);on(t,'Impresora',0,0,1.86,1.35,1.06,'plástico','rectángulo',['E'])}shelf(0,D-1.08,'Archivador')}
 if(K==='Estudio'){shelf(3.36,D-1.14);shelf(-3.36,D-1.14);put('Sillón de lectura',4.3,7.3,2.8,2.64,2.09,'textil','ochava');plant(-6,5.6)}
 if(K==='Consulta'){
 wash(2.35,D-1.4)
 chair(-4.28,D-2.15,180,'Silla de visita')
 put('Camilla',W/2-2.64,D*.52,2.32,5.21,1.66,'cuero','ochava')
 let t=put('Carro de consulta',2.6,D*.52,1.5,2.05,1.73,'metal')
 items(t,['Guantes','Estuche'],'plástico')
 put('Biombo',4.6,3.37,5.11,.44,3.9,'textil')
 }
 }else if(K==='Recepción'){
 let t=put('Mostrador de recepción',0,D*.49,7.5,1.78,2.09,'madera','ochava')
 on(t,'Terminal',1.33,0,1.54,.68,.88,'plástico','rectángulo',['E'])
 on(t,'Timbre',-2,0,.38,.38,.29,'metal','cilindro')
 on(t,'Registro',-.64,0,.89,.7,.12,'papel')
 chair(1.2,D*.49+1.71,180)
 shelf(-3,D-1.02,'Casillero');shelf(3,D-1.02,'Archivo')
 plant(-W/2+1.34,5.88);plant(W/2-1.34,5.88)
 }else if(['Tienda','Exposición','Caja','Probadores'].includes(K)){
 for(let s of [-1,1]){
 let t=put(K==='Probadores'?'Perchero':'Expositor',s*5.3,D*.61,2.76,5.19,1.82,'madera','ochava')
 for(let i=0;i<4;i++)on(t,use==='Panadería'?pick(['Pan','Bollo','Hogaza']):pick(['Bolso','Zapatos','Prenda doblada','Caja de regalo']),0,i*1.14-1.72,1.22,.84,j(.35,.78),use==='Panadería'?'alimento':'textil','ochava')
 }
 if(K==='Probadores'){
 put('Espejo de cuerpo entero',0,D-.35,3.8,.18,4.54,'vidrio','rectángulo',[],.41,{fixed:true,rel:'muro'})
 put('Banco',0,D-3.1,3.73,1.23,.97)
 }else{
 let t=put(K==='Exposición'?'Vitrina':'Caja de venta',0,D-2,5,1.7,1.99,'madera')
 on(t,'Terminal de cobro',1,0,1.38,.75,.78,'plástico','rectángulo',['E'])
 on(t,'Lector',-.91,0,.41,.66,.24,'plástico','rectángulo',['E'])
 }
 }else if(K==='Taller'||K==='Laboratorio'){
 let lab=K==='Laboratorio'
 if(lab)wash(0,D-1.36)
 for(let u of [-4.63,4.63]){
 let t=put(lab?'Banco de laboratorio':'Banco de trabajo',u,D*.59,5.4,2.21,1.89,'metal','rectángulo',['E'])
 chair(u,D*.59-1.86,0,'Taburete')
 ;(lab?['Microscopio','Portaobjetos','Gradilla','Vaso de ensayo']:['Tornillo de banco','Llave','Martillo','Calibre']).forEach((n,i)=>on(t,n,i*1.2-1.84,.05,.94,1.21,i===0?1.2:.25,'metal','ochava'))
 shelf(u,D-1.15,lab?'Material de laboratorio':'Herramientas')
 }
 }else if(K==='Máquinas'){
 ;['Depósito de agua','Cuadro eléctrico','Unidad de aire','Bomba de achique'].forEach((n,i)=>put(n,i%2?4.48:-4.48,i<2?D-3.4:6.06,3.5,3.69,3.73,'metal',i%2?'rectángulo':'cilindro',[['AF'],['E'],['I','X','E'],['D','E']][i]))
 }else if(K==='Jardín interior'){
 for(let s of [-1,1])for(let n=0;n<3;n++)plant(s*5.3,n*3.4+5.4)
 put('Estanque',0,D-4.18,5.2,4.39,.76,'agua','óvalo',['AF','D'])
 }else{
 for(let u of [-4.6,4.6])for(let j=0;j<3;j++){
 let t=shelf(u,5.7+j*3.56,K==='Biblioteca'?'Librero':K==='Vestidor'?'Ropero':K==='Despensa'?'Alacena':K==='Archivo'?'Archivador':'Estantería')
 if(K==='Despensa')for(let n=0;n<3;n++)on(t,'Conserva',n-.95,.44,.33,.33,.5,'vidrio','cilindro')
 }
 }
 // Las instalaciones comunes se anclan a la arquitectura.
 let mount={fixed:true,rel:'muro',role:'equipo'}
 put('Placa de estancia',0,.25,2.14,.12,.6,'metal','ochava',[],5.22,{...mount,text:K})
 if(!/Máquinas|Depósito|Archivo/.test(K)){
 let a=choice(['Reloj','Lámina','Lámina','Espejo decorativo'])
 put(a,-5.03,.27,a==='Reloj'?1.36:2.89,.14,a==='Reloj'?1.36:1.86,a==='Lámina'?'papel':'vidrio','rectángulo',[],3.33,mount)
 }
 if(/Aula|Oficina|Consulta|Estudio|Máquinas|Recepción/.test(K))put('Papelera',-W/2+1.05,1.04,.86,.86,1.12,'plástico','cilindro')
 const compartments={
 'Frigorífico':[['Botella de leche','Tarro de yogur','Queso'], 'alimento'],
 'Armario de toallas':[['Toalla de baño','Paño','Albornoz'],'textil'],
 'Armario':[['Camisa','Abrigo','Jersey'],'textil'],
 'Encimera':[['Cuchara','Espátula','Cucharón','Batidor'],'metal'],
 'Mesilla':[['Carné','Carta','Fotografía'],'papel'],
 'Aparador':[['Platos de postre','Salsera','Cuenco'],'cerámica'],
 'Alacena':[['Harina','Arroz','Café'],'alimento'],
 'Ropero':[['Sombrero','Bufanda','Zapatos'],'textil'],
 'Archivador':[['Informe','Carpeta anual','Expediente'],'papel'],
 'Casillero':[['Llave','Llave de repuesto'],'metal'],
 'Herramientas':[['Alicates','Destornillador','Broca'],'metal']
 }
 for(let id of r.objects.slice()){
 let a=dict.get(id),p=compartments[a.name]
 if(!p)continue
 let [names,mat]=p
 let along=a.w>a.d,count=names.length,step=(along?a.w:a.d)*.85/count
 let y=R(a.y+a.h*.52)
 a.storage={shelfY:y,interior:poly(a.x,a.z,a.w*.93,a.d*.93),children:[]}
 for(let [j,n] of names.entries()){
 let offset=step*(j-(count-1)*.5)
 let width=along?min(.68,step*.82):.57,depth=along?.66:min(step*.79,.69)
 let item=place(r,n,a.x+(along?offset:0),a.z+(along?0:offset),width,depth,mat==='papel'?.07:mat==='metal'?.12:.34,y,mat,/Botella|Tarro|Cuenco/.test(n)?'cilindro':'rectángulo',{parent:a,rel:'dentro',role:'detalle'})
 if(a.name==='Frigorífico')item.meta.temperatureC=5
 a.storage.children.push(item.id)
 }
 }
 put('Interruptor',2.38,.34,.35,.14,.48,'plástico','rectángulo',['E'],2.04,mount)
 put('Toma de corriente',-3.46,.34,.46,.14,.31,'plástico','rectángulo',['E'],.63,mount)
 let ceiling={rel:'techo',role:'techo',fixed:true}
 put('Detector de humo',3.3,2.88,.54,.54,.18,'plástico','cilindro',['E'],C-.2,ceiling)
 for(let s of [-1,1])put('Luminaria',s*4.4,D*.49,2.82,.48,.21,'vidrio','rectángulo',['E'],C-.24,ceiling)
 if(['Sala','Dormitorio','Café','Aula','Espera','Oficina','Comedor'].includes(K))put('Ventilador de techo',0,D*.57,3.72,3.72,.66,'metal','aspas',['E'],C-.86,ceiling)
 put('Difusor',-2.1,2.59,1.28,.68,.22,'metal','rectángulo',['I'],C-.24,ceiling)
 put('Rejilla de extracción',2.43,D-2.2,1.33,.67,.22,'metal','rectángulo',['X'],C-.24,ceiling)
 put('Sensor ambiental',-2.45,.34,.36,.14,.31,'plástico','rectángulo',['E'],2.65,mount)
 r.climate.airflow=/Baño|Cocina|Obrador|Lavandería|Laboratorio/.test(K)?'extracción prioritaria':'aporte prioritario'
 r.climate.flowVector=[R(flip*4.53),0,R(S*(D-4.79))]
 }
 for(let r of F.rooms.slice(2)){
 furnish(r)
 let objects=r.objects.map(id=>dict.get(id))
 r.finish={floor:/Baño|Cocina|Lavandería|Laboratorio/.test(r.kind)?'cerámica':/Taller|Máquinas|Depósito/.test(r.kind)?'piedra':'madera',wall:'yeso',ceiling:'yeso'}
 r.groups=[]
 let anchors=objects.filter(o=>!o.parent&&!o.rel.match(/techo|muro/))
 for(let a of anchors){
 let members=[],todo=[a.id]
 for(let id of todo)for(let child of objects)if(child.parent===id){todo.push(child.id);members.push(child.id)}
 if(members.length)r.groups.push({anchor:a.id,members,relation:'soporte y contenido'})
 }
 let tables=anchors.filter(o=>/Mesa|Pupitre|Escritorio|Barra de servicio|Banco de trabajo|Banco de laboratorio|Mostrador/.test(o.name))
 for(let chair of objects.filter(o=>/Silla|Taburete/.test(o.name))){
 let dist=o=>hypot(o.x-chair.x,o.z-chair.z)
 let table=tables.slice().sort((a,b)=>dist(a)-dist(b))[0]
 if(!table||dist(table)>4.4)continue
 chair.faces=table.id;chair.angle=chair.z<table.z?0:180
 chair.poly=outline(chair.shape,chair.x,chair.z,chair.w,chair.d,chair.angle)
 let group=r.groups.find(g=>g.anchor===table.id)
 if(group)(group.seating??=[]).push(chair.id)
 }
 let anchorsByName=names=>names.map(n=>objects.find(o=>o.name===n)?.id).filter(Boolean)
 let recipe=anchorsByName(['Frigorífico','Fregadero','Encimera','Placa de cocción','Horno de pan','Cafetera profesional'])
 if(recipe.length>=3)r.groups.push({anchor:recipe[0],members:recipe.slice(1),relation:'conservar, lavar, preparar y cocinar o servir'})
 }


 const stairX=end+3.45,span=6.26,steps=ceil(pitch/.72),rise=pitch/(2*steps)
 hub.landing={x:R(end+1.76),z:0,radius:1.48}
 if(k<levels-1){
 let treads=[]
 for(let f=0;f<2;f++)for(let t=0;t<steps;t++){
 let x=R(stairX+span*(f?1-(t+.5)/steps:(t+.5)/steps)),z=f?-1.67:-4.52
 treads.push({x,z,y:R((steps*f+t+1)*rise),w:R(span/steps),d:2.62,flight:f})
 }
 F.stairs={treads,rise:R(rise),going:R(span/steps),landing:[R(stairX+span+1.45),R(pitch/2),-3.1],void:poly(stairX+span/2+1.33,-3.1,span+3.02,5.8)}
 model.vertical.push({type:'escalera',from:hub.id,to:'N'+(k+1)+'-R2',width:2.62,treads:steps*2,deltaY:pitch})
 }
 if(levels+below>1){
 place(hub,'Ascensor',end+5.6,4.2,4,4.4,clear,0,'metal','rectángulo',{fixed:true,role:'núcleo',ports:['E'],opening:'oeste'})
 if(k<levels-1)model.vertical.push({type:'ascensor',from:hub.id,to:'N'+(k+1)+'-R2',deltaY:pitch})
 }
 place(hub,'Patinillo técnico',end+10.48,4.48,3.92,3.62,clear,0,'metal','rectángulo',{role:'núcleo',fixed:true})
 if(levels+below===1){
 place(hub,'Banco del rellano',end+6.15,-5.45,4.3,1.45,1.04,0,'madera','rectángulo',{fixed:true})
 }
 if(align)for(let s of [-1,1])place(hub,'Armario de mantenimiento',end+7,s*(Z-2.15),8,2.7,3.8,0,'metal','rectángulo',{fixed:true})
 for(let col of cols)place(hall,'Luminaria',col.x+col.w/2,0,2.51,.51,.28,clear-.3,'vidrio','rectángulo',{role:'techo',rel:'techo',fixed:true,ports:['E']})
 place(hub,'Luminaria de rellano',end+1.98,0,1.46,.48,.21,clear-.22,'vidrio','rectángulo',{role:'techo',fixed:true,rel:'techo',ports:['E']})
 for(let r of F.rooms){
 let o=r.objects.map(id=>dict.get(id)),c=r.climate,wet=c.airflow==='extracción prioritaria',vol=R(r.area*clear)
 let lights=o.filter(p=>p.meta.lumens>0),baseLoad=lights.reduce((a,p)=>a+p.meta.lumens/90,0)
 let load=R(baseLoad+o.filter(p=>p.meta.powered&&!p.meta.lumens).reduce((a,p)=>a+(/Horno|Placa|Amasadora/.test(p.name)?690:/Monitor|Televisor|Frigorífico/.test(p.name)?75:9),0))
 let diff=o.find(p=>p.name==='Difusor'),ex=o.find(p=>p.name==='Rejilla de extracción')
 let flow=diff?round(vol*(wet?1.55:1.05)):0
 let occ=/Aula|Café|Comedor|Reunión/.test(r.kind)?o.filter(a=>a.name==='Silla').length:/Dormitorio|Sala|Consulta/.test(r.kind)?2:r.role==='habitación'?1:0
 let exchange=R((T-c.targetC)*vol*(k<0?.012:.036)),gain=R(load+occ*90+exchange)
 Object.assign(c,{volumeM3:vol,supplyM3h:flow,extractM3h:flow?round(flow*(wet?1.12:.96)):0,assumedOccupants:occ,estimatedElectricW:load,lumens:lights.reduce((a,p)=>a+p.meta.lumens,0),externalGainW:exchange,internalGainW:R(load+occ*90),controlW:-gain,model:'Balance de referencia para juego, regulación ideal con variación de consigna'})
 if(diff){c.source=[diff.x,diff.Y,diff.z];c.outlet=[ex.x,ex.Y,ex.z]}
 }
 F.balance={supplyM3h:F.rooms.reduce((a,r)=>a+r.climate.supplyM3h,0),extractM3h:F.rooms.reduce((a,r)=>a+r.climate.extractM3h,0),estimatedElectricW:R(F.rooms.reduce((a,r)=>a+r.climate.estimatedElectricW,0))}
 F.balance.transferM3h=F.balance.extractM3h-F.balance.supplyM3h
 for(let [i,key] of Object.keys(services).entries()){
 let ht=key==='D'?-.32:key==='E'?clear+.48:key==='AF'?clear+.21:key==='AC'?clear+.3:key==='G'?clear+.4:clear+.14
 let offset=(i-3)*.59,x0=R(end+9.05+i*.47),z0=4.2,id='N'+k+'-'+key
 let loads=F.objects.filter(p=>p.ports.includes(key)),rev=key==='D'||key==='X',p0=[x0,R(base+ht),z0]
 let node={id,key,xyz:p0,direction:rev?'retorno':'suministro',terminals:loads.map(p=>p.id),flow:loads.length?'activo':'reserva',purpose:key==='G'&&!loads.length?'previsión cerrada':services[key][0]}
 if(key==='D'&&k<0)node.liftPump=F.objects.find(o=>o.name==='Bomba de achique')?.id
 if(key==='I'||key==='X')node.m3h=key==='I'?F.balance.supplyM3h:F.balance.extractM3h
 F.nodes.push(node)
 if(k<levels-1)model.vertical.push({type:'montante',service:key,from:id,to:'N'+(k+1)+'-'+key,path:[p0,[x0,R(p0[1]+pitch),z0]],flow:rev?'hacia colector':'desde acometida'})
 function route(label,points,link,terminal){
 let ps=points.filter((p,i)=>!i||p.some((v,j)=>v!==points[i-1][j]))
 if(rev)ps.reverse()
 F.routes.push({key,label,link,terminal,points:ps.map(q=>q.map(R)),length:R(ps.slice(1).reduce((l,p,j)=>l+hypot(...p.map((v,a)=>v-ps[j][a])),0)),radius:key==='I'||key==='X'?.18:key==='E'?.035:.085})
 }
 if(k===0)route('acometida',[[L+3,p0[1],z0],p0],id,key==='D'?'colector exterior':key==='X'?'expulsión exterior':key==='G'?'llave de reserva':'conexión exterior')
 if(!loads.length)continue
 let left=min(...loads.map(o=>o.x)),Y=p0[1]
 route('troncal',[p0,[x0,Y,offset],[min(x0,left),Y,offset]],id,null)
 for(let o of loads){
 let point=[o.x,R(o.Y+min(.24,o.h*.5)),o.z]
 route('ramal',[[o.x,Y,offset],[o.x,Y,o.z],point],id,o.id)
 }
 }
 // Inventario de conexiones funcionales. Cada ruta es una polilínea en coordenadas mundiales.
 }
 for(let [key,info] of Object.entries(services)){
 let ids=model.floors.flatMap(f=>f.nodes.filter(n=>n.key===key)).filter(n=>n.terminals.length).map(n=>n.id)
 let inlet=model.floors.find(f=>!f.k).routes.find(a=>a.key===key&&a.label==='acometida')
 inlet.state=ids.length?'activo':'reserva cerrada'
 if(key==='G'&&ids.length)inlet.terminal='entrada de gas'
 for(let riser of model.vertical.filter(v=>v.service===key)){
 let from=model.floors.find(f=>f.nodes.some(n=>n.id===riser.from)).k,forward=(from>=0)!==['D','X'].includes(key)
 riser.flowFrom=forward?riser.from:riser.to;riser.flowTo=forward?riser.to:riser.from
 }
 }
 model.checks=inspect(model)
 return model
}
function inspect(M){
 let out={rooms:0,objects:0,details:0,branches:0,entrances:0,views:0,alerts:[]}
 for(let F of M.floors){
 let lookup=new Map(F.objects.map(o=>[o.id,o])),connected=new Set([F.rooms[0].id])
 for(let id of connected)for(let p of F.connections)if(p.a===id||p.b===id)connected.add(p.a===id?p.b:p.a)
 for(let o of F.objects){
 out.objects++
 if(o.role==='detalle')out.details++
 if(o.top>M.clear+.001||o.y<-.001)out.alerts.push(['altura',o.id])
 if(o.parent){
 let a=lookup.get(o.parent)
 if(!a||abs(o.y-(o.rel==='dentro'?a.storage.shelfY:a.top))>.003||o.rel==='dentro'&&o.top>a.top||abs(o.x-a.x)+o.w/2>a.w/2+.004||abs(o.z-a.z)+o.d/2>a.d/2+.004)out.alerts.push(['soporte',o.id,o.name])
 }
 for(let key of o.ports){
 if(!F.routes.some(a=>a.key===key&&a.terminal===o.id))out.alerts.push(['red',o.id])
 out.branches++
 }
 }
 for(let r of F.rooms){
 if(!connected.has(r.id))out.alerts.push(['acceso',r.id])
 if(r.role!=='habitación')continue
 out.rooms++
 let objects=r.objects.map(id=>lookup.get(id))
 for(let [i,o] of objects.entries()){
 if(abs(o.x-r.x)+o.w/2>r.w/2+.01||abs(o.z-r.z)+o.d/2>r.d/2+.01)out.alerts.push(['límite',r.id,o.id])
 for(let j=0;j<i;j++){
 let t=objects[j]
 if(o.parent===t.id&&o.rel==='dentro')continue
 if(o.y<t.top-.012&&t.y<o.top-.012&&abs(o.x-t.x)<(o.w+t.w)/2-.015&&abs(o.z-t.z)<(o.d+t.d)/2-.015)out.alerts.push(['solape',r.kind,o.id,o.name,t.name])
 }
 }
 let barriers=objects.filter(o=>o.y<3.55&&o.meta.collision)
 function safe(x,z,radius){
 return abs(x-r.x)<r.w/2-.15-radius&&abs(z-r.z)<r.d/2-.15-radius&&!barriers.some(o=>hypot(max(0,abs(x-o.x)-o.w/2),max(0,abs(z-o.z)-o.d/2))<radius)
 }
 let pivot=[r.x,2.06,R(r.entry[1]+r.sgn*2.1)]
 // Celdas transitables para un disco de 0,96 m. Conservar trayectos a tres destinos por sala.
 let step=.5,queue=[[0,0,-1]],seen=new Set(['0:0'])
 for(let q=0;q<queue.length;q++){
 let [i,j]=queue[q]
 for(let [u,v] of [[i,j+1],[i-1,j],[i+1,j],[i,j-1]]){
 let id=u+':'+v
 if(seen.has(id))continue
 seen.add(id)
 if(safe(r.x+u*step,pivot[2]+r.sgn*v*step,.98))queue.push([u,v,q])
 }
 }
 let routes=[]
 for(let target of [0,-1,1]){
 let best=0,cost=Infinity
 queue.forEach(([x,z],i)=>{let d=(x*step-target*r.w*.33)**2+(z*step+2.1-r.d*(target?.69:.83))**2;if(d<cost){cost=d;best=i}})
 let route=[]
 for(let i=best;i>=0;i=queue[i][2])route.push([R(r.x+queue[i][0]*step),R(pivot[2]+r.sgn*queue[i][1]*step)])
 route.push(r.entry)
 routes.push(route.reverse().filter((p,i,a)=>!i||i===a.length-1||(p[0]!==a[i-1][0])!==(p[0]!==a[i+1][0])))
 }
 r.walk={cell:step,radius:.98,reachableM2:queue.length*step*step,routes}
 if(queue.length<80)out.alerts.push(['paso',r.id])
 if([1.28,1.6,2.1,2.68,3.2].every(d=>safe(r.x,r.entry[1]+r.sgn*d,.96)))out.entrances++
 else out.alerts.push(['entrada',r.id])
 let views=[]
 for(let i=-90;i<=90;i+=3){
 let a=i*PI/180,dx=sin(a)*cos(.32),dz=r.sgn*cos(a)*cos(.32),dy=sin(.32),ok=true
 for(let s=.2;s<=7.01;s+=.2){
 let x=pivot[0]+dx*s,z=pivot[2]+dz*s,y=pivot[1]+dy*s
 if(abs(x-r.x)>r.w/2-.43||abs(z-r.z)>r.d/2-.43||objects.some(o=>y>o.y-.23&&y<o.top+.23&&abs(x-o.x)<o.w/2+.24&&abs(z-o.z)<o.d/2+.24)){ok=false;break}
 }
 if(ok)views.push(i)
 }
 r.camera={pivot,relativeTo:'eje de puerta hacia fachada',arm:7,pitch:.32,yawDegrees:views}
 if(views.length)out.views++;else out.alerts.push(['cámara',r.id])
 }
 }
 return out
}
return {generate,services,uses,materials,poly,inspect}
})()



export {Studio};
