"""Run after npm run standalone. Optionally set CHROMIUM_PATH."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

output = Path(__file__).resolve().parents[1] / "outputs"


def fly(browser, mobile):
    viewport = dict(width=393, height=852) if mobile else dict(width=1100, height=700)
    page = browser.new_page(viewport=viewport, offline=True, is_mobile=mobile, has_touch=mobile)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("requestfailed", lambda request: errors.append(request.url[:100]))
    page.goto((output / "Hopping-Dungeon-3D.html").as_uri() + "?debug&block=2&range=20500000&tilt=24&heading=7")
    page.wait_for_selector("[data-ready=true]", timeout=40000)
    # Cesium 1.127 exposes the visible quadtree tiles on the globe surface.
    page.evaluate("""() => {
      const {scene, state} = hopping;
      const camera = scene.camera, canvas = scene.canvas;
      window.stats = {frames:0, blank:0, changed:0};
      scene.postRender.addEventListener(() => {
        stats.frames++;
        if (!scene.globe._surface._tilesToRender.length) stats.blank++;
        if (scene !== hopping.scene || scene.camera !== camera ||
            scene.canvas !== canvas || scene.mode !== Cesium.SceneMode.SCENE3D ||
            scene.verticalExaggeration !== 1 || document.querySelectorAll("canvas").length !== 1)
          stats.changed++;
      });
    }""")

    def snap(name):
        prefix = "mobile-" if mobile else ""
        page.screenshot(path=output / (prefix + name + ".png"), timeout=60000)

    def wait(expression):
        page.wait_for_function(expression, timeout=100000)

    snap("orbita")
    page.locator("#near").click()
    wait("hopping.state.range < 25 && hopping.terrain.stream.snapshot().tileLevel >= 18")
    wait("Math.abs(parseInt(document.querySelector('#elevation').textContent.split(' ')[1])-2281)<5")
    wait("hopping.grass.info.instances > 5000")
    wait("hopping.grass.info.chunks >= 18")
    page.wait_for_timeout(1200)
    snap("mago")
    wait("hopping.grass.info.rays > 0 && hopping.grass.info.margin > 0")
    page.locator("#meadow").click()
    wait("hopping.scene.globe.material.uniforms.meadows === 0")
    page.locator("#meadow").click()
    wait("hopping.scene.globe.material.uniforms.meadows === 1")
    initial_heading = page.evaluate("hopping.state.heading")
    page.locator("#spin").click()
    wait(f"hopping.state.heading > {initial_heading} + 0.35")
    page.locator("#spin").click()
    assert page.locator("#spin").get_attribute("aria-pressed") == "false"
    if mobile:
        page.touchscreen.tap(180, 320)
    else:
        page.keyboard.down("w")
    wait("hopping.state.lat !== 45.926")
    page.keyboard.up("w")
    page.locator("#far").click()
    wait("hopping.state.range > 20000000")
    if not mobile:
        page.locator("#distance").evaluate("""el=>{
          el.value=282;
          el.dispatchEvent(new Event('input'));
        }""")
        wait("hopping.state.range < 860")
        page.wait_for_timeout(1900)
        snap("montenvers")
    wait("hopping.grass.info.instances === 0")
    # Jump only to select the sea test site. Descend with the same camera.
    page.evaluate("hopping.go(-70,16)")
    page.locator("#near").click()
    wait("hopping.state.range < 25 && hopping.water.info.frames>=4")
    wait("Math.abs(hopping.scene.globe.getHeight(Cesium.Cartographic.fromDegrees(-70,16)))<.01")
    assert page.evaluate("hopping.grass.info.instances===0 && hopping.water.info.supported")
    snap("caribe")
    frame=page.evaluate("hopping.water.info.frames")
    wait(f"hopping.water.info.frames>{frame}+3")
    # Compare a strip of open sea between frames, away from the HUD and boat.
    area=dict(x=75,y=160,width=200,height=86)
    before=page.screenshot(clip=area)
    page.wait_for_timeout(450)
    after=page.screenshot(clip=area)
    assert before!=after, "Water is static"
    stats = page.evaluate("stats")
    print(viewport, stats, flush=True)
    assert stats["frames"] > 10 and not stats["blank"] and not stats["changed"], stats
    assert not errors, errors
    page.close()


with sync_playwright() as playwright:
    for mobile in (False, True):
        browser = playwright.chromium.launch(
            executable_path=os.environ.get("CHROMIUM_PATH"),
            args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
        try:
            fly(browser, mobile)
        finally:
            browser.close()
