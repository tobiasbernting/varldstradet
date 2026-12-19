"""Keyboard-only onboarding regression after creation. Run against a fresh pnpm illustrated."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright


def exercise(page):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(90000)
    page.goto('http://127.0.0.1:5180/')
    page.locator('.card.new').click()
    page.locator('.creator-portraits canvas').wait_for()
    page.screenshot(path=Path(__file__).parent / 'screenshots' / 'client-creator.jpg', quality=91)
    page.locator('.picker input').fill('Saga')
    page.get_by_text('Spela!', exact=True).click()
    page.wait_for_function('window.varldstradet?.view().world')
    page.wait_for_selector('.panel:visible')
    keys = page.keyboard
    keys.press('Escape')

    def walk(key, until):
        keys.down(key)
        try:
            page.wait_for_function('''() => {
                const c = varldstradet.client, p = c.world.players[c.me];
                const x = p.x / 16, y = p.y / 16;
                return ''' + until + '} ', timeout=30000)
        finally:
            keys.up(key)
        page.wait_for_timeout(300)

    def advance(text):
        page.wait_for_function('text => document.activeElement.innerText.includes(text)', arg=text, timeout=6000)
        keys.press('Enter', delay=80)
        page.wait_for_timeout(250)

    def capture(name):
        page.screenshot(path=Path(__file__).parent / 'screenshots' / name, quality=91)

    keys.down('Shift')
    walk('a', 'x < 12.5')
    keys.up('Shift')
    capture('client-bridge.jpg')
    walk('a', 'x < 6.9')
    keys.press('w', delay=120)
    keys.press('e', delay=120)
    advance('Mer')
    advance('Mer')
    advance('Välj väg')
    keys.press('Shift+Tab')
    advance('Magiker')
    advance('Välj: ⚡ Magiker')
    capture('client-reward.jpg')
    advance('Ta emot belöningen')
    page.wait_for_function('varldstradet.client.world.players[varldstradet.client.me].saga.chapter === 1')
    print('Class, quest and dialogue focus passed.', flush=True)
    keys.press('Escape')
    keys.down('Shift')
    walk('d', 'x > 31.8')
    keys.up('Shift')
    walk('w', 'y < 21.7')
    keys.press('e', delay=100)
    page.wait_for_selector('.wardrobe-btn:focus', timeout=5000)
    keys.press('Tab')
    keys.press('Tab')
    advance('Starta färden')
    page.wait_for_function("varldstradet.view().area.startsWith('saga:run')")
    page.wait_for_selector('.saga-member.me .hp')
    keys.press('m')
    for height in [480, 481, 510, 540, 560, 561, 610, 800]:
        page.set_viewport_size(dict(width=768, height=height))
        page.wait_for_timeout(400)
        assert page.locator('.saga-member.me .hp').evaluate(
            'el => el.clientWidth >= el.querySelector("span").offsetWidth'), height
        if height == 510:
            capture('client-health.jpg')
    page.set_viewport_size(dict(width=1100, height=700))
    page.wait_for_timeout(2000)
    assert page.evaluate('''() => {
        const {client: c, view} = varldstradet;
        // The player record stores the entry position. Remote movement arrives in snapshots.
        const actors = view().players, me = actors.get(c.me);
        const friend = [...actors].find(([id]) => id !== c.me)?.[1];
        return friend && friend.x !== me.x && Math.abs(friend.x - me.x) <= 32 && friend.y === me.y;
    }''')
    assert not errors, errors
    print('Health display and companion at spawn passed.', flush=True)


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which('chromium'), args=['--enable-unsafe-swiftshader'])
        exercise(browser.new_page(viewport=dict(width=1100, height=700)))
        browser.close()
