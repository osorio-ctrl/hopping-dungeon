import {survey} from './survey.js?v=177';
import {meadows} from '../meadow.js?v=177';
import {meadowView} from '../streetView.js';
const atlas=fetch(new URL('./atlas.html',import.meta.url)).then(r=>r.text()).then(raw=>survey(raw,false));
let meadow,views,last;
self.onmessage=async({data:{x,y,z,zone,key,wide}})=>{
 const data=await atlas;
 data.focus(x,y,z,zone);
 if(!meadow){
   meadow=meadows(data.chart);
   views=meadow.layers.map(p=>meadowView(p,p.mesh.points[6]===35));
 }
 if(last!==data.chart.layer)meadow.update(0,0,false);
 last=data.chart.layer;
 meadow.update(x,z,true,wide?450:0);
 const layers=views.map(v=>v.snapshot());
 self.postMessage({key,x,z,layers},layers.map(l=>l.packed.buffer));
};
