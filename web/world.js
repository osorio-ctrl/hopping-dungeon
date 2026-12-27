export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const wrap=x=>((x+180)%360+360)%360-180;
export const MIN=16,MAX=20500000;
export const distanceAt=t=>MIN*Math.pow(MAX/MIN,clamp(t,0,1));
export const zoomAt=distance=>Math.log(clamp(distance,MIN,MAX)/MIN)/Math.log(MAX/MIN);
export function cameraPitch(distance,tilt){
  const t=clamp((Math.log(distance)-Math.log(10000))/Math.log(800),0,1);
  return tilt+(89.99-tilt)*t*t*(3-2*t);
}
export function sample(data,lon,lat){
  const i=4*(clamp(Math.floor((90-lat)*10),0,1799)*3600+Math.floor((wrap(lon)+180)*10));
  return {id:data[i+2],height:data[i]*256+data[i+1]-32768};
}
export function seed(x,y,salt=0){
  let k=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(salt,1274126177);
  k=Math.imul(k^(k>>>13),1274126177);
  return ((k^(k>>>16))>>>0)/4294967296;
}
