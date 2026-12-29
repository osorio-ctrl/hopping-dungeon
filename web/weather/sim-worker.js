import {atmosphere} from './air.js';
import {surf} from './surf.js';

// No Cesium objects on this thread. Return only the four changing fields
// per level, or a packed texture for the shoreline.
let model,water;
self.onmessage=({data:m})=>{
  if(m.buffers){model=atmosphere(m.buffers);return;}
  if(m.elapsed){
    model.advance(m.elapsed);
    const transfer=[];
    const layers=model.layers.map(layer=>{
      const out={};
      for(const name of ['u','v','rh','cloud']){
        out[name]=layer[name].slice();
        transfer.push(out[name].buffer);
      }
      return out;
    });
    self.postMessage({layers,time:model.time},transfer);
    return;
  }
  if(m.grid){
    const next=surf(m.grid,m.distances,m.side,m.step,m.start);
    if(m.shift&&water)next.restore(water,...m.shift);
    water=next;
  }
  if(m.wind)water.setSamples(m.wind,true);
  water.inject(m.packets);
  for(let i=0;i<m.steps;i++)water.step();
  const pixels=water.encode().slice();
  const debug=m.debug?{foam:water.foam,bed:water.bed,depth:water.depth,wet:water.wet}:undefined;
  self.postMessage({time:water.time,pixels,debug},[pixels.buffer]);
};
