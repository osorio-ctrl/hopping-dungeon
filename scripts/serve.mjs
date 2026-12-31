import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const mime={ogg:'audio/ogg',txt:'text/plain; charset=utf-8',glb:'model/gltf-binary',js:'text/javascript',css:'text/css',html:'text/html',webp:'image/webp',png:'image/png',json:'application/json',bin:'application/octet-stream'};
createServer(async(req,res)=>{
  const path=req.url.split('?')[0].slice(1)||'index.html';
  if(!/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+(?:\.[12])?\.(ogg|txt|glb|js|css|html|webp|png|json|bin)$/.test(path))return res.writeHead(404).end();
  const root=path.startsWith('cesium/')?'../node_modules/cesium/Build/Cesium/'+path.slice(7):'../web/'+path;
  try{
    const content=await readFile(new URL(root,import.meta.url));
    res.writeHead(200,{'Content-Type':mime[path.split('.').pop()]}).end(content);
  }catch{res.writeHead(404).end();}
}).listen(4173,'127.0.0.1',()=>console.log('Hopping Dungeon · http://127.0.0.1:4173'));
