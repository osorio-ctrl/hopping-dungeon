"""Check the Chiquitano forest at the reported zoom, then walk without losing batches."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
out=Path("outputs/extended")
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=browser.new_page(viewport={'width':393,'height':685},is_mobile=True,has_touch=True,offline=True)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda m:print(m.text[:300],flush=True) if m.type=='error' else None)
    url=Path('outputs/Hopping-Dungeon-3D.html').resolve().as_uri()
    page.goto(url+'?offline&debug&lat=-14.5168&lon=-62.0092&range=10200&hour=10&date=2026-03-20&block=2&cover=43')
    page.wait_for_function("()=>window.hopping&&hopping.flora.info.groves>0&&hopping.flora.info.submitted>0",timeout=120000)
    print(page.evaluate("hopping.flora.info"),flush=True)
    page.screenshot(path=out/'distance.png',timeout=90000)
    page.evaluate("()=>{hopping.zoom(Math.log(195));hopping.state.range=195;hopping.state.tilt=55}")
    page.wait_for_function("()=>hopping.flora.info.detailed>0&&hopping.flora.info.groves>0",timeout=120000)
    page.screenshot(path=out/'woods.png',timeout=90000)
    page.evaluate("()=>{hopping.zoom(Math.log(24));hopping.state.range=24;hopping.state.tilt=15}")
    page.wait_for_function("()=>hopping.flora.info.groves<3500&&hopping.flora.info.detailed>0",timeout=120000)
    page.keyboard.down("w")
    values=page.evaluate("""()=>new Promise(done=>{
      const series=[];function frame(){
        series.push([hopping.flora.info.submitted,hopping.flora.info.detailed,hopping.state.lat]);
        if(series.length>=24)done(series);else requestAnimationFrame(frame);
      }frame()
    })""")
    page.keyboard.up("w")
    print(values,errors,flush=True)
    assert values[0][-1]!=values[-1][-1] and min(min(x[:2]) for x in values)>0 and not errors
    page.screenshot(path=out/'walk.png',timeout=90000)
    # Replay the final shader twice against identical depth, lighting and wind.
    diff=page.evaluate("""()=>{
        const h=hopping,context=h.scene.context,stage=h.scene.postProcessStages.getStageByName('HoppingPixel');
        function pixels(toggle){
          h.dome.info.cloud.weather.w=toggle;
          stage.execute(context,stage._colorTexture,stage._depthTexture,stage._idTexture);
          const fb=stage._command.framebuffer,tex=stage.outputTexture;
          return context.readPixels({framebuffer:fb,width:tex.width,height:tex.height});
        }
        const off=pixels(1),on=pixels(0);
        let darker=0,lighter=0;
        for(let i=0;i<on.length;i++){if(off[i]>on[i])darker++;if(off[i]<on[i])lighter++;}
        return {darker,lighter};
    }""")
    print("AO",diff,flush=True)
    assert diff['darker']>0 and diff['lighter']==0
    browser.close()
