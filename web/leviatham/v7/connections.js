// Routes live in the same XYZ frame as the buildings. Keep vertical edges,
// intermediate bends, the exact bridge sag and coincident transfer points.
const {min,max,hypot,abs,floor}=Math;
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const key=p=>p.map(n=>Math.round(n*100)).join('/');
const bin=(x,z)=>floor(x/64)*1024+floor(z/64);
export const stopId=i=>'EST-'+String(i+1).padStart(2,'0');
export function connections({city,atlas,extra,infra,routes}){
 const nodes=new Map(),edges=[],bins=new Map(),roads=[],stops=[];
 function node(p,id,name,station){
  const k=key(p);
  if(!nodes.has(k)){
   const n={p,id,name,exits:[]},b=bin(p[0],p[2]);
   if(!bins.has(b))bins.set(b,[]);
   bins.get(b).push(n);nodes.set(k,n);
  }
  const n=nodes.get(k);
  if(id)Object.assign(n,{id,name});
  if(station!=null)n.station=station;
  return n;
 }
 function add(id,type,path,width,route){
  const a=node(path[0]),b=node(path.at(-1));
  if(a===b)return;
  const edge={id,type,path,width,route,a,b};
  edges.push(edge);
  a.exits.push({edge,to:b,reverse:false});
  b.exits.push({edge,to:a,reverse:true});
  return edge
 }
 for(const s of infra.stations){
  const top=node(s.entry,'acceso-'+s.id,s.name+' · calle');
  const platform=node(s.platform,stopId(s.id),s.name+' · andén',s.id);
  top.access=s.id;stops.push({top,platform,s});
  add('A-'+s.id,'Ascensor',s.access,4);
  for(const [j,path] of (s.walks||[]).entries()){
   roads.push({path,width:4,walk:true});
   const e=add('PEAT-'+s.id+'-'+j,'Andador',path,4);
   if(e)e.a.name??=s.name+' · sendero '+(j+1);
  }
 }
 for(const t of atlas.sites)node(t.at,'sitio-'+(t.id-1),t.title);
 for(const [j,o] of atlas.org.entries()){
  for(const [i,r] of o.rooms.entries())node(r.p,'org-'+j+'-'+i,o.name+' · '+r.name);
  for(const [i,p] of o.portals.entries())node(p,'portal-'+j+'-'+i,o.name+' · acceso '+(i+1));
  for(const [i,l] of o.links.entries())add('O-'+j+'-'+i,'Galería',l.points,5);
  const t=extra.towns.find(t=>t.organ===j);
  if(t){
   node(t.at,'barrio-'+(city.districts.length+extra.towns.indexOf(t)),t.name);
   const room=o.rooms.reduce((a,b)=>dist(t.at,a.p)<dist(t.at,b.p)?a:b);
   add('B-'+j,'Barrio',[room.p,t.at],5);
  }
 }
 for(const [i,r] of atlas.routes.entries()){
  const path=r.points.slice();
  const spans=infra.crossings.find(c=>c.i===i)?.runs||[];
  for(const run of [...spans].sort((a,b)=>b.j-a.j)){
   const j=path.findIndex(p=>dist(p,run.points[0])<.01);
   if(j>=0&&path[j+1]&&dist(path[j+1],run.points.at(-1))<.01)path.splice(j,2,...run.points);
  }
  add('S-'+i,r.type,path,5);
 }
 for(const [i,r] of atlas.entries.entries())add('E-'+i,'Acceso',r.points,6);
 for(const [i,t] of atlas.net.routes.entries())if(t.kind===1)add('G-'+i,t.name,t.points,5);
 for(const [i,t] of city.towns.entries()){
  const n=node(t.at,'barrio-'+t.district,t.name);
  n.cave=i;
  if(t.ref.p)add('C-'+i,'Bóveda',[t.at,t.ref.p],5);
 }
 for(const r of routes){
  if(r.kind==='Estación')continue;
  const e=add(r.id,r.kind,r.axis,r.w,r);
  if(!e)continue;
  if(r.kind==='Cloaca'||r.kind==='Puente'){
   e.a.name??=r.name+' · inicio';e.b.name??=r.name+' · final';
  }
 }
 // Transfer on the original pavements. Town and station reference points
 // are distinct even when they share the same plaza.
 for(const t of city.towns){
  const s=infra.stations[t.district];
  if(s&&dist(s.entry,t.at)<8)add('PL-'+s.id,'Plaza',[s.entry,t.at],4);
 }
 for(const [i,c] of infra.crossings.entries()){
  for(const [k,r] of c.runs.entries()){
   const a=c.guide[r.j-1],b=c.guide[r.j];
   if(dist(a,r.points[0])>.01)add('SUB-'+i+'-'+k,'Ascensor',[a,r.points[0]],4);
   if(dist(b,r.points.at(-1))>.01)add('BAJ-'+i+'-'+k,'Ascensor',[b,r.points.at(-1)],4)
  }
  // A climbing guide contains vertical links between the suspended decks.
  for(let j=1;j<c.guide.length;j++){
   const a=c.guide[j-1],b=c.guide[j];
   if(!c.runs.some(r=>dist(a,r.points[0])<.01&&dist(b,r.points.at(-1))<.01))
    add('V-'+i+'-'+j,'Escalada',[a,b],4);
  }
 }
 const arena=extra.arena;
 node(arena.at,'corazon','Arena del Latido');
 const landing=atlas.sites.reduce((a,b)=>dist(a.at,arena.incoming[0])<dist(b.at,arena.incoming[0])?a:b);
 add('COR-ENT','Escalada',[landing.at,arena.incoming[0]],4);
 add('COR-PASO','Anfiteatro',[arena.incoming.at(-1),arena.at],5);
 add('COR-SAL','Anfiteatro',[arena.at,arena.finish[0]],5);
 for(const [i,r] of city.roads.entries()){
  const t=add('R-'+i,'Calle',r.path,r.width);
  if(t){t.a.name??='Calle · '+(i+1);t.b.name??='Calle · '+(i+1)}
 }
 // Join the existing costal concourse to the four line entrances at its
 // own elevation. Sewer service lifts end at their original road heads.
 const coast=atlas.sites.find(t=>t.title==='Ciudad costal');
 if(coast)for(const s of infra.stations.filter(s=>s.environment==='costal')){
  add('CC-'+s.id,'Paseo costal',[coast.at,[s.entry[0],coast.at[1],coast.at[2]],s.entry],5);
 }
 for(const e of edges.slice()){
  if(e.type!=='Cloaca'||e.route.ref.mode!=='acceso')continue;
  const top=e.a.p[1]>e.b.p[1]?e.a:e.b;
  const s=infra.stations.reduce((a,b)=>dist(a.entry,top.p)<dist(b.entry,top.p)?a:b);
  const paths=(s.walks||[]).map(w=>w.slice().reverse());
  const best=paths.reduce((a,b)=>dist(a.at(-1),top.p)<dist(b.at(-1),top.p)?a:b,[s.entry]);
  add('D-'+e.id,'Registro',[...best,top.p],3.8);
 }
 for(const [i,w] of atlas.walks.entries())roads.push({path:w.trace,width:3.4,walk:true});
 for(const e of edges)if(!e.route&&e.type!=='Calle'&&e.type!=='Andador')roads.push({path:e.path,width:e.width,guide:true,id:e.id});
 function near(x,y,z,r=16){
  const found=[];
  for(let i=floor((x-r)/64);i<=floor((x+r)/64);i++)
  for(let j=floor((z-r)/64);j<=floor((z+r)/64);j++)
  for(const n of bins.get(i*1024+j)||[]){
   const d=dist([x,y,z],n.p);
   if(d<=r)found.push({n,d});
  }
  return found.sort((a,b)=>a.d-b.d).map(t=>t.n)
 }
 const rooms=new Map([...nodes.values()].filter(n=>n.id?.startsWith('org-')).map(n=>[n.id,n]));
 function join(id,path,lift=false){return add(id,lift?'Ascensor':'Enlace peatonal',path,3.5)}
 function walk(id,path){
  if(!path)return;
  const e=add(id,'A pie',path,3.5);
  if(e)roads.push({path,width:e.width,walk:true,id});
 }
 return {edges,nodes,roads,stops,near,rooms,walk,join}
}

