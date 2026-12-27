"""Compare generated float32 heights with a local TerraGenesis web checkout."""
import os, sys, json, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright

reference = Path(sys.argv[1]).resolve()
root = Path.cwd() / "web"

class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def translate_path(self, path):
        path = path.split('?')[0].lstrip('/')
        directory = root
        if path.startswith('ref/'):
            directory, path = reference, path[4:]
        elif path.startswith(('chamonix/', 'regions/')):
            directory = reference
        target = (directory / path).resolve()
        if not target.is_relative_to(directory):
            return str(root / 'missing')
        return str(target)


server=ThreadingHTTPServer(("127.0.0.1",0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    p=b.new_page()
    p.on('pageerror',lambda e:print(e))
    p.route('**/empty.html',lambda r:r.fulfill(body='<html></html>',content_type='text/html'))
    p.goto(f'http://127.0.0.1:{server.server_port}/empty.html')
    result=p.evaluate("""async()=>{
      const ref=await import('/ref/dem.js'),reg=await import('/ref/regional-terrain.js');
      const model=await import('/ref/procedural-client.js');
      const {prepareLocal,localDEM}=await import('/terrain/local.js');
      const {terrainProvider}=await import('/terrain/provider.js');
      await prepareLocal();
      const real=window.fetch;
      window.fetch=(url,...args)=>{
        const match=String(url).match(/terrarium\\/(.*)\\.png$/);
        if(!match)return real(url,...args);
        const bytes=localDEM(match[1]);
        if(!bytes)throw Error('No sample '+match[1]);
        return Promise.resolve(new Response(bytes,{headers:{'Content-Type':'image/png'}}));
      };
      const game=terrainProvider({TerrainProvider:{},CustomHeightmapTerrainProvider:class{constructor(o){this.callback=o.callback}}},null,false);
      const cases=[];
      for(let z=0;z<=4;z++)for(let x=0;x<2**(z+1);x++)for(let y=0;y<2**z;y++)cases.push([z,x,y]);
      for(const [lon,lat] of [[6.911,45.926],[-70.011,-32.653],[-43.25,-22.93]])
        for(let z=5;z<=18;z++)cases.push([z,...ref.tileAt(lon,lat,z)]);
      for(const lat of [-89,89])for(const z of [8,13])cases.push([z,...ref.tileAt(115,lat,z)]);
      const mismatches=[],missing=[],output=new Uint8Array(cases.length*65*65*4);
      let i=0;
      for(const [z,x,y] of cases){
        try{
          const grid=await ref.measuredGrid(z,x,y,{model:true});
          const g=await reg.regionalGuide(grid,z);
          const a=await model.modelTile(g,{bathy:false,strength:.65,calibrated:true});
          const refBytes=new Uint8Array((await reg.regionalTile(a,x,y,z,true)).buffer);
          const gameBytes=new Uint8Array((await game.provider.callback(x,y,z)).buffer);
          if(refBytes.length!==gameBytes.length||refBytes.some((b,j)=>b!==gameBytes[j]))mismatches.push([z,x,y]);
          output.set(gameBytes,i);i+=gameBytes.length;
        }catch(e){missing.push([z,x,y,e.message])}
      }
      const digest=await crypto.subtle.digest('SHA-256',output.subarray(0,i));
      return {cases:cases.length,heights:i/4,bytes:i,mismatches,missing,sha256:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')};
    }""")
    print(json.dumps(result))
    assert not result['mismatches'] and not result['missing']
    assert result['cases']==728 and result['heights']==3075800
    # Baseline at hopping-dungeon f8c1162, before grass and water integration.
    assert result['sha256']=='3f0e9e3efd50f93d2bdb0c0840637eaf795626cfceef0fcb194ae3e24e43d0fd'
    b.close()
server.shutdown()
