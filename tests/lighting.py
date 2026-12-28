"""Read the actual WebGL cloud transmittance target, at noon and in moonlight."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

out=Path('outputs/extended')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
        args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=browser.new_page(viewport=dict(width=520,height=360),offline=True,is_mobile=True,has_touch=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:print(m.text[:400]) if m.type=='error' else None)
    page.goto(Path('outputs/Hopping-Dungeon-3D.html').resolve().as_uri()+'?offline&debug&lon=-70&lat=16&range=80&heading=100&date=2026-01-03&hour=9&sky=22&cloud=cu&cover=58&block=2')
    page.wait_for_function("()=>window.hopping&&hopping.water.info.frames>=2&&document.querySelector('canvas[data-ready]')",timeout=120000)
    page.keyboard.press('h')
    def sample(name):
        values=page.evaluate("""()=>{const h=hopping,context=h.scene.context,tex=h.scene.postProcessStages.getOutputTexture('HDTransmission');
          const fb=new Cesium.Framebuffer({context,colorTextures:[tex],destroyAttachments:false});
          const px=context.readPixels({framebuffer:fb,width:tex.width,height:tex.height});fb.destroy();
          const values=px.filter((v,i)=>i%4===0);
          return {min:Math.min(...values),max:Math.max(...values),levels:new Set(values).size,
            travel:h.dome.info.cloud.driftLow,base:h.dome.info.cloud.band.x,
            wind:h.water.info.wind,waves:h.water.info.direction,source:h.dome.info.source,
            frames:h.water.info.frames}}""")
        print(name,values,errors,flush=True)
        page.screenshot(path=out/(name+'.png'))
        return values
    day=sample('day')
    page.evaluate("""()=>{document.getElementById('tempBias').value=-12;document.getElementById('skyDrift').value=24}""")
    page.wait_for_function('a=>hopping.water.info.frames>a.frames+6&&hopping.water.info.direction[0]!==a.waves[0]&&hopping.dome.info.cloud.band.x<a.base',arg=day,timeout=90000)
    cold=sample('cold')
    page.evaluate("""()=>{const el=document.getElementById('hour');el.value=1300;el.oninput();document.getElementById('track').click()}""")
    page.wait_for_function('()=>hopping.dome.info.source.moon&&hopping.dome.info.source.power>.01',timeout=60000)
    night=sample('night')
    page.evaluate("document.getElementById('cloudAmount').value=0")
    page.wait_for_function('()=>!hopping.dome.info.cloud.weather.x')
    clear=sample('clear')
    assert day['levels']>10 and night['levels']>10
    assert cold['travel']!=day['travel'] and cold['waves']!=day['waves']
    assert clear['min']==clear['max']==255 and not errors
    browser.close()
