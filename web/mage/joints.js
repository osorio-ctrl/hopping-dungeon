// Cesium 1.127 calls updateJointMatrices inside the runtime node loop.
// The mage's custom poses need the final transforms only, before draw.
// Keep this optimization local to this actor and this engine version.
const batched=new WeakSet();
export function batchMageJoints(C,model){
  const graph=model._sceneGraph;
  if(!/^1\.127(?:\.|$)/.test(C.VERSION)||!graph||batched.has(graph)||
      typeof graph.update!=='function'||typeof graph.updateJointMatrices!=='function')return;
  const update=graph.update;
  graph.update=function(frame,animated){
    const result=update.call(this,frame,false);
    if(animated&&(frame.mode===C.SceneMode.SCENE3D||!model._projectTo2D)){
      this.updateJointMatrices();
    }
    return result;
  };
  batched.add(graph);
}
