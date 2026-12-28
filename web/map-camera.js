import {destination} from './terrain/terrain-stream.js';
import {clamp,wrap} from './world.js';

// Share zoom and yaw, never position or locomotion. A displaced centre stays
// detached even at ground level until the player returns or travels explicitly.
export function mapCenter(state){
  return state.map??={
    lon:state.lon,lat:state.lat,floor:state.walkZ,
    get heading(){return state.heading},set heading(v){state.heading=v},
    get range(){return state.range}
  };
}
export function pan(state,angle,metres){
  const view=mapCenter(state);
  const [lon,lat]=destination(view.lon,view.lat,angle,metres);
  view.lon=wrap(lon);view.lat=clamp(lat,-89.99999,89.99999);
}
