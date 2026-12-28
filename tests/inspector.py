"""Render both foliage LODs for each species in the embedded, offline viewer."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
out=Path('outputs/extended')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    pg=b.new_page(viewport=dict(width=393,height=780),is_mobile=True,has_touch=True,offline=True)
    errors=[]
    pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.on('console',lambda m:print(m.text[:500],flush=True) if m.type=='error' else None)
    pg.goto(Path('outputs/Hopping-Dungeon-3D.html').resolve().as_uri()+'?offline&debug&lat=-2.6&lon=-60.21&hour=10&block=3')
    pg.wait_for_function("()=>window.hopping&&hopping.flora.info.site",timeout=120000)
    pg.tap('#leaves')
    pg.wait_for_timeout(1600)
    print(pg.locator('#notice').text_content(),errors,flush=True)
    pg.screenshot(path=out/'viewer.png')
    pg.locator('#spinTree').click()
    pg.set_viewport_size(dict(width=1070,height=730))
    pg.wait_for_timeout(350)
    pg.screenshot(path=out/'wide.png')
    pg.set_viewport_size(dict(width=320,height=512))
    result=pg.evaluate("""async()=>{
      const root=[...document.body.children].find(el=>el.shadowRoot?.querySelector('#zone')).shadowRoot;
      const c=root.querySelector('canvas'),q=id=>root.getElementById(id);
      const frame=()=>new Promise(requestAnimationFrame);
      let total=0;
      for(let g=1;g<=14;g++){
        q('zone').value=g;q('zone').onchange();
        for(let i=0;i<10;i++){
          q('species').value=i;q('species').onchange();
          for(const mode of ['near','far']){
            if(c.dataset.detail!==mode)q('detail').click();
            do{await frame();}while(!q('notice').hidden&&q('notice').textContent.includes('Cargando'));
            if(+c.dataset.model!==g*10+i||c.dataset.detail!==mode||+c.dataset.vertices<=0||!q('notice').hidden)throw Error([g,i,mode,q('notice').textContent]);
            total++;
          }
        }
      }return total;
    }""")
    print(result,errors,flush=True)
    assert result==280 and not errors
    pg.tap('#close')
    pg.wait_for_function('()=>hopping.widget.useDefaultRenderLoop')
    b.close()
