"""With pnpm illustrated running, use Playwright to exercise the actual controls."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

out = Path(__file__).parent / "screenshots"
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    page = browser.new_page(viewport={"width": 1366, "height": 768})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto("http://127.0.0.1:5180/illustrated.html?seed=3&art=illustrated")
    page.wait_for_selector('#bar button')
    def shot(name):
        page.wait_for_timeout(200)
        page.screenshot(path=out / (name+'.jpg'), quality=93)
        print(name, flush=True)

    def click(label):
        page.get_by_role('button', name=label, exact=True).click(timeout=4000)

    press = page.keyboard.press
    shot('town')
    # Villagers pause at the ends of their routes. Hit points are in the common part of their poses.
    page.mouse.click(348, 320)
    page.get_by_role('heading', name='Völvan Sigrun').wait_for(timeout=4000)
    click('Stäng')
    page.mouse.click(1010, 320)
    page.get_by_role('heading', name='Smed-Stina').wait_for(timeout=4000)
    click('Stäng')
    click('Min holme')
    page.mouse.click(525, 494)
    click('Ta med äpplena')
    for label, name in [('Kvarnen','mill'), ('Djurhagen','pasture')]:
        press('Escape')
        click('Utforska holmen')
        click(label)
        shot(name)
        if name == 'mill':
            page.mouse.click(664, 525)
            click('Vattna landet')
            click('Stäng')
            shot('garden')
    click('Tinget')
    page.mouse.click(1070, 498)
    click('Byt äpplena mot ett sagafrö')
    page.mouse.click(443, 386)
    click('Plantera ett frö')
    for setting, name in [('Skymning','dusk'),('Åskväder','storm'),('Natt','night')]:
        press('l')
        click(setting)
        shot(name)
    click('Min holme')
    shot('holme-night')
    click('Tinget')
    press('l')
    click('Automatiskt')
    page.keyboard.down('s')
    page.wait_for_function("document.querySelector('#home').textContent==='Tinget'", timeout=15000)
    page.keyboard.up('s')
    shot('bifrost')
    click('Tinget')
    for location, name in [('Völvans holme', 'sigrun'), ('Sagahallen i öster', 'hall'),
                           ('Smedjan', 'forge'), ('Långelden', 'hearth')]:
        press('Escape')
        click('Budkavlen')
        click(location)
        shot(name)
    click('Min holme')
    page.set_viewport_size({'width': 1024, 'height': 768})
    shot('tablet')
    page.set_viewport_size({'width': 1366, 'height': 768})
    shot('holme')
    page.locator('#bar button').last.click()
    shot('longhouse')
    click('Gå ut')
    click('Tinget')
    press('h')
    click('Krigare')
    press('k')
    click('Vinghjälm')
    shot('warrior')
    press('k')
    click('Utan hjälm')
    press('h')
    click('Magiker')
    press('e')
    click('Starta färden')
    page.get_by_role('button', name='Sök fiende').wait_for()
    shot('entrance')
    for wave, choice in enumerate(['Gå vidare', 'Eld • +45 % kraft', 'Tillbaka till Tinget']):
        for i in range(450):
            if page.locator('dialog').is_visible():
                break
            if i % 4 == 0:
                press('f')
            for key in ['Space', '2', '3', '1']:
                press(key)
            if i == 16 and wave:
                shot('hrolf' if wave == 2 else 'spells')
            if i == 48 and wave == 2 and not page.locator("dialog").is_visible():
                shot('duel')
            page.wait_for_timeout(240)
        if wave:
            shot('victory' if wave == 2 else 'rune')
        click(choice)
    page.get_by_text('Tinget vid Asken', exact=False).first.wait_for()
    assert not errors, errors
    browser.close()
