"""Compose playable-scale art boards from the generated layers using the real renderer."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

out = Path(__file__).parent / "concepts"
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    page = browser.new_page(viewport={"width": 1600, "height": 1000})
    page.goto("http://127.0.0.1:5180/illustrated.html")
    page.wait_for_selector("#bar button")
    page.evaluate("""async () => {
      const {Painter} = await import('/src/illustrated/paint.ts')
      const {town,holme,scenery,load,draw,images} = await import('/src/illustrated/world.ts')
      await load()
      const canvas = document.createElement('canvas')
      document.body.replaceChildren(canvas)
      const brush = new Painter(canvas)
      window.board = place => {
        const p = {x:place==='town'?35:32.5,y:place==='town'?22:36,cls:'magiker',weapon:'staff',pet:'hund'}
        brush.reset(p.x,p.y)
        if(place==='cast'){
          const c=brush.c
          c.setTransform(1,0,0,1,0,0)
          c.drawImage(images.sky,0,0,1600,1000)
          c.fillStyle='#06182677'
          c.fillRect(0,0,1600,1000)
          const ids=['magiker','vaktare','krigare','helare','sigrun','stina','heimdall','hird',
                     'sjodraug','draugbage','draugkung','hund']
          ids.forEach((id,i)=>draw(c,id,200+400*(i%4),310+320*Math.floor(i/4),id==='hund'?180:275))
        }else{
          const scene=scenery(place==='town'?town:holme).map(s=>({...s,label:''}))
          brush.render(p,place,scene,undefined,1,0,false)
        }
      }
    }""")
    for scene in ['town', 'holme', 'cast']:
        page.evaluate("name => window.board(name)", scene)
        page.screenshot(path=out / (scene+'.jpg'), quality=95)
    browser.close()
