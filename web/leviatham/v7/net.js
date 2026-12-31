
const Network=(()=>{
const {sin,cos,hypot,floor,max,min,ceil,PI,abs}=Math
const dist=(a,b)=>hypot(...a.map((x,i)=>b[i]-x))
function index(infra,atlas,extra){
 const list=[]
 function add(id,kind,name,axis,w,ref={}){list.push({id,kind,name,axis,w,ref})}
 for(let s of infra.stations){
 let line=infra.lines.find(l=>l.ids.includes(s.id)),p=s.platform,q=line.parts.find(p=>p.u===s.id||p.v===s.id)
 let vec=(q.u===s.id?q.q:q.q.slice().reverse()).find(t=>hypot(t[0]-p[0],t[2]-p[2])>1)||[p[0]+1,0,p[2]]
 let d=hypot(vec[0]-p[0],vec[2]-p[2]),at=t=>[p[0]+(vec[0]-p[0])*t/d,p[1],p[2]+(vec[2]-p[2])*t/d]
 add('EST-'+String(s.id+1).padStart(2,'0'),'Estación',s.name,[at(-42),p,at(42)],22,{lines:infra.lines.filter(l=>l.ids.includes(s.id)).map(l=>l.name),access:s.access,platform:p,lot:s.lot,walks:s.walks})
 }
 infra.lines.forEach((l,i)=>l.parts.forEach((p,k)=>add('M'+(i+1)+'-'+(k+1),'Metro',l.name+' · '+infra.stations[p.u].name+' — '+infra.stations[p.v].name,p.q,15,{from:p.u,to:p.v})))
 atlas.net.routes.filter(t=>t.kind===3).forEach((t,i)=>add('SAN-'+(i+1),'Cloaca',t.name+' · '+t.mode+' '+(i+1),t.points,16,{mode:t.mode}))
 infra.bridges.forEach((b,i)=>add('P-'+(i+1),'Puente',b.name,b.points,b.width,{sag:b.sag,style:['piedra','celosía','suspendido','piedra'][i]}))
 infra.crossings.forEach((c,k)=>c.runs.forEach((r,i)=>add('L'+(k+1)+'-'+(i+1),'Puente',c.name+' · vano '+(i+1),r.points,r.width,{sag:r.sag,style:'suspendido',crossing:k})))
 for(let [k,axis] of [extra.arena.incoming,extra.arena.finish].entries())add('COR-'+(k+1),'Puente',k?'Punto vital':'Anfiteatro',axis,k?13:18,{style:'suspendido'})
 return list
}
const palette={piedra:'#967d69',ladrillo:'#aa6346',hierro:'#425e64',latón:'#ddaa57',señal:'#eec960',madera:'#975834',agua:'#388696',azulejo:'#b6cec3',luz:'#fff1b2',cobre:'#c78050',acero:'#829797',tela:'#a84943'}
function generate(rec,seed=0){
 let {axis,kind,w,ref}=rec,n=0,parts=[],L=0,segments=[],h=kind==='Cloaca'?10:kind==='Puente'?24:11
 for(let i=1;i<axis.length;i++){
 let a=axis[i-1],b=axis[i],l=dist(a,b);if(l<.01)continue
 let slope=(b[1]-a[1])/l,run=hypot(b[0]-a[0],b[2]-a[2])
 segments.push({a,b,s:L,end:L+l,l,slope,type:abs(slope)>.72?'ascensor':abs(slope)>.18?'escalinata':'paso',nx:run?-(b[2]-a[2])/run:0,nz:run?(b[0]-a[0])/run:1});L+=l
 }
 function at(s,z=0,y=0){
 let seg=segments.find(p=>s<=p.end)||segments.at(-1),t=(s-seg.s)/seg.l
 return seg.a.map((a,i)=>a+t*(seg.b[i]-a)+[z*seg.nx,y,z*seg.nz][i])
 }
 function put(name,s,z,y,a,b,c,mat,role='fijo',angle=0){
 let m={id:rec.id+'-'+(++n),name,s,z,y,w:a,d:b,h:c,mat,color:palette[mat],role,angle,world:at(s,z,y)}
 parts.push(m);return m
 }
 let span=kind==='Puente'?5:kind==='Estación'?6:10
 let mod=ceil(L/span),pitch=L/mod,side=seed%2===0?1:-1
 function repeat(fn){for(let i=0;i<mod;i++)fn((i+.5)*pitch,i)}
 let walkway=kind==='Cloaca'?-4*side:kind==='Estación'?3*side:kind==='Metro'?-4*side:0
 if(kind==='Puente'){
 repeat((s,i)=>{
 put('Tablero',s,0,-.65,pitch+.01,w,.65,'madera','piso')
 for(let r of [-1,1]){
 let z=r*(w/2-.25)
 put('Larguero',s,z,-1.22,pitch,.46,.62,'hierro')
 put('Balaustre',s,z,0,.21,.21,1.83,'hierro')
 put('Pasamanos',s,z,1.66,pitch,.28,.22,'latón')
 put('Guardarruedas',s,z,0,pitch,.45,.32,'piedra')
 put('Placa de unión',s,z,.33,.53,.28,.44,'hierro','detalle')
 for(let k of [-1,1])put('Remache',s+k*.15,z-r*.16,.5,.12,.07,.12,'latón','detalle')
 if(ref.style==='piedra'){
 let a=(s/(L/max(1,roundN(L/30))))%1
 put('Dovela de bóveda',s,z,-2-5*(2*a-1)**2,pitch+.04,.9,1.65,'piedra')
 if(i%6===0)put('Pila y tajamar',s,z,-11,2.1,1.5,10,'piedra')
 }else{
 let y=ref.style==='celosía'?5:3+9*(2*s/L-1)**2
 put('Péndola',s,z,1.73,.16,.16,y-1.59,'acero')
 put('Cordón de suspensión',s,z,y,pitch+.16,.4,.38,'hierro')
 if(i===0||i===mod-1){put('Pilastra de anclaje',s,z,-1,1.45,1.1,14,'piedra');put('Capitel',s,z,13,1.72,1.6,.53,'latón')}
 }
 if(i%4===0){put('Farola',s,z,0,.25,.25,4.8,'hierro');put('Linterna',s,z,4.7,.64,.54,.85,'luz')}
 }
 })
 }else{
 let wet=kind==='Cloaca',station=kind==='Estación',zz=side*(wet?1.4:station?-5:1.7)
 repeat((s,i)=>{
 put(wet?'Solera':'Losa',s,0,-.6,pitch+.01,w,.6,'piedra','piso')
 for(let r of [-1,1]){
 let z=r*(w/2-.2)
 put(wet?'Muro de colector':'Hastial',s,z,0,pitch+.02,.4,7,wet?'ladrillo':'azulejo','muro')
 put('Zócalo',s,z-r*.22,0,pitch,.19,.91,wet?'piedra':'hierro')
 put('Tubo de servicio',s,z-r*.43,4.38,pitch,.45,.46,wet?'cobre':'hierro')
 put('Abrazadera',s,z-r*.43,4.34,.22,.58,.55,'latón','detalle')
 put('Cornisa',s,z-r*.17,6.66,pitch,.71,.42,'piedra')
 for(let j=0;j<5;j++){
 let u=(j+.5)/5,step=w/10,a=6.92+(h-7)*(1-u*u)
 put('Bóveda',s,r*step*(j+.5),a,pitch+.04,step+.08,.47+(h-7)*u*.42,wet?'ladrillo':'piedra','bóveda')
 }
 }
 put('Luminaria',s,walkway,h-2.23,1.86,.59,.34,'luz')
 if(wet){
 put('Canal de estiaje',s,zz,.015,pitch,5.7,.08,'agua','canal')
 put('Bordillo de banqueta',s,-1.6*side,.04,pitch,.39,.4,'piedra')
 if(i%4===0){
 put('Reja de alivio',s,zz,.16,1.51,5.1,.18,'hierro')
 for(let j=0;j<7;j++)put('Barrote',s-.66+j*.22,zz,.35,.08,5.1,.09,'acero','detalle')
 put('Compuerta',s,6.35*side,0,.67,2.4,4.4,'hierro')
 put('Volante',s,5.12*side,2.51,.98,.22,.94,'latón')
 put('Placa de cota',s,-7.43*side,2.7,.93,.13,.53,'señal')
 }
 if(i%6===1){put('Pozo de inspección',s,5*side,6.5,3,3,10,'ladrillo');put('Extractor de olores',s,5*side,16.5,3.4,3.4,1.1,'hierro')}
 }else{
 for(let r of [-1,1])put('Carril',s,zz+r*1.08,.12,pitch,.19,.24,'acero')
 for(let j=0;j<6;j++)put('Traviesa',s+pitch*((j+.5)/6-.5),zz,.01,.34,3.51,.12,'madera')
 put('Drenaje longitudinal',s,zz+side*2,.01,pitch,.32,.1,'hierro')
 put('Banda táctil',s,zz+side*(station?2.62:-2.62),.04,pitch,.53,.08,'señal')
 if(i%3===0){put('Señal luminosa',s,-side*(w/2-.71),2,.73,.57,1.55,'hierro');put('Piloto',s,-side*(w/2-1.04),2.93,.29,.13,.29,'luz')}
 if(station){
 let wall=side*(w/2-1.57)
 if(i%4===0){put('Banco de andén',s,wall,0,3.7,1.4,1.54,'madera');put('Papelera',s+2.41,wall,0,.74,.7,1.15,'hierro','móvil')}
 if(i%4===2){put('Plano de línea',s,wall+side*.65,2.75,4,.22,2,'azulejo');put('Reloj de andén',s,wall,5.42,1.46,.31,1.46,'latón')}
 if(i===2||i===mod-3)put('Interfono',s,wall,0,.97,.95,2.95,'señal')
 }else if(i%6===1)put('Armario de señalización',s,6.35*side,0,1.6,1.26,3.6,'hierro')
 }
 })
 if(station){
 let z=side*8
 put('Ascensor accesible',42,z,0,4.6,4.5,6.5,'hierro')
 put('Vestíbulo superior',42,0,h+2,26,18,.66,'piedra','planta alta')
 for(let j=0;j<5;j++)put('Torno',42,-5+j*2.1,h+2.66,1.65,.45,1.72,'acero','planta alta')
 put('Taquilla',49,6,h+2.66,4,3,4,'madera','planta alta')
 put('Cuarto de control',34,6,h+2.66,6,4,4,'hierro','planta alta')
 put('Cartel de salidas',42,-4,h+6,5,.34,1.5,'señal','planta alta')
 }
 }
 for(let t of segments)if(t.type==='ascensor')put('Pozo vertical · '+Math.round(t.l)+' m',t.s+t.l/2,0,0,t.l,4,5,'acero','enlace')
 return {...rec,seed,L,h,walkway,segments,parts,at,units:'m',axes:'s progresiva del eje, z transversal, y sobre rasante. world en XYZ del atlas',walk:[0,walkway,L,walkway]}
}
function roundN(x){return Math.round(x)}
return {index,generate}
})()


export {Network};
