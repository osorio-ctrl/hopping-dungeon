import {poseJob} from './wild-pose.js';
const rigs=new Map();
self.onmessage=({data:a})=>{
  if(a.release){rigs.delete(a.id);return}
  const rig=rigs.get(a.id)||{};
  rigs.set(a.id,rig);
  const pose=poseJob(a,rig),transfer=[pose.data.buffer];
  if(pose.body)transfer.push(pose.body.data.buffer);
  self.postMessage({id:a.id,job:a.job,...pose},transfer);
};
