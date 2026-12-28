"""Mobile touch and keyboard regression test for the portable Cesium game."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path('outputs/camera')
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
        args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page(viewport={'width':393, 'height':697},
                            offline=True, is_mobile=True, has_touch=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:600]))
    page.on('console', lambda e: errors.append(e.text[:600]) if e.type == 'error' else None)
    page.goto(Path('outputs/Hopping-Dungeon-3D.html').resolve().as_uri() +
              '?offline&debug&hour=12&date=2026-06-20&block=2')
    def check(condition):
        page.wait_for_function("""() => document.querySelector('#message').textContent.includes('Error del visor')
            || (window.hopping && (""" + condition + '))', timeout=90000)
        assert not errors, errors
    def shot(name):
        page.screenshot(path=out/(name+'.png'))
        print(name, page.evaluate('''() => {
          const {camera}=hopping.scene, f=hopping.state.free;
          return [camera.pitch, camera.heading, f?.clearance, f?.lon, f?.lat];
        }'''),flush=True)
    def player():
        return page.evaluate('() => {const s=hopping.state; return [s.lon,s.lat,s.heading,s.range,s.tilt]}')
    touch = page.context.new_cdp_session(page)
    def send(event,*points):
        touch.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':[
            {'id':i,'x':x,'y':y} for i,(x,y) in enumerate(points)]})
    check("hopping.grass.info.submitted > 0 && hopping.scene.canvas.dataset.ready")
    shot('follow')
    home=player()
    page.tap('#freeCamera')
    check('hopping.state.free && document.querySelector("#bearingFree").value')
    shot('free')
    send('touchStart',(144,490))
    send('touchMove',(322,170))
    send('touchEnd')
    check('hopping.scene.camera.pitch>1.4')
    shot('sky')
    page.tap('#level')
    check('Math.abs(hopping.scene.camera.pitch)<0.001')
    lift0=page.evaluate("hopping.state.free.altitude")
    send('touchStart',(351,541))
    check('hopping.state.free.altitude>'+str(lift0+.3))
    send('touchEnd')
    point0=page.evaluate("hopping.state.free.lon")
    send('touchStart',(65,620))
    send('touchMove',(65,585))
    send('touchStart',(65,585),(245,260))
    send('touchMove',(65,585),(155,350))
    check('hopping.state.free.lon!=='+str(point0)+' && hopping.scene.camera.pitch<-.5')
    send('touchEnd')
    shot('flight')
    assert player()==home
    page.tap('#freeCamera')
    check('!hopping.state.free && hopping.grass.info.submitted>0')
    assert player()==home
    shot('return')
    page.set_viewport_size({'width':800,'height':430})
    page.keyboard.press('f')
    check('hopping.state.free')
    page.mouse.move(275,300)
    page.mouse.down()
    page.mouse.move(500,100,steps=2)
    page.mouse.up()
    check('hopping.scene.camera.pitch>0')
    shot('landscape')
    start=page.evaluate('hopping.state.free.altitude')
    page.keyboard.down('w')
    check('hopping.state.free.altitude>'+str(start+.3))
    page.keyboard.up('w')
    page.keyboard.press('Escape')
    check('!hopping.state.free')
    assert player()==home
    assert not errors, errors
    browser.close()
