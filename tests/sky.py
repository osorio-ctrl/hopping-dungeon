"""WebGL smoke and visual checks on the portable game, without remote tiles."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
out=Path('outputs/sky')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
        args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=browser.new_page(viewport={'width':800,'height':500},offline=True,is_mobile=True,has_touch=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:250]))
    page.on('console',lambda e:print(e.type,e.text[:900],flush=True) if e.type in ('warning','error') else None)
    page.goto(Path('outputs/Hopping-Dungeon-3D.html').resolve().as_uri()+'?offline&debug&lon=-70&lat=16&range=80&heading=270&date=2026-03-20&hour=18&sky=10&cloud=cu&cover=58&block=2')
    page.wait_for_timeout(2400)
    print(page.evaluate('''()=>[document.querySelector('#message').innerText,window.hopping?.dome.info.cloud.band,window.hopping?.state.air,window.hopping?.scene.camera.pitch]'''),errors,flush=True)
    page.wait_for_function("document.querySelector('canvas[data-ready]')",timeout=45000)
    page.keyboard.press('h')
    def shot(name,actions=''):
        page.evaluate('''()=>{const el=id=>document.getElementById(id);
          function input(id,value){el(id).value=value;el(id).dispatchEvent(new Event("input"))}
          function moment(key){document.querySelector('[data-moment="'+key+'"]').click()}
        '''+actions+'}')
        page.wait_for_timeout(430)
        page.screenshot(path=out/(name+'.png'))
        print(name,page.evaluate('()=>[hopping.scene.camera.pitch,hopping.dome.info.cloud.band]'),flush=True)
    page.wait_for_timeout(1200)
    shot('ocaso')
    shot('rosa',"input('hour',1098);input('cloudAmount',48)")
    shot('dia',"input('hour',780);input('skyAngle',22)")
    shot('dorado',"input('cloudKind','ac');input('hour',1071);input('skyAngle',14);input('cloudAmount',56)")
    shot('cirros',"input('cloudKind','ci');input('hour',1075)")
    shot('paleta',"input('shade','#4943aa');input('horizon','#e77b52');input('light','#ff9991');el('savePalette').click()")
    assert page.evaluate("JSON.parse(localStorage.getItem('hd-sky-v1'))['1075'].length===7")
    page.evaluate("document.getElementById('resetPalette').click()")
    shot('noche',"el('skyDate').value='2026-01-03';el('skyDate').onchange();moment('night');input('cloudAmount',0);el('lens').click()")
    shot('sol',"input('hour',720);input('target',0);el('target').onchange();el('lens').click()")
    shot('panel',"el('restoreSky').click();el('cloud').click()")
    shot('orbita',"el('closeSky').click();el('far').click();input('cloudKind','auto');input('cloudAmount',53);hopping.state.range=30000000")
    page.set_viewport_size({'width':393,'height':852})
    shot('vertical',"el('cloud').click();el('near').click();hopping.state.range=24;moment('set')")
    shot('vertical2',"el('closeSky').click();el('frameSky').click();input('hour',870)")
    page.tap('#cloud')
    page.tap('[data-moment="rise"]')
    page.tap('#closeSky')
    assert page.evaluate("document.getElementById('skyPanel').hidden")
    assert not errors,errors
    assert page.evaluate("document.getElementById('message').hidden")
    browser.close()
