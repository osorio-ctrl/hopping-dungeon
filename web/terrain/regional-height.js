const radians=Math.PI/180;
const N=.725607765053267, C=11754255.426096, XS=700000, YS=12655612.049876, E=.0818191910428158;
export function lambert93(lon,lat) {
  const p=lat*radians, sin=Math.sin(p);
  const iso=Math.log(Math.tan(Math.PI/4+p/2)*Math.pow((1-E*sin)/(1+E*sin),E/2));
  const r=C*Math.exp(-N*iso), angle=N*(lon-3)*radians;
  return [XS+r*Math.sin(angle),YS-r*Math.cos(angle)];
}
export function fromLambert93(x,y) {
  const dx=x-XS,dy=YS-y;
  const t=Math.pow(Math.hypot(dx,dy)/C,1/N);
  let phi=Math.PI/2-2*Math.atan(t);
  for(let k=0;k<6;k++){
    const s=E*Math.sin(phi);
    phi=Math.PI/2-2*Math.atan(t*Math.pow((1-s)/(1+s),E/2));
  }
  return [3+Math.atan2(dx,dy)/(N*radians),phi/radians];
}
export function edgeFade(meters,width) {
  const t=Math.max(0,Math.min(1,meters/width));
  return t*t*(3-2*t);
}
export function samplePatch(patch,lon,lat) {
  const [x,y]=patch.project(lon,lat), [w,s,e,n]=patch.bbox;
  const edge=Math.min(x-w,y-s,e-x,n-y);
  if(edge<=0)return null;
  const a=Math.max(0,Math.min(patch.width-1,(x-w)/(e-w)*patch.width-.5));
  const b=Math.max(0,Math.min(patch.height-1,(n-y)/(n-s)*patch.height-.5));
  const i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j;
  const value=(i,j)=>patch.heights[Math.min(j,patch.height-1)*patch.width+Math.min(i,patch.width-1)];
  return {height:((1-u)*value(i,j)+u*value(i+1,j))*(1-v)+((1-u)*value(i,j+1)+u*value(i+1,j+1))*v,weight:edgeFade(edge,patch.fade)};
}
export function blendPatch(values,bounds,side,patch) {
  const [w,s,e,n]=bounds;
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const p=samplePatch(patch,w+(e-w)*i/(side-1),n-(n-s)*j/(side-1));
    if(p){const at=j*side+i;values[at]+=(p.height-values[at])*p.weight}
  }
  return values;
}