// Arc length is measured in three dimensions, including lift shafts. An
// approach from the current foot position prevents a jump on boarding.
export function rideAlong(q,exit){
 const {edge,to,reverse}=exit;
 const path=[[q.x,q.y,q.z],...(reverse?[...edge.path].reverse():edge.path)];
 const cum=[0];
 for(let j=1;j<path.length;j++)cum.push(cum[j-1]+dist(path[j-1],path[j]));
 const length=cum.at(-1),speed=edge.type==='Metro'?76:edge.type==='Ascensor'?14:edge.type==='Puente'?13:24;
 let i=1;
 return {edge,to,reverse,length,s:0,speed:1,step(dt){
   if(this.paused)return false;
   const ramp=min(1,Math.sqrt((this.s+1)/18),Math.sqrt((length-this.s+1)/18));
   this.s=min(length,this.s+dt*this.speed*speed*ramp);
   while(i<path.length-1&&this.s>=cum[i])i++;
   const u=min(1,max(0,(this.s-cum[i-1])/(cum[i]-cum[i-1]||1)));
   const a=path[i-1],b=path[i];
   for(const [j,k] of ['x','y','z'].entries())q[k]=a[j]+(b[j]-a[j])*u;
   if(hypot(b[0]-a[0],b[2]-a[2])>.01)q.travel=Math.atan2(b[0]-a[0],a[2]-b[2]);
   return this.s>=length;
 }}
}

