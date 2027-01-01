// Run from repo root. Export unmodified V7 parcels for architecture.py.
import {survey} from '../../web/leviatham/v7/survey.js';
import {crownPlan} from '../../web/leviatham/v7/crownPlan.js';
import {Fit6} from '../../web/leviatham/v7/fit.js';
import {specialise} from '../../web/leviatham/v7/special.js';
import {readFileSync} from 'node:fs';
const d=await survey(readFileSync('web/leviatham/v7/atlas.html','utf8'),false);
for(const p of [...d.plots,...crownPlan().plots]){
 const m=specialise(Fit6.generate({seed:p.id,plot:p,spec:p.spec})),[x,,z]=m.originXYZ;
 const floors=m.floors.map(f=>({
 rooms:f.rooms.map(r=>[r.kind,r.x,r.z,r.polygon]),
 walls:f.walls.map(w=>[w.skin,...w.a,...w.b]),
 doors:f.openings.filter(o=>o.kind!=='ventana').map(o=>[o.kind,...o.center,...o.axis]),
 objects:f.objects.filter(o=>!o.parent&&o.y<3).map(o=>[o.name,o.x,o.z,o.w,o.d,f.rooms.findIndex(r=>r.id===o.room)])
 }));
 console.log(JSON.stringify({id:p.id,use:p.use,parcel:p.parcel?.map(([a,b])=>[a-x,b-z]),foot:m.footprint,floors}));
}
