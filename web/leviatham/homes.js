// The same 5 m survey grid is used for the masonry, doorways, rooms and navigation.
export const N=520,H=8,dirs=[1,N,-1,-N];
export const X=i=>3002.5+5*(i%N),Z=i=>-1297.5+5*Math.floor(i/N);
export const index=(x,z)=>Math.floor((x-3000)/5)+N*Math.floor((z+1300)/5);
export const neighbour=(i,d)=>Math.abs(X(i)-X(i+d))>5?-1:i+d;
export const mix=x=>{x=Math.imul(x^x>>>16,0x7feb352d);x=Math.imul(x^x>>>15,0x846ca68b);return (x^x>>>16)>>>0};
export const shops=['Té','Pub','Estudio','Librería'];
export const types=['Vivienda','Oficina','Taller','Apartamento','Cafetería','Biblioteca'];
export function planHomes({owner,heights,plots,ground,green,road}){
 const level=i=>Math.max(ground[i]||0,green[i]||0,road[i]||0);
 function insert(x,z,w,d,base,height,name,wall,style){
   const cells=[],id=plots.length;
   for(let u=0;u<w;u++)for(let v=0;v<d;v++){
     const i=index(x+u*5,z+v*5);
     if(owner[i])continue;
     cells.push(i);owner[i]=id;heights[i]=base+height(u,v);
   }
   plots.push({cells,wall,style,roof:0x455372,name,base});
 }
 for(let j=0;j<4;j++)insert(5217.5+45*j,-317.5,7,6,1127,()=>[52,72,58,44][j],shops[j],
   [0xffd4a8,0xd67b59,0xf4af79,0xe5a28b][j],j);
 insert(5262.5,892.5,36,36,1141,(u,v)=>{
   const r=Math.max(Math.abs(u-17.5),Math.abs(v-17.5));
   return 56+8*Math.min(88,Math.max(0,Math.floor((16-r)*6)));
 },'The Shard',0x5698b5,6);
 const doors=new Int16Array(owner.length),stairs=new Map(),entries=new Map();
 for(let id=1;id<plots.length;id++){
   const p=plots[id],{cells}=p;
   p.id=id;p.seed=mix(id);p.type=p.name==='The Shard'?1:p.name?[4,4,2,5][shops.indexOf(p.name)]:
     p.style===6?1:p.seed%types.length;
   p.name??=types[p.type];
   let score=-Infinity,top=0,stairScore=-Infinity;
   p.entry=cells[0];p.dir=N;
   for(const i of cells){
     top=Math.max(top,heights[i]);
     for(const d of dirs){
       const outside=neighbour(i,d);
       if(outside<0||outside>=owner.length||owner[outside])continue;
       const h=level(outside);
       let s=(h>=1111&&heights[i]-h>=6?50:0)+(road[outside]?6:0)+(level(outside+d)>1110?4:0)
         +(owner[neighbour(i,-d)]===id?8:0)+(mix(i+d*27)%31)*.01;
       if(shops.includes(p.name))s=d===N&&Math.abs(Z(i)+292.5)<1?100-Math.abs(X(i)-X(cells[0])-15):0;
       if(s>score){score=s;p.entry=i;p.dir=d;p.street=h}
     }
   }
   if(p.name==='The Shard'){
     p.entry=index(5347.5,892.5);p.dir=-N;p.base=level(p.entry-N)+.13;
   }
   // The promenade slab lies above the terrain survey.
   const apron=front(p,2.65);
   if(Math.abs(apron.x-5308)<94&&Math.abs(apron.z+278)<44.5&&p.street<1126)p.street=1126.5;
   p.base??=Math.max(1111,(p.street||level(p.entry)||1132)+.14);
   // Allow headroom where the voxelised eaves meet a higher embankment.
   for(const i of cells)heights[i]=Math.max(heights[i],Math.ceil(p.base+6));
   p.top=Math.max(top,heights[p.entry]);
   if(score>-Infinity&&p.street>=1110){
     doors[p.entry]=p.dir;
     entries.set(p.entry+p.dir,p);
   }
   // Three cells give a full flight with two landings and a return aisle.
   for(const i of cells)for(const d of [1,N]){
     if(i===p.entry||i+d===p.entry||i-d===p.entry||owner[neighbour(i,d)]!==id||owner[neighbour(i,-d)]!==id)continue;
     const h=Math.min(heights[i],heights[i-d],heights[i+d]);
     if(h-p.base<14)continue;
     const distance=Math.hypot(X(i)-X(p.entry),Z(i)-Z(p.entry));
     const s=h-.016*Math.abs(distance-18);
     if(s>stairScore){stairScore=s;p.stair={i,d,top:h}}
   }
   if(p.stair)for(let k=-1;k<=1;k++)stairs.set(p.stair.i+p.stair.d*k,p.stair);
 }
 return {doors,stairs,entries};
}
export const floorCount=(p,top=p.top)=>Math.max(1,Math.floor((top-p.base-5.2)/H)+1);
export function stairPoint(s,x,z){
 const u=x-X(s.i),v=z-Z(s.i);
 return s.d===1?[u,v]:[v,-u];
}
export const front=(p,distance=0)=>({x:X(p.entry)+(p.dir===1?distance:p.dir===-1?-distance:0),
 z:Z(p.entry)+(p.dir===N?distance:p.dir===-N?-distance:0),y:p.base,travel:Math.atan2(p.dir===1?-1:p.dir===-1?1:0,p.dir===N?1:p.dir===-N?-1:0)});
