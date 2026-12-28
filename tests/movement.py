"""Run after npm run standalone. Check two simultaneous touches, keys and transitions."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright


def exercise(browser, sea):
    page = browser.new_page(viewport={'width': 385, 'height': 680},
                            offline=True, has_touch=True, is_mobile=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:500]))
    page.on('console', lambda m: errors.append(m.text[:500]) if m.type == 'error' else None)
    url = Path('outputs/Hopping-Dungeon-3D.html').resolve().as_uri()
    page.goto(url + '?offline&debug&hour=12&date=2026-06-20&block=3' +
              ('&lon=-70&lat=16' if sea else ''), wait_until='domcontentloaded')

    def wait(condition):
        page.wait_for_function('()=>window.hopping&&(' + condition + ')', timeout=90000)
        assert not errors, errors

    wait("hopping.character.model?.ready && document.body.classList.contains('playing')")
    page.evaluate("""() => {
      window.framesSeen = [];
      hopping.scene.postRender.addEventListener(()=>{
        const {action, speed, lift} = hopping.state.body;
        framesSeen.push({action, speed, lift, clip:document.querySelector('#action').dataset.active});
      });
    }""")
    touch = page.context.new_cdp_session(page)

    def send(event, *points):
        touch.send('Input.dispatchTouchEvent', {'type': event, 'touchPoints': [
            {'id': i, 'x': x, 'y': y} for i, (x, y) in enumerate(points)]})

    page.tap('#sprint')
    stick = page.locator('#mageStick').bounding_box()
    forward = (stick['x'] + stick['width']/2, stick['y'] + 5)
    send('touchStart', forward)
    wait('framesSeen.some(f=>f.speed>3 && f.clip==="Swim")' if sea else
         'framesSeen.some(f=>f.speed>6 && f.clip==="Run")')
    jump = page.locator('#jump').bounding_box()
    send('touchStart', forward, (jump['x'] + 34, jump['y'] + 35))
    wait('framesSeen.some(f=>f.speed>6)' if sea else
         'framesSeen.some(f=>f.lift>0 && f.clip==="Jump")')
    send('touchEnd', forward)
    send('touchEnd')
    page.tap('#sprint')
    page.keyboard.down('a')
    wait('framesSeen.some(f=>f.speed>0 && f.speed<3)' if sea else
         'framesSeen.some(f=>f.action==="Walk")')
    page.keyboard.up('a')
    if not sea:
        page.keyboard.press('c')
        wait('framesSeen.some(f=>f.clip==="Dodge")')
        wait('!hopping.state.body.roll')
        page.keyboard.press('Space')
        wait('hopping.state.body.lift>0')
    print('sea' if sea else 'land', page.evaluate(
        '()=>Array.from(new Set(framesSeen.map(f=>f.action)))'), flush=True)
    page.tap('#freeCamera')
    wait("hopping.state.free && !document.body.classList.contains('playing')")
    assert page.locator('#flightStick').is_visible()
    assert not page.locator('#mageStick').is_visible()
    page.tap('#freeCamera')
    wait("!hopping.state.free && !hopping.state.body.lift")
    page.tap('#grimoire')
    page.tap('#equip')
    page.keyboard.press('r')
    wait('hopping.spells.casts.length>0')
    page.tap('#grimoire')
    page.tap('#unequip')
    assert page.locator('#distance').is_visible()
    assert not errors, errors
    print('Camera, spell and zoom OK', flush=True)
    page.close()


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
        args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    for scene in sys.argv[1:] or ['land', 'sea']:
        exercise(browser, scene == 'sea')
    browser.close()
