import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const files=new Set(['index.html','app.js','world.js','render.js','field.js','style.css','maps/surface.png','maps/terrain.png','maps/atlas.json']);
const mime={js:'text/javascript',css:'text/css',html:'text/html',png:'image/png',json:'application/json'};
createServer(async(req,res)=>{
  const path=req.url.split('?')[0].slice(1)||'index.html';
  if(!files.has(path))return res.writeHead(404).end();
  try{
    const content=await readFile(new URL('../web/'+path,import.meta.url));
    res.writeHead(200,{'Content-Type':mime[path.split('.').pop()]}).end(content);
  }catch{res.writeHead(500).end();}
}).listen(4173,'127.0.0.1',()=>console.log('Hopping Dungeon · http://127.0.0.1:4173'));
