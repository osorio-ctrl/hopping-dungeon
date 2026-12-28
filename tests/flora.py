"""Exercise real Cesium vegetation draws and the catalog in the offline viewer."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path('outputs/flora')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
        args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=browser.new_page(viewport={'width':393,'height':697},offline=True,is_mobile=True,has_touch=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:900]))
    page.on('console',lambda e:print(e.text[:700],flush=True) if e.type in ['error','warning'] else None)
    url=Path('outputs/Hopping-Dungeon-3D.html').resolve().as_uri()
    for name,x,y in [('amazon',-60.21,-2.6),('alps',6.911,45.926),('savanna',35,-2.4)]:
        page.goto(url+f'?offline&debug&lat={y}&lon={x}&range=24&hour=12&date=2026-03-20&block=2')
        page.wait_for_function('''()=>document.querySelector('#message').textContent.includes('Error del visor')
            || (window.hopping && hopping.flora.info.submitted>0 && hopping.scene.canvas.dataset.ready)''',timeout=90000)
        page.evaluate("()=>new Promise(r=>{let n=14;function frame(){if(--n>0)requestAnimationFrame(frame);else r()} frame()})")
        page.wait_for_function('''()=>hopping.flora.info.submitted>0 && hopping.character.model.ready &&
          Math.abs(hopping.flora.info.floor-parseFloat(document.querySelector('#stats small').textContent.replace(/[^0-9]/g,'')))<3''',timeout=100000)
        print(name,page.evaluate('hopping.flora.info'),errors,flush=True)
        page.screenshot(path=out/(name+'.png'))
        assert not errors and page.evaluate("document.querySelector('#message').hidden")
    page.tap('#help')
    page.tap('#botany')
    page.wait_for_selector('#guide article')
    assert page.locator('#guide select').input_value()=='7'
    assert page.locator('#guide article').count()==10
    page.screenshot(path=out/'book.png')
    browser.close()
