"""Exercise the shared terrain shader in a real grass draw, on the mobile start screen."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path('outputs/sky')
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
        args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page(viewport={'width': 393, 'height': 697},
                            offline=True, is_mobile=True, has_touch=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:600]))
    page.on('console', lambda e: errors.append(e.text[:600]) if e.type == 'error' else None)
    page.goto(Path('outputs/Hopping-Dungeon-3D.html').resolve().as_uri() +
              '?offline&debug&lat=45.9260&lon=6.9110&range=24&block=2')
    def check(condition):
        page.wait_for_function("""() => document.querySelector('#message').textContent.includes('Error del visor')
            || (window.hopping && (""" + condition + '))', timeout=90000)
        assert not errors, errors
        assert page.evaluate("document.querySelector('#message').hidden")
    check("hopping.grass.info.submitted > 0 && hopping.scene.canvas.dataset.ready")
    page.wait_for_timeout(900)
    print(page.evaluate("hopping.grass.info"), flush=True)
    page.screenshot(path=out/'pradera.png')
    page.tap('#meadow')
    check('hopping.grass.info.submitted === 0')
    before = page.evaluate("Object.values(hopping.scene.globe.material.uniforms.sunWorld)")
    page.evaluate("""() => {
        const hour = document.getElementById('hour');
        hour.value = '510';
        hour.dispatchEvent(new Event('input'));
    }""")
    page.tap('#meadow')
    check('hopping.grass.info.submitted > 0')
    after = page.evaluate("Object.values(hopping.scene.globe.material.uniforms.sunWorld)")
    assert sum(abs(a-b) for a,b in zip(before,after)) > 1
    page.screenshot(path=out/'pradera-manana.png')
    assert not errors, errors
    browser.close()
