import {gameStore} from '../saves.js';
// Only terrain and harvested scenery. Fauna, player progression, settings,
// the city, and other applications sharing this origin are left alone.
export const sceneryKeys=['hd.excavation.1','hd:terrain:3','hd.grass.cuts.1',
  'hd.harvest.v1.ore','hd.harvest.v1.flora','hd.harvest.v1.stone','hd.carve.1.flora','hd.carve.1.stone','hd.carve.1.reef','hd.carve.1.dorsal','hd.dorsal.soil.1'];

export function restoreScenery(store,field){
  const previous=sceneryKeys.map(key=>[key,store.getItem(key)]);
  try{
    for(const key of sceneryKeys)store.removeItem(key);
  }catch(error){
    for(const [key,value] of previous)if(value!==null)store.setItem(key,value);
    throw error;
  }
  // The pagehide handler flushes the live landscape. Clear it as well.
  field.clear();
}
export function restoreMenu(field,state){
  const button=document.getElementById('restoreWorld');
  const box=document.getElementById('restoreQuestion');
  const cancel=document.getElementById('keepWorld');
  const confirm=document.getElementById('restoreNow');
  button.onclick=()=>{box.hidden=false;button.hidden=true;cancel.focus()};
  cancel.onclick=()=>{box.hidden=true;button.hidden=false;button.focus()};
  confirm.onclick=()=>{
    const url=new URL(location.href);
    for(const name of ['colision','cueva','leviatham','ataque','maniobra','edificio'])url.searchParams.delete(name);
    for(const k of ['lon','lat','range','tilt'])url.searchParams.set(k,state[k]);
    url.searchParams.set('heading',state.heading*180/Math.PI);
    confirm.disabled=true;
    try{restoreScenery(gameStore(),field)}
    catch{
      box.querySelector('p').textContent='No se pudo modificar el guardado local.';
      confirm.disabled=false;
      return;
    }
    // Rebuild all resident tiles, overrides, loose logs and reef buffers.
    if(url.href===location.href)location.reload();
    else location.replace(url.href);
  };
}
