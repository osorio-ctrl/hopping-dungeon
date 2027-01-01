import {tileAt} from './dem.js';

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const RADIUS = 6371000;
export const terrainKey = (x, y, level) => `${level}/${x}/${y}`;
export const wrapLongitude = lon => ((lon + 180) % 360 + 360) % 360 - 180;

export function destination(lon, lat, bearing, metres) {
  const arc = metres / RADIUS;
  const phi = lat * RAD;
  const sin = Math.sin(phi), cos = Math.cos(phi);
  const next = Math.asin(Math.max(-1, Math.min(1, sin * Math.cos(arc) + cos * Math.sin(arc) * Math.cos(bearing))));
  return [wrapLongitude(lon + Math.atan2(Math.sin(bearing) * Math.sin(arc) * cos,
    Math.cos(arc) - sin * Math.sin(next)) / RAD), next / RAD];
}

export function terrainPlan({lon, lat, height, heading = 0, travel = heading, speed = 0}, mobile = false, reach = 1) {
  const altitude = Math.max(0, height);
  const horizon = RADIUS * Math.acos(RADIUS / (RADIUS + altitude));
  const close = Math.max(450, Math.min(60000, altitude * 1.3));
  const finest = altitude > 2500000 ? 3 : altitude > 450000 ? 5 : 15;
  const fine = Math.max(2, Math.min(finest, Math.round(Math.log2(20000000 / close))));
  const distant = Math.max(1, Math.min(fine, Math.round(Math.log2(40000000 / Math.max(1, horizon)))));
  const candidates = new Map();
  function add(longitude, latitude, level, priority) {
    const [x, y] = tileAt(wrapLongitude(longitude), latitude, level);
    const key = terrainKey(x, y, level);
    if (!candidates.has(key) || candidates.get(key).priority > priority) {
      candidates.set(key, {x, y, level, key, priority});
    }
  }
  add(lon, lat, distant, 0);
  add(lon, lat, fine, 2);
  add(lon, lat, fine - 1, 1);
  // Keep parents and children warm along the velocity vector, including
  // the neighbouring lane on each side of a banking turn.
  if(speed>45&&altitude<5000){
    const level=Math.min(16,fine+1);
    const step=Math.max(90,2e7/2**level*Math.max(.3,Math.cos(lat*RAD))*.8);
    const reachM=Math.min(3000,Math.max(close,speed*(mobile?6:9)));
    for(let m=0;m<=reachM;m+=step){
      const p=destination(lon,lat,travel,m);
      add(...p,level-1,.4+m/reachM);
      add(...p,level,1+m/reachM);
      for(const side of [-1,1])add(...destination(...p,travel+side*Math.PI/2,step),level,2+m/reachM);
    }
  }
  const bands = mobile ? 8 : 12;
  for (let i = 0; i < bands; ++i) {
    const angle = i * TAU / bands;
    const forward = 1 - Math.cos(angle - heading);
    add(...destination(lon, lat, angle, Math.min(Math.PI*RADIUS/2,horizon * .92*reach)), distant, 3 + forward);
    add(...destination(lon, lat, angle, close * reach), fine, 5 + forward);
  }
  for (const seconds of [.7, 2, 4]) {
    add(...destination(lon, lat, travel, Math.min(horizon * .5, close + seconds * speed)),
      fine - 1, 3 + seconds * .25);
  }
  const sorted=[...candidates.values()].sort((a,b)=>a.priority-b.priority);
  const limit=mobile?20:30;
  if(speed>45&&altitude<5000){
    // Leave part of the budget for the horizon even on a long straight.
    const keep=sorted.filter(t=>t.level===distant).slice(0,mobile?3:5);
    const selected=new Set(keep);
    for(const t of sorted){if(selected.size>=limit)break;selected.add(t)}
    return sorted.filter(t=>selected.has(t));
  }
  return sorted.slice(0,limit);
}

// Visible requests share in-flight work with the guard ring. Holding one slot
// for visible work prevents an obsolete speculative plan from blocking a turn.
export function createTileStream(load, {concurrency = 8, speculative = 2, budget = 256} = {}) {
  const cache = new Map(), inFlight = new Map();
  let plan = [], generation = 0, attempted = new Set(), speculativeJobs = 0;
  const waiting = tile => !attempted.has(tile.key) && !cache.has(tile.key) && !inFlight.has(tile.key);
  const stats = {loaded: 0, failed: 0, hits: 0, dropped: 0, tileLevel: -1};
  function request(x, y, level, background = false) {
    const key = terrainKey(x, y, level);
    if (cache.has(key)) {
      const value = cache.get(key);
      cache.delete(key);
      cache.set(key, value);
      if (!background) ++stats.hits;
      return value;
    }
    if (inFlight.has(key)) return inFlight.get(key);
    const reservation = !background && plan.some(waiting) ? Math.max(0, speculative - speculativeJobs) : 0;
    if (inFlight.size >= concurrency - reservation) return undefined;
    if (background) ++speculativeJobs;
    const job = Promise.resolve().then(() => load(x, y, level)).then(value => {
      cache.set(key, value);
      if (cache.size > budget) cache.delete(cache.keys().next().value);
      ++stats.loaded;
      stats.tileLevel = Math.max(stats.tileLevel, level);
      return value;
    }, error => {
      ++stats.failed;
      throw error;
    }).finally(() => {
      if (background) --speculativeJobs;
      inFlight.delete(key);
    });
    inFlight.set(key, job);
    return job;
  }
  return {
    request,
    setPlan(next) {
      if (next.map(tile => tile.key).join() === plan.map(tile => tile.key).join()) return;
      stats.dropped += plan.filter(tile => !attempted.has(tile.key) && !cache.has(tile.key)).length;
      plan = next;
      attempted = new Set();
      ++generation;
    },
    tick() {
      if (speculativeJobs >= speculative || inFlight.size >= concurrency) return;
      const tile = plan.find(waiting);
      if (!tile) return;
      attempted.add(tile.key);
      Promise.resolve(request(tile.x, tile.y, tile.level, true)).catch(() => {
        // The visible quadtree keeps the parent and retries under its own policy.
      });
    },
    snapshot() {
      return {...stats, generation, pending: inFlight.size, cached: cache.size,
        planned: plan.length, warmed: plan.filter(tile => cache.has(tile.key)).length};
    }
  };
}

export function stableScreenError(previous, desired) {
  return Math.abs(desired / previous - 1) > .18 ? Math.round(desired * 4) / 4 : previous;
}
