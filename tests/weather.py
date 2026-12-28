"""Run after npm run standalone and node tests/coast-fixtures.mjs outputs/Hopping-Dungeon-3D.html weather."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

output = Path(__file__).resolve().parents[1] / 'outputs'
folder = output/'weather'
folder.mkdir(exist_ok=True)
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
        args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page(viewport=dict(width=393, height=852), offline=True, is_mobile=True, has_touch=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:300]))
    page.on('console', lambda m: errors.append(m.text[:300]) if m.type == 'error' else None)
    page.goto((output/'coast/weather.html').as_uri()+'?debug&lon=12.5892&lat=41.4867&range=138&tilt=62&heading=40&block=2')
    def wait(expr):
        try:
            page.wait_for_function(expr,timeout=90000)
        except Exception:
            print(errors[:3],page.locator('#message').text_content()[:250])
            raise
    wait('window.hopping && hopping.shore.fluid?.time>5 && hopping.water.info.frames>3')
    print(page.evaluate('''() => {
      const f=hopping.shore.fluid;
      return [f.time,Math.max(...f.foam),f.bed.filter((z,i)=>z>=0&&f.wet[i]>.1).length,
        hopping.water.info.wind, hopping.state.air];
    }'''))
    wait('hopping.shore.fluid?.foam.some(v=>v>.02)')
    page.screenshot(path=folder/'playa.png')
    page.locator('#weather').click()
    wait('hopping.scene.globe.material.uniforms.microWeight===1')
    assert page.evaluate('hopping.state.air.u===hopping.scene.globe.material.uniforms.airWind.x')
    page.locator('#variable').select_option('humedad')
    wait("document.querySelector('#metric').textContent.startsWith('Humedad')")
    page.screenshot(path=folder/'humedad.png')
    page.locator('#help').click()
    page.get_by_role('button',name='Borrasca').click()
    page.locator('#variable').select_option('viento')
    wait("hopping.state.range>3399000 && document.querySelector('#currents path').getAttribute('d')?.length>80")
    page.wait_for_timeout(1300)
    page.screenshot(path=folder/'borrasca.png')
    page.locator('#layer').select_option('2')
    wait("document.querySelector('#airStats').textContent.endsWith('300 hPa')")
    page.locator('#variable').select_option('temperatura')
    wait("document.querySelector('#metric').textContent.startsWith('Temperatura')")
    page.screenshot(path=folder/'altura.png')
    page.locator('#weather').click()
    assert page.evaluate('hopping.scene.globe.material.uniforms.airOverlay===0 && document.querySelectorAll("canvas").length===1')
    assert not errors,errors[:3]
    browser.close()
