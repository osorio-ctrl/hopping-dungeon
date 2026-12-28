import {plantBuffer} from './plants.js';
import {createGrassNoise} from './noise.js';

const noise=createGrassNoise(187);
self.onmessage=({data:{id,patch}})=>{
  const values=plantBuffer(patch,noise);
  self.postMessage({id,values},[values.buffer]);
};
