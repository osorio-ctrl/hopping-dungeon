import {clone} from './actor.js';
let source;
self.onmessage=async ({data:c})=>{
  try{
    source??=fetch(new URL('../mage/maga.glb',import.meta.url)).then(async r=>{
      if(!r.ok)throw Error('maga.glb HTTP '+r.status);
      return new Uint8Array(await r.arrayBuffer());
    });
    const bytes=clone(await source,c);
    postMessage({bytes},[bytes.buffer]);
  }catch(e){source=null;postMessage({error:e.message})}
};
