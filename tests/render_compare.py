"""Run the standalone game at fixed coordinates with a fixed animation clock.
Usage: python tests/render_compare.py outputs/ab/old.html old [--repair-mask]
Then run with a second build and compare the JSON and PNG files under outputs/ab.
"""
import base64
import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(__file__).resolve().parents[1] / 'outputs' / 'ab'
out.mkdir(exist_ok=True, parents=True)
build, label = Path(sys.argv[1]).resolve(), sys.argv[2]
cases = {
    'pradera': 'range=24',
    'mar': 'lon=-70&lat=16&range=24&heading=0&tilt=24',
    'alpes': 'range=850&heading=7&tilt=24',
    'orbita': 'range=20500000&heading=7&tilt=24',
}

if '--coasts' in sys.argv:
    cases = {
        'fiordo': 'lon=-52.8873&lat=70.8345&range=125&tilt=54&heading=143',
        'italia': 'lon=12.5892&lat=41.4867&range=138&tilt=62&heading=40&block=1',
        'hielo': 'lon=-49.6998&lat=71.0494&range=64&tilt=55&heading=-70',
        'valle': 'lon=6.5813&lat=44.8875&range=8700&tilt=44&heading=-40',
        'cordillera': 'lon=6.5976&lat=44.9034&range=124800&tilt=43&heading=-40',
    }

if '--tides' in sys.argv:
    cases = {
        'corsica': 'lon=9.1394&lat=41.3883&range=135&heading=0&tilt=29&block=2',
        'leman': 'lon=6.5&lat=46.45&range=135&heading=0&tilt=29&block=2',
        'sumatra': 'lon=95.9381&lat=4.2974&range=78&heading=-40&tilt=46&block=1',
        'nz53': 'lon=178.7381&lat=-37.7478&range=53900&heading=145&tilt=52&block=2',
        'nz18': 'lon=178.7381&lat=-37.7478&range=18700&heading=145&tilt=52&block=2',
        'nz3': 'lon=178.6362&lat=-37.7533&range=3600&heading=145&tilt=21&block=2',
    }

if '--seams' in sys.argv:
    cases = {
        'alpine': 'lon=7.5452&lat=45.9951&range=233&block=1&tilt=23&heading=215',
        'reverse': 'lon=7.5452&lat=45.9951&range=233&block=1&tilt=23&heading=35',
    }

if '--stripes' in sys.argv:
    cases = {
        'llanura': 'lon=-65.4153&lat=-27.5558&range=272&block=1&tilt=31&heading=-26',
        'meseta': 'lon=91.4714&lat=38.5976&range=692100&block=2&tilt=31&heading=-40',
    }

