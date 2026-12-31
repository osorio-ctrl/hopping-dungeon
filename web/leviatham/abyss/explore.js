import {chamber,path,width,height} from './halls.js';
import {scenery} from './engine.js';

// Bestiary study. Use the globe's ENU, controls, rig, camera and native cave basin.
export function exhibit(C,scene,state,query,spawn){
 const lon0=6.911,lat0=45.926,base=4700,metresE=111506*Math.cos(lat0*Math.PI/180),metresN=111150;
 const frame=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(lon0,lat0,base));
 scene.abyssStudy=true;
 const mesh=scenery(C,scene,frame);
 const local=(lon,lat)=>[(lon-lon0)*metresE,(lat-lat0)*metresN];
 const selector=document.createElement('select');
 const nav=document.createElement('div');
 nav.style.cssText='position:fixed;top:max(15px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);display:flex;gap:8px;z-index:180;align-items:center';
 const style='font:500 14px system-ui;background:#0713219c;border:1px solid #fff3;border-radius:22px;color:#ffe6aa;padding:9px 14px;backdrop-filter:blur(9px);cursor:pointer';
 selector.style.cssText=style;selector.setAttribute('aria-label','Escenario del Leviatán');
 const close=document.createElement('button');close.style.cssText=style;close.textContent='Salir';
 close.onclick=()=>{if(parent!==window)parent.postMessage({closeMage:true},location.origin);else location.href='./leviatham.html'};
 for(const [id,title] of [[11,'Último tren'],[3,'Reloj hundido'],[5,'Mercado de las barbas'],[13,'Catedral del corazón']])selector.add(new Option(title,id));
 nav.append(selector,close);document.body.append(nav);
 let id,room,basin,orientation,offset,raise;
 function load(i){
   id=i;selector.value=String(i);room=chamber(i);mesh.set(i,room);
   basin=room.level===null?null:{level:base+room.level,shade:.89,contains(lon,lat){
     const [x,z]=local(lon,lat);return Math.abs(x)<24&&Math.abs(z-9)<40
   }};
   const z=i===11?-4:i===13?-5:i===3?-13:-8,x=i===11?1.38:path(i,z),tilt=2;
   orientation=0;offset=i===11?.313:i===3?.068:i===13?.039:0;raise=({11:.055,3:.173,5:.169,13:.166})[i];
   spawn({lon:lon0+x/metresE,lat:lat0+z/metresN,heading:orientation,travel:0,tilt,walkZ:base+height(i,x,z),range:i===11?16.8:18.6});
 }
 selector.onchange=()=>{load(Number(selector.value));selector.blur()};
 load([3,11,5,13].includes(+query.get('interior'))?+query.get('interior'):11);
 function floor(lon,lat){const [x,z]=local(lon,lat);return base+height(id,x,z)}
 function blocked(x,z){return room.obstacles.some(([a,b,r])=>Math.hypot(x-a,z-b)<r+.22)}
 function support(lon,lat,check=false){
   const [x,z]=local(lon,lat);
   const stop=check&&(Math.abs(x-path(id,z))>width(id)-.21||z< -16.32||z>28.9||blocked(x,z));
   return {height:stop?Infinity:floor(lon,lat),ceiling:base+(id===11?5.74:18),pool:basin?.level,water:false,terrain:false};
 }
 return {floor,support,get basin(){return basin},
  eye(lon,lat,y){
   const [x,z]=local(lon,lat),u=x-path(id,z);
   const solid=id===11?u>2.59||u< -2.88&&z> -12.3:id===5?Math.abs(u)>7.9||Math.hypot(x-5.7,z+3)<1.34:id===3?Math.abs(x+7.3)<2.68&&Math.abs(z-8)<2.68:Math.abs(u)>9;
   return {solid,height:floor(lon,lat),ceiling:base+(id===11?5.31:16)};
  },
  tick(dt){
    const [x,z]=local(state.lon,state.lat);
    mesh.tick(dt,x,state.walkZ-base,z);
    if(state.body.speed>.05||Math.abs(state.heading-orientation)>.008||state.tool?.aim||Math.abs(state.tilt-2)>.1){offset*=Math.exp(-dt*2.8);raise*=Math.exp(-dt*2.8)}
  },
  compose(camera){if(offset>.001)camera.lookLeft(offset);if(raise>.001)camera.lookUp(raise)}
 };
}
