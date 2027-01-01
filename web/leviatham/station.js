// Metres in the dorsal chart. The forecourt faces -Z.
export const landing={id:'harbour',name:'Ascensor · Plaza Abisal',x:7310,y:955,z:-920,color:'#83ffd5'};
export function apron(x,z,h){
 const d=Math.max(Math.abs(x-landing.x)-9,Math.abs(z-landing.z+12)-20,0);
 if(d>=15)return h;
 const t=d/15;
 return landing.y+(h-landing.y)*t*t*(3-2*t);
}
export function dockFloor(x,z){
 return Math.abs(x-landing.x)<8&&Math.abs(z-landing.z+3)<11;
}
