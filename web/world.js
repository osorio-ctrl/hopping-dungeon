// Each 0.1° source cell is split into 4 × 4 traversable tiles.
export const WORLD_WIDTH=14400, WORLD_HEIGHT=7200, TILE=16;
export const wrapX=x=>((x%WORLD_WIDTH)+WORLD_WIDTH)%WORLD_WIDTH;
export const limitY=y=>Math.min(WORLD_HEIGHT-0.00001,Math.max(0,y));
export function fromDegrees(lon,lat){
  return {x:wrapX((lon+180)*40),y:limitY((90-lat)*40)};
}
export function toDegrees(x,y){
  return {lon:wrapX(x)/40-180,lat:90-limitY(y)/40};
}
export function sample(data,x,y){
  const i=4*(Math.floor(limitY(y)/4)*3600+Math.floor(wrapX(x)/4));
  return {id:data[i+2],height:data[i]*256+data[i+1]-32768};
}
export function seed(x,y,salt=0){
  let k=Math.imul(wrapX(x),374761393)^Math.imul(y,668265263)^Math.imul(salt,1274126177);
  k=Math.imul(k^(k>>>13),1274126177);
  return ((k^(k>>>16))>>>0)/4294967296;
}
// Inverse of the two camera projections in render.js. Ignore the surrounding sky.
export function pick(state,x,y,width,height){
  const dx=x-width/2,dy=height/2-y,rad=Math.PI/180;
  let lon,lat;
  if(state.flat){
    const scale=360/(Math.min(width,2*height)*state.zoom);
    lon=dx*scale;lat=state.lat+dy*scale;
    if(Math.abs(lon)>180||Math.abs(lat)>90)return null;
  }else{
    const radius=.418*Math.min(width,height)*state.zoom;
    const u=dx/radius,v=dy/radius,z2=1-u*u-v*v;
    if(z2<0)return null;
    const z=Math.sqrt(z2),a=state.lat*rad;
    lon=Math.atan2(u,z*Math.cos(a)-v*Math.sin(a))/rad;
    lat=Math.asin(Math.max(-1,Math.min(1,v*Math.cos(a)+z*Math.sin(a))))/rad;
  }
  return {lon:((state.lon+lon+540)%360)-180,lat};
}
