import {scope} from '../saves.js';
// The database keeps even empty cells. Eviction is not a respawn trigger.
// Write a moving group and its old and new cells in one transaction.
export function archive(info){
  const ram=new Map();
  let db;
  const ready=new Promise(resolve=>{
    try{
      const request=indexedDB.open(scope('hopping-wildlife'),1);
      request.onupgradeneeded=()=>request.result.createObjectStore('cells',{keyPath:'key'});
      request.onsuccess=()=>{db=request.result;info.storage='local';resolve();};
      request.onerror=request.onblocked=()=>resolve();
    }catch{resolve();}
  });
  function save(records){
    if(!records.length)return;
    for(const c of records)ram.set(c.key,c);
    if(!db)return;
    try{
      const tx=db.transaction('cells','readwrite'),store=tx.objectStore('cells');
      for(const c of records)store.put(c);
      tx.oncomplete=()=>{
        if(ram.size>65)for(const [key] of ram){
          ram.delete(key);
          if(ram.size<=45)break;
        }
      };
      tx.onabort=()=>{info.storage='sesión';};
    }catch{info.storage='sesión';}
  }
  async function read(cells){
    await ready;
    const results=new Map();
    const missing=[];
    for(const {key} of cells){
      if(ram.has(key))results.set(key,ram.get(key));
      else missing.push(key);
    }
    if(db&&missing.length)await new Promise(resolve=>{
      try{
        const tx=db.transaction('cells'),store=tx.objectStore('cells');
        for(const key of missing){
          const r=store.get(key);
          r.onsuccess=()=>{if(r.result)results.set(key,r.result);};
        }
        tx.oncomplete=tx.onabort=()=>resolve();
      }catch{resolve();}
    });
    return results;
  }
  return {save,read};
}
