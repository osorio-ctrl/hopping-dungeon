import {building} from './survey.js';
// Only the immutable plan crosses the worker boundary. Collision, damage
// and scene state are always owned by the running game.
self.onmessage=({data:p})=>self.postMessage({id:p.id,model:building(p)});
