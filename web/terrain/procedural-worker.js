import {guidedGrid} from './procedural-terrain.js';

self.onmessage = ({data:{id,grid,options}}) => {
  try {
    const values = guidedGrid(grid,options);
    self.postMessage({id,values},[values.buffer]);
  } catch (error) {
    self.postMessage({id,error:String(error)});
  }
};
