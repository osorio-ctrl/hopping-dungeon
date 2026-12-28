"""Exercise the in-game forest from ground to aerial view using the offline build."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path('outputs/woods')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
        args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=browser.new_page(viewport={'width':720,'height':480},offline=True,is_mobile=True,has_touch=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:900]))
    page.on('console',lambda e:print(e.text[:600],flush=True) if e.type in ['error','warning'] else None)
    url=Path('outputs/Hopping-Dungeon-3D.html').resolve().as_uri()
    page.goto(url+'?offline&debug&lat=-2.6&lon=-60.21&hour=9.5&date=2026-03-20&block=2&range=24')
    page.wait_for_function('''()=>window.hopping&&hopping.flora.info.mapRevision>0&&hopping.flora.info.submitted>0&&
        hopping.scene.canvas.dataset.ready&&hopping.character.model.ready''',timeout=120000)
    page.evaluate("""()=>{
        document.getElementById('freeCamera').click();
        document.body.classList.add('clean');
        document.getElementById('cloudAmount').value=0;
    }""")
    for name,altitude,heading,pitch in [('floor',2,1.5,-.12),('glade',4,2.8,-.22),('branches',2,1.5,1.31),('trees',94,.2,-1.25),('high',740,.2,-.68),('regional',12300,.2,-.97)]:
        page.evaluate("""([altitude,heading,pitch])=>{
          const p=hopping.state;
          Object.assign(p.free,{lon:p.lon,lat:p.lat+.000038,altitude:65.5+altitude,heading,pitch});
        }""",[altitude,heading,pitch])
        page.evaluate("""()=>new Promise(done=>{let n=11;function step(){if(--n>0)requestAnimationFrame(step);else done()}step()})""")
        if name=='high':
            page.wait_for_function('()=>hopping.flora.info.groves>0&&hopping.flora.info.submitted>0')
        print(name,page.evaluate("hopping.flora.info"),errors,flush=True)
        page.screenshot(path=out/(name+'.png'),timeout=90000)
        assert not errors and page.evaluate("document.querySelector('#message').hidden")
    browser.close()
