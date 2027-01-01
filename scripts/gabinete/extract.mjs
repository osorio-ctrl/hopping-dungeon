import fs from 'node:fs';
import {survey,building} from '../../web/leviatham/v7/survey.js';
import {Trial} from '../../web/leviatham/v7/sim.js';
const data=await survey(fs.readFileSync('../../web/leviatham/v7/atlas.html','utf8')),inventory={},uses={},places=[];
const file=fs.openSync("models.jsonl","w");
for(const p of data.plots){
const m=building(p);
uses[p.use]??=[];uses[p.use].push(p.id)
const record={id:p.id,use:p.use,dist:data.city.districts[p.district]||data.extra.towns.find(t=>t.plots.includes(p))?.name||"Órgano",form:p.form,world:m.originXYZ,foot:m.footprint,height:m.height,clear:m.clear,pitch:m.pitch,area:m.area,levels:[]};
for(const f of m.floors){
const objs=f.objects.map(o=>{inventory[o.name]??=[0,o.w,o.h,o.d,o.meta.material];inventory[o.name][0]++;return [o.name,o.x,o.y,o.z,o.w,o.h,o.d,o.meta.material,o.meta.color,o.rel==='dentro'?1:0]})
const walls=f.walls.map(w=>[...w.a,...w.b,w.skin?1:0,w.height,w.thickness,w.openings.map(i=>f.openings.find(o=>o.id===i)).map(o=>[o.kind,o.at,o.width,o.height,o.sill])])
record.levels.push({name:f.name,base:f.base,rooms:f.rooms.map(r=>[r.kind,r.x,r.z,r.polygon]),walls,objs})
}
fs.writeSync(file,JSON.stringify(record)+'\n');
places.push([p.id,p.use,m.height,m.area,m.pitch,m.floors.length,m.footprint.length,m.floors[0].objects.length])
if(!fs.existsSync('one.json'))fs.writeFileSync('one.json',JSON.stringify(record));
}
fs.writeFileSync('types.json',JSON.stringify({uses,inventory,places}));console.log(places.length)

