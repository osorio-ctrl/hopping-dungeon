import {delta} from '../fauna/ecology.js';
import {surveyHeight} from './range.js';
import {plus,normal} from './steps.js';

export function footSpace(a,rig){
 const {scale:k,yaw,survey}=a.gait,c=Math.cos(yaw),s=Math.sin(yaw);
 const origin=delta(survey,a),edge=a.cliff&&delta(a,a.cliff);
 const last=rig.anchor;
 rig.anchor={lon:a.lon,lat:a.lat,z:a.z,yaw};
 let rebase;
 if(last){
   const {dx,dy,d}=delta(a,last),t=last.yaw-yaw,C=Math.cos(t),S=Math.sin(t);
   if(d>28*k||Math.abs(a.z-last.z)>24*k)rig.legs=null;
   else rebase=([x,y,z],vector=false)=>[
     x*C+z*S+(vector?0:(dx*c-dy*s)/k),
     y+(vector?0:(last.z-a.z)/k),
     z*C-x*S+(vector?0:(dx*s+dy*c)/k)];
 }
 // The worker only reads the mount's cached terrain footprint. On sharp
 // escarpments retain the vertical face found by the movement sweep.
 function floor(x,z){
   const dx=k*(x*c+z*s),dy=k*(z*c-x*s);
   if(edge){
     const side=((dx-edge.dx)*Math.sin(a.heading)+(dy-edge.dy)*Math.cos(a.heading))*a.cliff.sign;
     return ((side>=0?a.cliff.high:a.cliff.low)-a.z)/k;
   }
   return (surveyHeight(survey,origin.dx+dx,origin.dy+dy)-a.z)/k;
 }
 function cast(o,v,limit){
   const gap=t=>o[1]+t*v[1]-floor(o[0]+t*v[0],o[2]+t*v[2]);
   if(gap(0)<-.01)return;
   for(let b=1;b<=Math.ceil(limit);b++){
     let hi=Math.min(limit,b);
     if(gap(hi)>0)continue;
     let lo=b-1;
     for(let i=0;i<10;i++){
       const t=(lo+hi)*.5;
       if(gap(t)>0)lo=t;else hi=t;
     }
     const point=plus(o,v,hi),[x,,z]=point;
     const n=normal([floor(x-.15,z)-floor(x+.15,z),.3,floor(x,z-.15)-floor(x,z+.15)]);
     return {point,n};
   }
 }
 return {cast,rebase};
}
