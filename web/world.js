export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const wrap=x=>((x+180)%360+360)%360-180;
export const MIN=7,MAX=20500000;
export const distanceAt=t=>MIN*Math.pow(MAX/MIN,clamp(t,0,1));
export const zoomAt=distance=>Math.log(clamp(distance,MIN,MAX)/MIN)/Math.log(MAX/MIN);
export function zoomBlend(distance,start,end){
  const t=clamp(Math.log(distance/start)/Math.log(end/start),0,1);
  return t*t*(3-2*t);
}
export function cameraPitch(distance,tilt){
  // Preserve the player's chosen angle at arm's length. Ease into a
  // map view over several decades without overwriting the local tilt.
  const base=tilt+Math.max(0,15-tilt)*zoomBlend(distance,20,108);
  return base+(89.99-base)*zoomBlend(distance,28,550000);
}
export function zoomStep(current,goal,dt){
  const delta=goal-current;
  if(Math.abs(delta)<.0001)return goal;
  return current+clamp(delta*(1-Math.exp(-7*dt)),-3.2*dt,3.2*dt);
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

// Lift a cinematic eye above a moving subject without changing the simulation.
// Use the short longitude arc when the whale crosses the antimeridian.
export function orbitSubject(eye,focus,zoom){
  if(zoom<=0)return eye;
  const rad=Math.PI/180;
  const rise=18000*Math.expm1(zoom);
  const k=zoomBlend(rise+18000,18000,300000);
  const dx=wrap(focus.lon-eye.lon),dy=focus.lat-eye.lat;
  const span=111195*Math.hypot(dx*Math.cos(focus.lat*rad),dy);
  eye.lon=wrap(eye.lon+k*dx);eye.lat+=k*dy;
  eye.altitude=Math.min(MAX,eye.altitude+rise);
  const target=eye.altitude-focus.z+110;
  const angle=clamp(-Math.atan2(target,span*(1-k)),-89.95*rad,89.95*rad);
  eye.pitch+=wrap((angle-eye.pitch)/rad)*rad*clamp(rise/800,0,1);
  return eye;
}
