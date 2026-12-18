"""Run against a fresh DEV_TELEPORT=1 pnpm illustrated server, never a saved world."""
import json
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

out = Path(__file__).parent / "screenshots"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'), args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={"width": 1024, "height": 640})
    page.set_default_timeout(90000)
    errors, sent = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    def observe(socket):
        if socket.url.endswith('/ws'):
            socket.on('framesent', lambda data: sent.append(json.loads(data)))
    page.on('websocket', observe)
    page.add_init_script("localStorage.setItem('varldstradet.helpSeen','1')")
    page.goto('http://127.0.0.1:5180/')
    page.locator('.card.new').click()
    page.locator('.picker input').fill('Saga')
    page.get_by_text('Spela!', exact=True).click()
    page.wait_for_function('window.varldstradet?.view().world')
    page.wait_for_function('varldstradet.view().skin?.tiles.size > 0')
    page.screenshot(path=out / 'client-town.jpg', quality=92)
    press = page.keyboard.press

    def move(key, facing):
        page.keyboard.down(key)
        page.wait_for_function('''facing => {
            const c=varldstradet.client,p=c.world.players[c.me];
            return p.moving && p.facing===facing
        }''', arg=facing)
        page.keyboard.up(key)
        page.wait_for_function('!varldstradet.client.world.players[varldstradet.client.me].moving')
        print(key, facing, flush=True)

    move('d', 'right')
    move('ArrowLeft', 'left')
    press('i')
    page.wait_for_function('varldstradet.view().uiOpen')
    press('Escape')
    page.wait_for_function('!varldstradet.view().uiOpen')
    page.keyboard.down('Shift')
    move('s', 'down')
    page.keyboard.up('Shift')

    # Visit the live island, including a class change and the Bifrost return.
    page.evaluate("""() => {
        varldstradet.net.send({t:'saga',a:'class',cls:'vaktare'});
        varldstradet.net.send({t:'dev',a:'decor'});
        varldstradet.net.send({t:'saga',a:'equip',slot:'weapon',item:'runsvard'});
        varldstradet.net.send({t:'holme',a:'visit'});
    }""")
    page.wait_for_function("varldstradet.view().area.startsWith('holme:')")
    page.wait_for_function("varldstradet.client.world.players[varldstradet.client.me].saga.gear.weapon==='runsvard'")
    page.evaluate("varldstradet.net.send({t:'dev',a:'warp',x:25,y:37})")
    page.wait_for_function("varldstradet.client.world.players[varldstradet.client.me].y>560")
    page.wait_for_timeout(1200)
    page.screenshot(path=out / 'client-holme.jpg', quality=92)
    page.evaluate("varldstradet.net.send({t:'dev',a:'warp',x:32,y:15})")
    page.wait_for_function("varldstradet.view().area==='farm'")
    print('Visited Holme and returned over Bifrost.', flush=True)
    # Use the actual game protocol for setup. The game server builds the route.
    page.evaluate("""() => {
        const {net}=varldstradet;
        net.send({t:'dev',a:'warp',x:32,y:21});
        net.send({t:'saga',a:'class',cls:'magiker'});
        net.send({t:'saga',a:'equip',slot:'weapon',item:null});
        net.send({t:'run',a:'start',level:1,companion:false});
    }""")
    page.wait_for_function("varldstradet.view().area.startsWith('saga:run')")
    page.wait_for_function("varldstradet.view().skin.tiles.size > 0")
    page.wait_for_timeout(1200)
    page.screenshot(path=out / 'client-crypt.jpg', quality=92)
    # Tab only cycles monsters within 12 tiles. Start close to a real generated pack.
    page.evaluate("""() => {
        const v=varldstradet.view(), mob=Object.values(v.world.animals)[0];
        varldstradet.net.send({t:'dev',a:'warp',x:Math.floor(mob.x/16),y:Math.floor(mob.y/16)});
    }""")
    page.wait_for_function("""() => {
        const v=varldstradet.view(),p=v.world.players[varldstradet.client.me];
        return Object.values(v.world.animals).some(a=>Math.hypot(a.x-p.x,a.y-p.y)<48)
    }""")
    page.wait_for_function("""() => {
        const img=document.querySelector('.saga-spell[data-slot="1"] img');
        return img?.naturalWidth > 100 && img.src.endsWith('/isspjut.webp')
    }""")
    press('Tab')
    press('2')
    page.wait_for_selector('.saga-spell[data-slot="1"].cooling', timeout=10000)
    page.wait_for_timeout(500)
    page.screenshot(path=out / 'client-combat.jpg', quality=92)
    assert not errors, errors
    assert any(m['t']=='target' and m['id'] for m in sent), sent[-12:]
    assert any(m['t']=='cast' and m['spell']=='isspjut' for m in sent), sent[-12:]
    print('Generated run, target selection and Isspjut verified.')
    browser.close()
