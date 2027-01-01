// Both the module worker and the file:// inspector execute the same recipes.
(()=>{
const U=.043, {sin,cos,atan2,round,hypot,max,min}=Math;
const designs=globalThis.V7Plans,patterns=globalThis.V7Patterns,hotels=globalThis.V7Hotels;
const names=Object.keys(patterns),abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const openPlan=new Set(['parking','market','shop','books']);
const clear=(kind,k)=>openPlan.has(kind)||kind==='hotel'&&k>0;
const rebuild=(kind,k)=>clear(kind,k)||kind==='police';
const service=/^(Ascensor|Luminaria|Difusor|Rejilla de extracción|Ventilador de techo)$/;
const mm=x=>round(x/U);
const panels={health:'Urgencias',police:'Comisaría',campus:'Claustro',books:'Lectura',public:'Recepción',hotel:'Recepción',parking:'Parking',shop:'Ventas',market:'Ventas',rescue:'Bomberos',works:'Fábrica',depot:'Fábrica',glass:'Claustro',lab:'Urgencias',culture:'Lectura',stage:'Recepción'};
const palette={
 health:['d8e5dd','8cc4ca','effff4','426073'],campus:['9b4633','d99d65','fbda99','425969'],
 police:['254060','517498','ecd390','223343'],parking:['68747b','969d98','eaae42','394653'],
 hotel:['5d3741','c68963','f7ce8c','38455a'],books:['27594e','82604b','dbb76c','333d48'],
 market:['506350','98a570','ebbd7e','426266'],works:['67594e','879495','cb952d','465464'],
 rescue:['8d362c','c65a40','fff2cf','39414b'],lab:['455c73','84acbd','f0eadd','364a63'],
 glass:['427263','94bda3','f6d99a','446d65'],depot:['644e46','83908f','f1b260','364c5d']
};
function unpack(s){
 const out=[];
 for(let i=0;i<s.length;i+=6){
  const [n,a,b,c,d,r]=[...s.slice(i,i+6)].map(ch=>abc.indexOf(ch));
  out.push([names[n],(a*64+b-1024)*2*U,(c*64+d-2048)*2*U,r*Math.PI/32]);
 }
 return out;
}
function theme(id,base){
 const style=designs[id]?.[0],p=palette[style];
 if(!p)return base;
 const delta=Array.from(id).reduce((a,c)=>a*17+c.charCodeAt(0),0)%25-12;
 return p.map(c=>c.match(/../g).map(s=>min(255,max(0,parseInt(s,16)+delta)).toString(16).padStart(2,'0')).join(''));
}
function guest(id,k){
 const [walls,rooms]=hotels[id];
 return rooms.map((poly,i)=>{
  const [x,z]=poly[0],a=atan2(poly[1][1]-z,poly[1][0]-x);
  return {poly,a,x:x+cos(a)*2.52-sin(a)*2.5,z:z+sin(a)*2.52+cos(a)*2.5,num:String(100*k+i+1)};
 });
}
function arrangement(id,k,use,clearance){
 const [style,,...floors]=designs[id],rows=[];
 function add(name,x,z,a=0,y=0,bind=null){
  const [w,h,d]=patterns[name],t={name,x:mm(x)*U,z:mm(z)*U,a,y:mm(y)*U,w:w*U,h:name==='Pilar'?clearance:h*U,d:d*U,bind};
  rows.push(t);return t
 }
 const items=unpack(floors[k]);
 if(style==='hotel'){
   if(k)for(const {x,z,a} of guest(id,k)){
    add('Cama de hotel',x,z,a);
    add('Mesilla de viaje',x+cos(a)*2.15+sin(a),z+sin(a)*2.15-cos(a),a);
   }
   const lift=unpack(floors[0]).find(t=>t[0]==='Ascensor de huéspedes')||['Ascensor de huéspedes',10.18,-15.78,0];
   if(!items.some(t=>t[0]===lift[0]))items.push(lift);
 }
 for(const [name,x,z,a] of items){
   const t=add(name,x,z,a);
   if(['market','shop'].includes(style)&&!['Caja registradora','Atención al cliente','Almacén','Banco de vestíbulo','Vestuario de personal','Despacho de gerencia','Probador','Atrio'].includes(name)){
     // Stock is a separate set of movable bodies, sold at the same counter as the original items.
     t.stock=true;
     for(const dx of [-.68,.68])add('Surtido',x+dx*cos(a),z+dx*sin(a),a,t.h,t);
   }
 }
 return rows
}
function architecture(m){
 const id=m.plotId,style=designs[id]?.[0];if(!style)return m;
 m.architecture=style;
 for(const f of m.floors){
  const k=f.k,rows=arrangement(id,k,m.originalUse,m.clear);
  if(clear(style,k)){
   f.walls=f.walls.filter(w=>w.skin);
   f.openings=f.openings.filter(o=>o.kind!=='corredera');
   const edges=new Set(f.openings.map(o=>o.id));
   f.connections=f.connections.filter(c=>edges.has(c.via));
   for(const r of f.rooms)r.doors=r.doors.filter(x=>edges.has(x));
  }
  if(rebuild(style,k)){
   f.objects=f.objects.filter(o=>service.test(o.name));
   const ids=new Set(f.objects.map(o=>o.id));
   for(const r of f.rooms)r.objects=r.objects.filter(x=>ids.has(x));
  }
  if(style==='hotel'&&k){
   const core=f.rooms[0];core.kind='Pasillo de huéspedes';core.polygon=m.footprint;
   const guests=guest(id,k);
   for(const o of f.objects)o.room=core.id;
   core.objects=f.objects.map(o=>o.id);
   f.rooms=[core,...guests.map(({num,poly,x,z},i)=>({...core,id:'suite'+num,kind:'Habitación '+num,polygon:poly,x,z,objects:[],doors:[]}))];
   let index=0;
   for(const [a,b,door] of hotels[id][0]){
    const w={a,b,skin:false,height:m.clear,thickness:.2,openings:[],material:'yeso'};
    f.walls.push(w);
    if(!door)continue;
    const length=hypot(b[0]-a[0],b[1]-a[1]),axis=b.map((n,j)=>(n-a[j])/length),via='H'+guests[index].num;
    const other=f.rooms[++index],center=a.map((n,j)=>(n+b[j])/2);
    f.openings.push({id:via,kind:'corredera',center,axis,at:length/2,width:4.128,sill:0,height:5.246,connects:[core.id,other.id]});
    w.openings.push(via);core.doors.push(via);other.doors.push(via);f.connections.push({a:core.id,b:other.id,via});
   }
  }else if(rebuild(style,k)){
   const sections={market:['Cajas','Frutas y verduras','Carnicería','Panadería','Refrigerados','Atención'],shop:['Escaparate','Venta','Atención','Almacén de personal'],parking:['Control de acceso','Plazas'],books:['Préstamos','Lectura','Estanterías'],police:['Denuncias','Conferencias','Custodia','Jefatura']};
   f.rooms.forEach((r,i)=>r.kind=sections[style][i%sections[style].length]);
  }
  for(const [i,t] of rows.entries()){
   const room=f.rooms.find(r=>point(t.x,t.z,r.polygon)&&r!==f.rooms[0])||f.rooms[0];
   const {x,y,z,w,h,d,a,bind,name}=t,uid=t.uid='fit-'+k+'-'+i;
   const item={id:uid,name:bind?m.originalUse.replace(/^Tienda de /,''):name,room:room.id,x,y,z,w,h,d,angle:a,assembly:true,stock:t.stock,
     Y:f.base+y,top:y+h,Ytop:f.base+y+h,parent:bind?.uid,rel:bind?'sobre':'suelo',role:bind?'detalle':'mueble',ports:[],
     meta:{material:'metal',color:'#936340',body:'fijo',massKg:bind?.42:128,breakable:true,collision:false,movable:false,pickup:!!bind}};
   f.objects.push(item);room.objects.push(uid);
  }
 }
 m.checks.objects=m.floors.reduce((a,f)=>a+f.objects.length,0);
 m.checks.rooms=m.floors.reduce((a,f)=>a+f.rooms.length,0);
 return m
}
function point(x,z,q){
 let hit=false;
 for(let i=0,j=q.length-1;i<q.length;j=i++){
  const [a,b]=q[i],[c,d]=q[j];
  if(b>z!==d>z&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit;
 }
 return hit
}
function stamp(name,x,z,a=0,y=0,w,h,d){
 const dims=patterns[name];
 return [mm(x),mm(z),a,0,0,[[name,0,mm(y),0,w??dims[0],h??dims[1],d??dims[2]]]]
}
function suites(id,k,clearance){
 const top=mm(clearance),out=[];
 let index=0;
   for(const [a,b,door] of hotels[id][0]){
  const angle=atan2(b[1]-a[1],b[0]-a[0]),L=mm(hypot(b[0]-a[0],b[1]-a[1]));
  const o=[];
  if(door){
   for(const t of [-1,1])o.push(['stucco',t*(L+96)/4,0,0,(L-96)/2,top,5]);
   o.push(['stucco',0,122,0,96,top-122,5],['wood',0,122,0,101,5,8]);
   const num=String(100*k+(++index));
   o.push(['wood',0,130,4,34,14,3]);
   for(let n=0;n<num.length;n++)o.push(['Dígito '+num[n],(n-1)*9,132,6,6,10,1]);
  }else o.push(['stucco',0,0,0,L,top,5]);
  out.push([mm((a[0]+b[0])/2),mm((a[1]+b[1])/2),angle,2,0,o]);
 }
 return out
}
function dress(p,r,lib){
 const [id,use]=p,plan=designs[id];
 if(!plan||r.urban)return r;
 const [style,yard]=plan,[P,fronts,extra,layers,labels]=r;
 r.urban=true;
 const [x,z,a]=p[10],panel=panels[style];
 if(panel){
   // Keep the original sign, but replace domestic eaves and pots on public buildings.
   const over=stamp(panel,x-1.24*sin(a),z+1.24*cos(a),a,5.38);
   over[3]=3;extra.push(over);
 }
 for(const [k,layer] of layers.entries()){
   let [walls,furniture]=layer;
   if(clear(style,k))layer[0]=walls=walls.filter(w=>w[3]===1);
   if(rebuild(style,k)){
    for(const g of furniture)g[5]=g[5].filter(([key])=>service.test(key.replace(/^obj:/,'')));
   }
   const rows=arrangement(id,k,use,p[12]);
   if(rebuild(style,k))labels[k]=[];
   if(!furniture.length)furniture.push([0,0,0,0,0,[]]);
   for(const t of rows){
    const {name,x,z,a,w,h,d,y,bind}=t;
    const merch=use==='Supermercado'?({'Frutería':'fruit','Pan de horno':'loaf0','Fríos':'bottle'}[bind?.name]):p[14];
    const key=bind&&merch&&lib[merch]?merch:name;
    // Each fitting has its own local orientation. All of them are visible, not storage.
    furniture[0][5].push([key,mm(x),mm(y),mm(z),mm(w),mm(h),mm(d),null,a]);
    if(!bind&&name!=='Cama de hotel'&&name!=='Mesilla de viaje')labels[k].push([name,mm(x),mm(z)]);
   }
   if(style==='hotel'&&k){
    walls.push(...suites(id,k,p[12]));
    for(const t of guest(id,k))labels[k].push(['Habitación '+t.num,mm(t.x),mm(t.z)]);
   }
   if(style==='health'){
    for(const g of furniture)for(const o of g[5])if(o[0]==='obj:Camilla'){
     o[0]='Cama clínica';o[5]=64;
    }
   }
   if(!panel){
    if(style==='home'&&k===0&&!yard){
     for(const [X,Z,angle,tag,base,parts] of walls){
      const win=parts.find(o=>o[0].startsWith('window'));
      if(tag===1&&win&&!parts.some(o=>o[0].startsWith('flor')))
       extra.push([X,Z,angle,3,base,[['Balconera',win[1],win[2]-21,14,min(78,win[4]),22,16]]]);
     }
    }
    continue;
   }
   let shutter=false;
   for(const [X,Z,angle,tag,base,parts] of walls){
    if(tag!==1)continue;
    const door=parts.some(t=>t[0]==='door');
    const full=parts.filter(t=>/^(wall|stucco)$/.test(t[0])&&t[2]===0);
    if(!full.length)continue;
    const L=2*max(...full.map(t=>Math.abs(t[1])+t[4]/2));
    if(L<39)continue;
    const H=mm(p[11]);
    const trim=[['stone',0,H-12,8,L,10,13],['beam',0,H-18,7,L,4,12]];
    if(!door&&L>132&&!k&&!shutter&&['police','rescue','parking'].includes(style)){
     trim.push(['Persiana de garaje',0,0,13,min(190,L-4),120,13]);shutter=true;
    }else if(!door&&['health','lab','glass','public','campus','hotel'].includes(style)){
     // Glass spandrels on opaque piers only. Never cover an operable sash.
     for(const [,i,,r,w,h] of full)if(w>34&&h>125)
       trim.push(['Galería de cristal',i,32,7,w-7,min(114,h-47),9]);
    }
    if(style==='parking'||style==='works'||style==='depot'){
     for(let y=45;y<110;y+=12)trim.push(['iron',0,y,9,L,4,5]);
    }
    if(!['shop','market'].includes(style))for(let j=parts.length-1;j>=0;j--)
     if(/^(flor|awning)/.test(parts[j][0]))parts.splice(j,1);
    extra.push([X,Z,angle,3,base,trim]);
   }
 }
 for(const [name,u,v,b] of unpack(yard))extra.push(stamp(name,u,v,b));
 return r
}
globalThis.V7Urban={architecture,dress,theme,panels,unpack};
})();
