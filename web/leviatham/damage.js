import {scars} from './scars.js';
import {X,Z,H,N,index,dirs,neighbour,floorCount} from './homes.js';

const {abs,sin,cos,floor,hypot,min,max,random}=Math;
const key=(x,z)=>floor(x/16)*512+floor(z/16);
const rgb=(a,i)=>Math.round(a[i]*255)<<16|Math.round(a[i+1]*255)<<8|Math.round(a[i+2]*255);
const concrete=0xada99e,asphalt=0x444653;
function put(bins,b,x,z,w,d){
 for(let i=floor((x-w)/16);i<=floor((x+w)/16);i++)
 for(let j=floor((z-d)/16);j<=floor((z+d)/16);j++){
   const k=i*512+j;
   if(!bins.has(k))bins.set(k,[]);
   bins.get(k).push(b);
 }
}
function box(x,y,z,w,h,d,color,angle=0,light=false){
 const c=cos(angle),s=sin(angle);
 return {color,light,inside(u,v,t,r){
   u-=x;t-=z;
   return abs(v-y)<=h*.5+r&&abs(u*c-t*s)<=w*.5+r&&abs(u*s+t*c)<=d*.5+r;
 }};
}
export function cityDamage(model,storage){
 const mask=scars(storage),{missing}=mask,{city}=model,map=city.blocks;
 const bins=new Map(),cache=new Map(),bits=[],shots=[],display=[];
 let homes,sea=()=>-Infinity,position,hitLiving,visitor;
 function clear(x,y,z,end){
   if(!mask.version)return false;
   for(;y<end;y+=.38)if(!missing(x,y,z))return false;
   return missing(x,end,z);
 }
 function addBlock(v,i){
   const x=v[i],y=v[i+1],z=v[i+2];
   if(x<2900||x>5700||abs(z)>1430)return;
   const w=hypot(v[i+3],v[i+4],v[i+5]),h=hypot(v[i+6],v[i+7],v[i+8]),d=hypot(v[i+9],v[i+10],v[i+11]);
   const b={color:rgb(v,i+12),light:min(w,h,d)<.42,inside(a,b,c,r){
     a-=x;b-=y;c-=z;
     return abs(a*v[i+3]+b*v[i+4]+c*v[i+5])<=w*(w*.5+r)&&
       abs(a*v[i+6]+b*v[i+7]+c*v[i+8])<=h*(h*.5+r)&&
       abs(a*v[i+9]+b*v[i+10]+c*v[i+11])<=d*(d*.5+r);
   }};
   put(bins,b,x,z,1+.5*(abs(v[i+3])+abs(v[i+6])+abs(v[i+9])),1+.5*(abs(v[i+5])+abs(v[i+8])+abs(v[i+11])));
 }
 const roots=new Set();
 for(const p of model.landscape||[]){
   if(!['trees','understory','grass'].includes(p.name)||roots.has(p.roots))continue;
   roots.add(p.roots);
   for(let i=0;i<p.roots.length;i+=6){
     const v=p.roots,x=v[i],y=v[i+1],z=v[i+2],h=v[i+3];
     if(x<2950||x>5650||abs(z)>1350)continue;
     const r=p.name==='trees'?.19*h:.32*h;
     put(bins,box(x,y+h*.33,z,r*.43,h*.66,r*.43,0x795038,0,true),x,z,r+1,r+1);
     put(bins,box(x,y+h*.72,z,r*2,h*.5,r*2,0x60914c,0,true),x,z,r+1,r+1);
   }
 }
 for(const t of [-1,1]){
   const a=-Math.atan(.19),x=5092+t*(26*cos(a)+270*sin(a)),z=t*(270*cos(a)-26*sin(a));
   const b=box(x,1166,z,1.7,11,1.7,0x39404a);
   b.signal={x,y:1166,z};put(bins,b,x,z,2,2);
 }
 // Survey triangles cover retaining walls, steps, tracks and piers that do
 // not appear in the height field. Index them lazily on first use.
 let triangles;
 function survey(){
   triangles=new Map();
   for(const p of model.landscape||[]){
     const {points:v,indices:ix}=p.mesh;
     if(!ix||v[6]<8&&v[6]!==3||v[6]>=30||p.name.startsWith('Barrios'))continue;
     for(let i=0;i<ix.length;i+=3){
       const a=ix[i]*11,b=ix[i+1]*11,c=ix[i+2]*11;
       const x=v[a],y=v[a+1],z=v[a+2];
       if(x<2850||x>5800||abs(z)>1450)continue;
       const u=v[b]-x,s=v[b+1]-y,t=v[b+2]-z,U=v[c]-x,S=v[c+1]-y,T=v[c+2]-z;
       const nx=s*T-t*S,ny=t*U-u*T,nz=u*S-s*U,len=nx*nx+ny*ny+nz*nz;
       if(len<1e-9||abs(ny)>.97*Math.sqrt(len)&&['TERRAIN','ROAD','GREEN_SPACE','MAN_MADE_SURFACE'].includes(p.name))continue;
       const face={color:rgb(v,a+3),inside(X,Y,Z,r){
         X-=x;Y-=y;Z-=z;
         if((nx*X+ny*Y+nz*Z)**2>r*r*len)return false;
         const f=(nx*(Y*T-Z*S)+ny*(Z*U-X*T)+nz*(X*S-Y*U))/len;
         const g=(nx*(s*Z-t*Y)+ny*(t*X-u*Z)+nz*(u*Y-s*X))/len;
         return f>=0&&g>=0&&f+g<=1;
       }};
       put(triangles,face,x,z,max(abs(u),abs(U))+1,max(abs(t),abs(T))+1);
     }
   }
 }
 function roomBoxes(i,p,j){
   if(j>=floorCount(p,map.heights[i]))return [];
   const open=i===p.entry&&visitor&&hypot(X(i)-visitor.x,p.base-visitor.y,Z(i)-visitor.z)<6.5;
   const k=(i+j*map.owner.length)*2+(open?1:0);
   if(cache.has(k))return cache.get(k);
   const list=[];
   homes.emitCell(i,p,j,true,(x,y,z,w,h,d,col,m,a,prop)=>{
     // Sliding doors open as the player approaches.
     if(m>=5&&open)return;
     list.push(box(x,y,z,w,h,d,col,a,prop||m===4||m===6));
   });
   if(cache.size>200)cache.clear();
   cache.set(k,list);
   return list;
 }
 function substrate(x,y,z){
   // Under the paving is a compacted layer. It keeps a crater traversable.
   return y-.32;
 }
 function contact(x,y,z,r=.17,vehicles=true){
   if(x<2950||x>5650||abs(z)>1350||y<1080||y>2100)return;
   let world;
   if(vehicles&&model.traffic)for(const car of model.traffic.cars){
     if(car.destroyed)continue;
     if(car.state!=='road'){
       // Floating and falling cars have left the street. Test the current
       // rigid frame of the car, not the road it used to occupy.
       if(!position||!(world??=position(x,y,z)))continue;
       const u=world[0]-car.pos[0],v=world[1]-car.pos[1],w=world[2]-car.pos[2];
       if(abs(u)>18||abs(v)>18||abs(w)>18)continue;
       const project=a=>u*a[0]+v*a[1]+w*a[2],h=project(car.up),l=project(car.forward);
       if(h>=-r&&h<=car.spec.h+r&&abs(l)<=car.spec.l/2+r&&
          u*u+v*v+w*w-h*h-l*l<=(car.spec.w*.5+r)**2)return {car,color:car.paint[0]};
       continue;
     }
     if(abs(car.x-x)>14||abs(car.z-z)>14)continue;
     const dx=x-car.x,dz=z-car.z;
     if(y>car.y-r&&y<car.y+car.spec.h+r&&abs(dx*car.fx+dz*car.fz)<car.spec.l/2+r&&
       abs(dx*car.fz-dz*car.fx)<car.spec.w/2+r)return {car,color:car.paint?.[0]??concrete};
   }
   if(missing(x,y,z))return;
   // A moving V7 interior supplies its current local colliders.
   if(city.contact)return city.contact(x,y,z,r);
   const k=key(x,z);
   for(const b of bins.get(k)||[])if(b.inside(x,y,z,r))return b;
   if(!triangles)survey();
   for(const b of triangles.get(k)||[])if(b.inside(x,y,z,r))return b;
   if(!map)return;
   const i=index(x,z),p=map.plots[map.owner[i]];
   if(!p){
     const h=city.pavement(x,z);
     if(y<=h+r&&y>=h-1)return {color:map.road[i]?asphalt:map.green[i]?0x70754d:concrete};
     return;
   }
   const j=max(0,min(floorCount(p,map.heights[i])-1,floor((y-p.base+.29)/H)));
   if(y>map.heights[i]+r||y<p.base-1)return;
   if(y>=map.heights[i]-r)return {color:p.roof};
   for(const b of roomBoxes(i,p,j))if(b.inside(x,y,z,r))return b;
   const st=map.stairs.get(i);
   if(st&&st.i!==i)for(const b of roomBoxes(st.i,p,j))if(b.inside(x,y,z,r))return b;
   for(const d of dirs){
     const k=neighbour(i,d),u=abs(d)===1?x-X(i):z-Z(i),v=abs(d)===1?z-Z(i):x-X(i);
     if(u*Math.sign(d)<2.5-r-.06)continue;
     if(map.owner[k]&&map.heights[k]>=y){
       if(d<0&&map.owner[k]===p.id)for(const b of roomBoxes(k,p,j))if(b.inside(x,y,z,r))return b;
       continue;
     }
     if(!j&&map.doors[i]===d&&abs(v)<1.7&&y<p.base+5.01)continue;
     return {color:p.wall??concrete};
   }
 }
 function waterAt(x,z){
   const h=city.pavement(x,z);
   return max(h<1111?1110:-Infinity,sea(x,z));
 }
 // Sample the materials actually intersected by the sphere before cutting.
 function chips(x,y,z,r,b){
   const pieces=[];
   if(!b.car)for(let i=0;i<60;i++){
     const a=random()*6.283,h=random()*2-1,d=r*Math.cbrt(random()),s=d*Math.sqrt(1-h*h);
     const u=x+cos(a)*s,v=y+d*h,w=z+sin(a)*s;
     const part=contact(u,v,w,.19,false);
     if(part)pieces.push({x:u,y:v,z:w,part});
   }
   return pieces;
 }
 function scatter(x,y,z,r,b,pieces){
   const n=min(106,Math.ceil(14+13*r*r));
   for(let i=0;i<n;i++){
     const a=random()*6.283,s=random()*r*.68,k=2+random()*6;
     const chip=pieces.length?pieces[i%pieces.length]:null,material=chip?.part??b;
     bits.push({x:chip?.x??x+cos(a)*s,y:chip?.y??y+random()*r*.5,z:chip?.z??z+sin(a)*s,
       u:cos(a)*k,v:1+random()*7,w:sin(a)*k,angle:a,size:.13+random()*.34,
       life:3+random()*4,color:material.color??concrete,light:material.light||i%7===0});
   }
   if(bits.length>480)bits.splice(0,bits.length-480);
 }
 function breakAt(x,y,z,r,b=contact(x,y,z)){
   if(!b)return false;
   const pieces=chips(x,y,z,r,b);
   if(b.car)b.car.destroyed=true;
   else{
     if(b.signal)mask.carve(b.signal.x,b.signal.y,b.signal.z,.65);
     if(!mask.carve(x,y,z,r)&&!b.signal)return false;
   }
   scatter(x,y,z,r,b,pieces);return true;
 }
 function quarry(q,dir,size){
   const s=sin(dir),c=cos(dir);
   // A nearby wall, railing, table or vehicle can supply a projectile too.
   for(const down of [.06,.78,1.45])for(let d=.75;d<5;d+=.1){
     const x=q.x+s*d,y=q.y+1.56-down*d,z=q.z-c*d;
     const b=contact(x,y,z);
     if(b&&breakAt(x,y,z,size,b))return {x,y,z,color:b.color};
   }
 }
 function physics(t){
   for(let i=bits.length-1;i>=0;i--){
     const b=bits[i];
     b.life-=t;
     if(b.life<=0){bits.splice(i,1);continue}
     const level=waterAt(b.x,b.z),wet=level>b.y-b.size*.5;
     if(b.rest&&!(wet&&b.light))continue;
     b.rest=false;
     b.v-=t*15;
     if(wet){
       b.v+=t*(b.light?min(41,29*(level-b.y+.51)):10);
       b.v*=Math.exp(-t*4);b.u*=Math.exp(-t*1.4);b.w*=Math.exp(-t*1.4);
     }
     const x=b.x+t*b.u,y=b.y+t*b.v,z=b.z+t*b.w,r=b.size*.42;
     if(contact(x,b.y,z,r,false)){b.u*=-.32;b.w*=-.32}
     else{b.x=x;b.z=z}
     const h=city.pavement(x,z);
     if(contact(b.x,y,b.z,r,false)||(!map?.owner[index(x,z)]&&h>1110&&y-r<h-.32&&b.y>=h-.7)){
       b.v*=-.31;b.u*=.66;b.w*=.66;
       if(abs(b.v)<.42&&hypot(b.u,b.w)<.6)b.rest=true;
     }else b.y=y;
     b.angle+=t*(b.u+b.w);
   }
 }
 function launch(e,q,lift){
   const speed=22+e.level*3,flat=speed*cos(e.pitch),s=sin(e.dir),c=cos(e.dir);
   const rock=!!e.mine;
   shots.push({x:q.x+s*.48,y:q.y+lift+2.55,z:q.z-c*.48,u:s*flat,v:speed*sin(e.pitch),w:-c*flat,
     radius:min(7,max(.8,e.radius)),size:(rock?.93:.56)*e.area,age:0,
     color:e.mine?.color??parseInt(e.spell.color.slice(1),16),gravity:rock?12:e.spell.ball?4:0,
     rock,spell:e.spell,range:e.spell.ball?125:e.distance,speed});
 }
 function fly(dt){
   for(let i=shots.length-1;i>=0;i--){
     const b=shots[i],steps=Math.ceil(dt*hypot(b.u,b.v,b.w)/.135),t=dt/steps;
     for(let j=0;j<steps;j++){
       b.age+=t;b.v-=t*b.gravity;b.x+=b.u*t;b.y+=b.v*t;b.z+=b.w*t;
       const hit=contact(b.x,b.y,b.z,.22);
       if(hit||hitLiving?.(b,t)||b.age*b.speed>b.range||b.age>6){
         if(hit)breakAt(b.x,b.y,b.z,b.radius,hit);
         shots.splice(i,1);break;
       }
     }
   }
 }
 function orb(x,y,z,r,c,a,glow=true){
   display.push([x,y,z,r,c,a,glow]);
   for(let i=0;i<8;i++){
     const k=i*Math.PI/4+a;
     display.push([x+r*.59*cos(k),y+.31*r*sin(k*2+a),z+r*.59*sin(k),r*.34,c,-a,glow]);
   }
 }
 // Ground-level cuts reveal a compacted foundation. Only refresh this
 // visible patch on a new impact or when crossing a block boundary.
 let previous;
 const fill=[];
 function foundations(q){
   if(!map||!mask.version)return;
   const id=[floor(q.x/10),floor(q.z/10),mask.version].join('/');
   if(previous!==id){
     previous=id;fill.length=0;
     for(let i=-50;i<=50;i++)for(let j=-50;j<=50;j++){
       const x=floor(q.x)+i*.5+.25,z=floor(q.z)+j*.5+.25;
       const k=index(x,z),p=map.plots[map.owner[k]],y=p?.base??city.pavement(x,z);
       if(y<1110||!missing(x,y-(p?.12:0),z))continue;
       fill.push([x,substrate(x,y,z)-.25,z,.505,(i+j)%2?0x605b55:0x69635b,0,false]);
     }
   }
   for(const item of fill)if(display.length<2048)display.push(item);
 }
 function step(dt,q,orbit,cast,shield,lift,clock,hit){
   visitor=q;hitLiving=hit;
   fly(dt);
   for(let t=min(.16,dt);t>0;t-=.025)physics(min(t,.025));
   display.length=0;
   if(!q)return;
   for(const b of bits)display.push([b.x,b.y,b.z,b.size*min(1,b.life),b.color,b.angle,false]);
   for(const b of shots){
     orb(b.x,b.y,b.z,b.size,b.color,b.age*6,!b.rock);
     for(let i=1;i<=8;i++){
       const k=i*.016;
       display.push([b.x-b.u*k,b.y-b.v*k,b.z-b.w*k,b.size*(9-i)*.055,b.color,i*clock,true]);
     }
   }
   if(shield)for(let i=0;i<32;i++){
     const a=clock*2+i*6.283/32;
     display.push([q.x+sin(a)*2.3,q.y+lift+1.9+sin(a*4+clock),q.z+cos(a)*2.3,.25,parseInt(shield.spell.color.slice(1),16),a,true]);
   }
   if(orbit||cast&&!cast.struck){
     const e=orbit||cast,a=orbit?orbit.angle:e.dir,r=orbit?orbit.radius:1.15;
     const u=orbit?min(1,e.age*3):min(1,e.age/e.release),m=e.mine;
     const lerp=(a,b)=>a+(b-a)*u;
     orb(lerp(m?.x??q.x,q.x+sin(a)*r),lerp(m?.y??q.y+lift+2.2,q.y+lift+2.55+.16*sin(clock*4)),
       lerp(m?.z??q.z,q.z-cos(a)*r),.28+u*.43,m?.color??parseInt(e.spell.color.slice(1),16),clock*4,!m);
     if(orbit?.aim&&!orbit.aim.self){
       const aim=orbit.aim,c=parseInt(e.spell.color.slice(1),16);
       for(let k=1;k<=12;k++){
         const d=k*.82,x=q.x+sin(a)*(.48+d*cos(aim.pitch)),z=q.z-cos(a)*(.48+d*cos(aim.pitch));
         const g=aim.spell.ball?(aim.spell.op==='rock'?12:4):0;
         const y=q.y+lift+2.55+d*sin(aim.pitch)-.5*g*(d/(22+aim.level*3))**2;
         if(contact(x,y,z,.24))break;
         display.push([x,y,z,.095,c,a,true]);
       }
     }
   }
   foundations(q);
 }
 return {mask,missing,clear,substrate,addBlock,bind:h=>homes=h,contact,breakAt,quarry,step,
   launch,shots,bits,display,waterAt,setPosition:fn=>position=fn,setSea:fn=>sea=fn,get version(){return mask.version}};
}
