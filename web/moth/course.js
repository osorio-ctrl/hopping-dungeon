const {sin,cos,atan2,asin,min,max,hypot,PI}=Math,rad=PI/180;
const clamp=v=>max(-1,min(1,v));
export const arc=a=>atan2(sin(a),cos(a));
export function course(a,p){
 if(p.x!=null){
   const dx=p.x-a.x,dz=a.z-p.z;
   return {yaw:atan2(dx,dz),d:hypot(dx,dz)};
 }
 const u=a.lat*rad,v=p.lat*rad,l=(p.lon-a.lon)*rad;
 const x=sin(l)*cos(v),y=cos(u)*sin(v)-sin(u)*cos(v)*cos(l);
 return {yaw:atan2(x,y),d:6371000*atan2(hypot(x,y),sin(u)*sin(v)+cos(u)*cos(v)*cos(l))};
}
export function along(p,yaw,d){
 const a=p.lat*rad,b=d/6371000;
 const lat=asin(clamp(sin(a)*cos(b)+cos(a)*sin(b)*cos(yaw)));
 return {lat:lat/rad,lon:arc(p.lon*rad+atan2(sin(yaw)*sin(b)*cos(a),cos(b)-sin(a)*sin(lat)))/rad};
}
