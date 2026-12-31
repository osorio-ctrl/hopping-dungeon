import {deckSPH} from './deckSPH.js';
import {snapshot} from './waterThread.js';
let solver;
self.onmessage=({data})=>{
 if(data.init){
   solver=deckSPH({landscape:[]},false,data.init);
   self.postMessage({ready:true});
   return;
 }
 const {dt,bones,pose,wind,take,pool}=data,hits=[];
 if(take)solver.drawParcels(take);
 solver.update(dt,bones,pose,wind,(x,z)=>hits.push(x,z));
 const frame=snapshot([solver.water,solver.free],pool);
 self.postMessage({frame,hits,metrics:solver.stats,carry:solver.residual},[frame.data.buffer]);
};
