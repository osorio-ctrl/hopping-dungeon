import {birdSamples} from '../web/audio/birds.js';
import {readFileSync as read} from 'node:fs';
import {samples} from '../web/audio/bank.js';
export const credits=['CREDITOS.txt','Animalworld-LICENSE.txt'].map(p=>read('web/audio/'+p,'utf8')).join('\n\n');
export function soundFiles(animalsOnly=false){
 const files={};
 const keys=animalsOnly?[...Object.keys(birdSamples),'beluga','seal']:Object.keys(samples);
 for(const id of keys)for(const name of samples[id]){
   const path='audio/samples/'+name+'.ogg';
   files[path]='data:audio/ogg;base64,'+read('web/'+path).toString('base64');
 }
 return files;
}
export const notice='\n<!-- '+credits.replaceAll('--','- -')+'\n-->';
