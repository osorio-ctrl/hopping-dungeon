// Keep at most one request per simulation in flight, including on slow GPUs.
export function simulationThread(receive,onFailure){
  let worker;
  try{
    const url=globalThis.HD_WORKERS?.['sim-worker.js']??'./weather/sim-worker.js';
    worker=new Worker(url,{type:globalThis.HD_WORKERS?'classic':'module'});
    worker.onmessage=({data})=>receive(data);
    worker.onerror=worker.onmessageerror=()=>{worker.terminate();onFailure();};
    return worker;
  }catch{return null;}
}
