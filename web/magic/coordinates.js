import {wrap,clamp} from '../world.js';
const rad=Math.PI/180, M=111195;
export const offset=(a,b)=>[wrap(b.lon-a.lon)*Math.cos(a.lat*rad)*M,(b.lat-a.lat)*M];
export const point=(a,x,y)=>({lon:wrap(a.lon+x/(M*Math.max(.00001,Math.cos(a.lat*rad)))),lat:clamp(a.lat+y/M,-89.99999,89.99999)});
