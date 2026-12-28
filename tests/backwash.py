"""Run the packaged game with the Corsica --tides fixture, then move the mage."""
import base64
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path('outputs/backwash')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
        args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=browser.new_page(viewport={'width':393,'height':852},offline=True,is_mobile=True,has_touch=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:250]))
    page.goto(Path(sys.argv[1]).resolve().as_uri()+'?offline&debug&lon=9.1394&lat=41.3883&range=135&heading=0&tilt=29&block=2')
    page.wait_for_function('window.hopping?.shore.fluid?.time>9 && hopping.scene.globe.tilesLoaded && !hopping.shore.info.pending',timeout=120000)
    # Follow the southern wet line on a fixed world transect over a complete cycle.
    data=page.evaluate("""async()=>{
      const {shore,water,state,widget,scene}=hopping;
      widget.useDefaultRenderLoop=false;
      const real=performance.now.bind(performance);
      let clock=real();
      async function advance(capture=false){
        clock+=240;
        performance.now=()=>clock;
        try {widget.render()} finally {performance.now=real}
        const png=capture?scene.canvas.toDataURL().split(',')[1]:null;
        await new Promise(r=>setTimeout(r,25));
        return png;
      }
      const frames=[];
      for(let step=0;step<46;step++){
        const {time,depth}=shore.fluid;
        let y=50;
        while(y<69&&depth[129*y+64]>.08)y++;
        frames.push({time,y,png:await advance(true)});
      }
      const before=water.info.direction;
      state.lat+=.00036;
      for(let step=0;step<6;step++)await advance();
      return {frames,before,after:water.info.direction,active:shore.info.active};
    }""")
    for i,f in enumerate(data['frames']):
        png=base64.b64decode(f.pop('png'))
        assert len(png)>5000
        (out/f'corsica-{i}.png').write_bytes(png)
    line=[f['y'] for f in data['frames']]
    print(line, data['before'], data['after'], errors)
    assert max(line)-min(line)>=1 and any(a>b for a,b in zip(line,line[1:])) and any(a<b for a,b in zip(line,line[1:]))
    assert data['active'] and sum(a*b for a,b in zip(data['before'],data['after']))>.97
    assert not errors
    browser.close()
