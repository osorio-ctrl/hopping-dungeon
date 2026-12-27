import {workerURL} from '../assets.js';
import {guidedGrid} from './procedural-terrain.js';

const workerLimit=Math.min(3,Math.max(1,Math.floor((globalThis.navigator?.hardwareConcurrency||2)/2)));
const pool=[];
let sequence=0,unavailable=false;

function addWorker(){
  const worker=new Worker(workerURL('procedural-worker.js'),{type:'module'});
  const jobs=new Map();
  const item={worker,jobs};
  worker.onmessage=({data:{id,values,error}})=>{
    const job=jobs.get(id);
    if(!job)return;
    jobs.delete(id);
    if(error)job.reject(Error(error));else job.resolve(values);
  };
  worker.onerror=()=>{
    worker.terminate();
    pool.splice(pool.indexOf(item),1);
    unavailable=true;
    for(const job of jobs.values()){
      try{job.resolve(guidedGrid(job.grid,job.options))}
      catch(error){job.reject(error)}
    }
    jobs.clear();
  };
  pool.push(item);
  return item;
}

export function modelTile(grid,options) {
  if(!grid.halo||!options.strength)return Promise.resolve(guidedGrid(grid,options));
  let item=pool.reduce((best,next)=>!best||next.jobs.size<best.jobs.size?next:best,null);
  if(!unavailable&&pool.length<workerLimit&&(!item||item.jobs.size)){
    try{item=addWorker()}
    catch{unavailable=true}
  }
  if(!item)return Promise.resolve(guidedGrid(grid,options));
  return new Promise((resolve,reject)=>{
    const id=++sequence;
    item.jobs.set(id,{resolve,reject,grid,options});
    try{item.worker.postMessage({id,grid,options})}
    catch(error){item.jobs.delete(id);reject(error)}
  });
}
