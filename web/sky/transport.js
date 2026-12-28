// Integrate horizontal travel for *every* forecast cell, including hidden
// hemispheres. Between weather updates the velocity is constant. Defer the
// grid-wide multiply until a new wind field arrives, not every animation frame.
import {width,height} from '../weather/air.js';
import {wrap,clamp} from '../world.js';
const rad=Math.PI/180;
export function cloudTransport(model){
  const size=width*height;
  const travel=model.layers.map(g=>({east:new Float64Array(size),north:new Float64Array(size),
    u:g.u.slice(),v:g.v.slice()}));
  let elapsed=0,revision=model.time;
  function advance(seconds){
    if(revision!==model.time){
      for(let i=0;i<travel.length;i++){
        const {east,north,u,v}=travel[i];
        for(let j=0;j<size;j++){
          east[j]+=u[j]*elapsed;north[j]+=v[j]*elapsed;
        }
        u.set(model.layers[i].u);v.set(model.layers[i].v);
      }
      elapsed=0;revision=model.time;
    }
    elapsed+=seconds;
  }
  function sample(lon,lat){
    const x=wrap(lon)+180,y=clamp(90-lat,0,180),i=Math.floor(x),j=Math.floor(y);
    const a=i+j*width,b=i===359?a-359:a+1,d=j===180?0:width;
    const u=x-i,v=y-j;
    const interp=g=>(g[a]*(1-u)+g[b]*u)*(1-v)+(g[a+d]*(1-u)+g[b+d]*u)*v;
    const c=Math.cos(lon*rad),s=Math.sin(lon*rad),r=Math.sin(lat*rad);
    return travel.map(g=>{
      const e=(interp(g.east)+interp(g.u)*elapsed)*.001;
      const n=(interp(g.north)+interp(g.v)*elapsed)*.001;
      return [-s*e-r*c*n,c*e-r*s*n,n*Math.cos(lat*rad)];
    });
  }
  return {advance,sample};
}