# Fix only the simulation clock while terrain loads. The final frames use
# identical timestamps for vegetation, sprite bobbing, water and camera.
init = """
window.queries=0;
Object.defineProperty(window, 'hopping', {configurable:true,set(game){
  Object.defineProperty(window,'hopping',{value:game});
  const g=game.scene.globe, get=g.getHeight.bind(g);
  g.getHeight=p=>{queries++;return get(p)};
  const wave=game.water.tick;
  window.waveTime=20000;
  game.water.tick=(s,h,t)=>wave(s,h,waveTime);
}});
"""
repair = """
const proto=WebGL2RenderingContext.prototype, upload=proto.texImage2D;
proto.texImage2D=function(...args){
  if(args[2]===this.RED && args[7]===this.UNSIGNED_BYTE)args[2]=this.R8;
  return upload.apply(this,args);
};
"""
measure = """async()=>{
  const {widget,scene,grass,water}=hopping, globe=scene.globe;
  widget.useDefaultRenderLoop=false;
  const gl=scene.context._gl, firstError=gl.getError();
  let triangles=0;
  const chunks=globe._surface._tilesToRender.slice().sort((a,b)=>a.level-b.level||a.x-b.x||a.y-b.y);
  const arrays=[];
  for(const tile of chunks){
    const mesh=tile.data.renderedMesh;
    triangles+=mesh.indices.length/3;
    arrays.push(new Int32Array([tile.level,tile.x,tile.y]),mesh.vertices,mesh.indices);
  }
  const digest=await crypto.subtle.digest('SHA-256',await new Blob(arrays).arrayBuffer());
  const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  const now=performance.now.bind(performance);
  // A nominally flat ocean has submillimetre chord error depending on
  // offscreen tile readiness. Pin the target to sea level for both builds.
  const p=Cesium.Cartographic.fromDegrees(hopping.state.lon,hopping.state.lat);
  const height=globe.getHeight(p);
  if(hopping.heights && hopping.heights.get(p)!==height)throw Error('Stale player height');
  if(hopping.state.lon===-70){
    const look=scene.camera.lookAt.bind(scene.camera);
    const target=Cesium.Cartesian3.fromDegrees(-70,16,0);
    scene.camera.lookAt=(_,offset)=>look(target,offset);
  }
  let tick=1e6,begin;
  const updateTimes=[];
  scene.preUpdate.addEventListener(()=>updateTimes.push(now()-begin));
  function frame(){
    begin=now();
    performance.now=()=>tick;
    try {widget.render()} finally {performance.now=now}
    tick+=160;
  }
  frame();frame();
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  updateTimes.length=0;
  let images=[];
  const times=[];
  queries=0;
  for(let i=0;i<8;i++){
    window.waveTime+=80;
    if(window.yieldToWorkers)await new Promise(r=>setTimeout(r,10));
    const start=now();
    frame();
    const pixel=new Uint8Array(4);
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    times.push(Math.round((now()-start)*10)/10);
    if(i===0||i===7)images.push(scene.canvas.toDataURL('image/png').split(',')[1]);
  }
  return {images,queries,times,updateTimes,height,hash,triangles,tiles:chunks.length,firstError,error:gl.getError(),
    instances:grass.info.instances,submitted:grass.info.submitted,water:water.info.frames,eye:Array.from(scene.camera.positionWC?Cesium.Cartesian3.pack(scene.camera.positionWC,[]):[])};
}"""

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
        args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    for name, query in cases.items():
        if len(sys.argv)>3 and not (name in sys.argv or '--all' in sys.argv):
            continue
        page=browser.new_page(viewport={'width':393,'height':852},offline=True,is_mobile=True,has_touch=True)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)[:250]))
        page.on('console',lambda m: print(m.type,m.text[:200],flush=True) if m.type in ('error','warning') else None)
        page.add_init_script(init+(repair if '--repair-mask' in sys.argv else ''))
        if '--tides' in sys.argv:
            page.add_init_script('window.yieldToWorkers=true')
        page.goto(build.as_uri()+'?offline&debug&'+query)
        page.wait_for_selector('[data-ready=true]',timeout=55000)
        page.wait_for_function('''coasts=>{
          const {grass,scene,terrain}=hopping;
          const ready=scene.globe.tilesLoaded;
          if(!coasts)return ready && terrain.stream.snapshot().pending===0 &&
            (!grass.info.planned || (grass.info.chunks>=grass.info.planned && !grass.info.pending));
          // Cesium can keep speculative neighbours queued at high latitudes.
          // Require an unchanged visible set and no outstanding terrain jobs.
          const tiles=scene.globe._surface._tilesToRender;
          const key=tiles.map(t=>[t.level,t.x,t.y].join('/')).sort().join(',');
          if(!key || key!==window.visible || terrain.stream.snapshot().pending){
            window.visible=key;
            window.lastVisibleChange=performance.now();
            return false;
          }
          return (ready || performance.now()-window.lastVisibleChange>4000) &&
            !grass.info.pending && !hopping.shore?.info.pending;
        }''',arg=any(flag in sys.argv for flag in ('--coasts','--seams','--stripes','--tides')),polling=250,timeout=130000)
        page.wait_for_timeout(1600)
        if '--tides' in sys.argv and name in ('sumatra','corsica'):
            page.wait_for_function('hopping.shore.fluid?.time>5',timeout=60000)
        record=page.evaluate(measure)
        if '--tides' in sys.argv:
            record['shore']=page.evaluate('hopping.shore.info')
            record['direction']=page.evaluate('hopping.water.info.direction')
            record['lake']=page.evaluate('hopping.state.lake')
            if name in ('sumatra','corsica'):
                assert record['shore']['active'] and record['water']>=8
                assert page.evaluate("""()=>hopping.climate.info.threaded && hopping.shore.info.threaded &&
                    hopping.water.info.direction.reduce((s,v,i)=>s+v*hopping.water.info.wind[i],0)>.95*Math.hypot(...hopping.water.info.wind)""")
            if name=='leman':
                assert record['lake'] and record['water']>=8 and record['submitted']==0

        if '--seams' in sys.argv:
            record['joins']=page.evaluate('hopping.joins')
            if record['joins'] is not None:
                assert record['joins']['active'] and record['joins']['joined']>0 and record['joins']['faces']>0
                assert page.evaluate('''()=>{
                  const provider=hopping.scene.globe._surface._tileProvider;
                  const draws=provider._drawCommands.slice(0,provider._usedDrawCommands);
                  return draws.every(cmd=>cmd.shaderProgram.vertexShaderSource.sources.some(s=>s.includes('seamHD')));
                }''')
        if '--coasts' in sys.argv:
            record['shore']=page.evaluate('hopping.shore?.info')
            assert page.evaluate('!!hopping.scene.globe._surface._tileProvider.materialUniformMap')
            if name in ('fiordo','italia') and record['shore']:
                assert record['shore']['active']
        for i,b64 in enumerate(record.pop('images')):
            (out/f'{label}-{name}-{i}.png').write_bytes(base64.b64decode(b64))
        print(name,record,errors,flush=True)
        (out/f'{label}-{name}.json').write_text(json.dumps(record))
        assert not errors and not record['error']
        assert name!='pradera' or record['instances']>5000
        assert name!='mar' or record['water']>=8
        page.close()
    browser.close()
