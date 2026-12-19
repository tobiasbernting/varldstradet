import { expect } from '@playwright/test';
import { test } from './server.mjs';
const heroes = ['Vidar', 'Liv', 'Krigo', 'Signe'];
const weapons = ['Järnsvärd', 'Ekstav', 'Järnyxa', 'Ekstav'];
const starters = ['jarnsvard', 'ekstav', 'jarnyxa', 'ekstav'];
const classes = ['Väktare', 'Helare', 'Krigare', 'Magiker'];
const action = (p, a) => p.locator('[data-a="' + a + '"]:visible').first();
async function start(p, press, c, name) {
  await press(action(p, 'new'));
  await press(action(p, 'pick:' + c));
  await press(action(p, 'try'));
  await press(p.locator('.gold[data-a=cast]'));
  await press(action(p, 'name'));
  await p.locator('#vh-name').fill(name);
  await press(action(p, 'check'));
  await expect(p.getByRole('dialog').filter({ hasText: 'Klassen är permanent' })).toBeVisible();
  await press(action(p, 'create'));
  await expect(p.locator('.vhh .player')).toContainText(classes[c] + ' · Nivå 1');
  await expect(p.locator('.paint-veil')).toBeHidden({ timeout: 35000 });
  await expect(p.locator('.vhh .tracker:visible').first()).toContainText('Prata med Ylva');
}
async function hitAreas(p) {
  const misses = await p.evaluate(() => {
    const targets = [...document.querySelectorAll('.dock button,.social > .round:first-child,.act-btn,.run-btn,.saga-bar .saga-spell')].filter(
      (el) => el.offsetWidth,
    );
    return targets
      .filter((el) => {
        const { x, y, width: w, height: h } = el.getBoundingClientRect();
        return [
          [0.5, 0.5],
          [0.15, 0.5],
          [0.85, 0.5],
          [0.5, 0.15],
          [0.5, 0.85],
        ].some(([u, v]) => !el.contains(document.elementFromPoint(x + w * u, y + h * v)));
      })
      .map((el) => el.innerText);
  });
  expect(misses).toEqual([]);
  await expect(p.locator('.saga-bar .saga-spell:visible')).toHaveCount(6);
}
test('from the hearth to Midgård and back', async ({ page: p }, info) => {
  const touch = info.project.use.hasTouch;
  const press = (l) => (touch ? l.tap() : l.click());
  const act = (k) => press(action(p, k));
  const c = { desktop: 2, 'touch-1280': 1, 'touch-1024': 0, 'touch-820': 3 }[info.project.name];
  const name = heroes[c];
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('/?fx=none');
  await action(p, 'new').waitFor();
  if (await p.locator('#rotate-go').isVisible()) await press(p.locator('#rotate-go'));
  await start(p, press, c, name);
  await expect(p.locator('.north-map img')).toHaveJSProperty('complete', true);
  await expect(p.locator('.modal:visible')).toHaveCount(0);
  await hitAreas(p);
  await p.screenshot({ path: info.outputPath('landing.png') });
  await act('mini');
  await expect(p.locator('.north-map')).toBeHidden();
  await act('map');
  await expect(p.locator('.vhh-map .realm')).toBeVisible();
  await press(p.locator('.vhh-map button'));
  await act('party');
  await expect(p.locator('.family')).toBeVisible();
  await press(p.locator('.family .close'));
  await act('bag');
  await expect(p.locator('.modal')).toContainText(weapons[c]);
  await press(p.getByText('Byt utrustning', { exact: true }));
  const weapon = p.locator('.kit [data-slot=weapon]');
  await expect(weapon.locator('.trail-piece').first()).toHaveText(weapons[c]);
  await expect(weapon.getByRole('button', { name: 'Ta av' })).toHaveCount(0);
  await expect(weapon).toContainText('Du kan byta vapen');
  const replacement = weapon.getByRole('button', { name: /^Ta på / }).first();
  if (await replacement.count()) {
    const alternative = (await replacement.innerText()).slice('Ta på '.length);
    await press(replacement);
    await expect(weapon.locator('.trail-piece').first()).toHaveText(alternative);
    await expect.poll(async () => (await status(p)).weapon).not.toBe(starters[c]);
    await press(weapon.getByRole('button', { name: 'Ta på ' + weapons[c], exact: true }));
  }
  await expect.poll(() => status(p)).toMatchObject({ weapon: starters[c] });
  await press(p.locator('.kit .close'));
  await expect(p.locator('.saga-modal')).toHaveCount(0);
  await p.keyboard.down('w');
  try {
    await action(p, 'talk:ylva').waitFor({ timeout: 8000 });
  } finally {
    await p.keyboard.up('w');
  }
  await act('talk:ylva');
  await expect(p.locator('.talk .portrait')).toBeVisible();
  await act('take:mg_natet');
  await expect(p.locator('.vhh .tracker')).toContainText('0/1');
  const book = () => (touch ? press(p.locator('.dock [data-a=book]')) : p.keyboard.press('j'));
  await book();
  await press(p.locator('.follow'));
  await expect(p.locator('.follow')).toHaveText('Sluta följa');
  await expect(p.locator('.quests')).toHaveScreenshot('book.png', { animations: 'disabled', maxDiffPixelRatio: 0.005 });
  await press(p.locator('.trail .gold'));
  await expect(p.locator('.vhh-map .goal')).toBeVisible();
  await p.keyboard.press('Escape');
  await expect(p.locator('.follow')).toHaveText('Sluta följa');
  await press(p.locator('.quests .close'));
  {
    // Observe positions from the public debug view. All movement and actions use browser input.
    const crab = () =>
      p.evaluate(() => {
        const { client, view } = window.varldstradet;
        const me = client.world.players[client.me];
        const mob = Object.values(client.areas[me.area].animals).find((m) => m.species === 'jattekrabba' && m.y > 600);
        return mob && { ...view().worldToScreen(mob.x, mob.y), dx: me.x - mob.x, dy: me.y - mob.y };
      });
    console.log('approach', await crab());
    await p.keyboard.down('a');
    try {
      await expect.poll(async () => (await crab())?.dx ?? 0, { timeout: 8000, intervals: [50] }).toBeLessThan(15);
    } finally {
      await p.keyboard.up('a');
    }
    if ((await crab())?.dy > 32) {
      await p.keyboard.down('w');
      try {
        await expect.poll(async () => (await crab())?.dy ?? 0, { timeout: 5000, intervals: [50] }).toBeLessThan(32);
      } finally {
        await p.keyboard.up('w');
      }
    }
    await p.waitForTimeout(450);
    const pos = await crab();
    console.log('in reach', pos);
    if (pos) {
      if (touch) await p.touchscreen.tap(pos.x, pos.y - 8);
      else await p.mouse.click(pos.x, pos.y - 8);
    }
    if (touch) await press(p.locator('.act-btn'));
    else await p.keyboard.press('2');
    for (let i = 0; i < 30 && (await status(p)).xp === 0; i++) {
      if (!touch) await p.keyboard.press('3');
      else await press(p.locator('.act-btn'));
      await p.waitForTimeout(1200);
    }
    await expect(p.locator('.vhh .tracker')).toContainText('Prata med Ylva', { timeout: 20000 });
    await expect.poll(() => status(p)).toMatchObject({ xp: 5, weapon: starters[c] });
    await p.screenshot({ path: info.outputPath('victory.png') });
    await p.keyboard.down('d');
    try {
      await action(p, 'talk:ylva').waitFor({ timeout: 8000 });
    } finally {
      await p.keyboard.up('d');
    }
    await act('talk:ylva');
    await act('hand:mg_natet');
    await expect(p.locator('.vh-float')).toContainText('Svart rotflisa');
    await expect.poll(() => status(p)).toMatchObject({ xp: 45, splinters: 1, mended: true, weapon: starters[c] });
    await press(p.locator('.vh-float .gold'));
    await p.screenshot({ path: info.outputPath('mended.png') });
    await act('talk:ylva');
    await act('take:mg_krabbor');
    await expect(p.locator('.vhh .tracker')).toContainText('0/4');
    await act('talk:ylva');
    await act('take:mg_klor');
    await book();
    await press(p.locator('[data-quest=mg_klor]'));
    await press(p.locator('.follow'));
    await press(p.locator('[data-quest=mg_krabbor]'));
    await expect(p.locator('[data-quest=mg_klor]')).toContainText('Följer');
    await press(p.locator('[data-filter=done]'));
    await expect(p.locator('[data-quest=mg_natet]')).toBeVisible();
    await press(p.locator('.quests .close'));
    await expect(p.locator('.vhh .tracker')).toContainText('krabbklor');
  }
  const saved = await status(p);
  expect(saved.weapon).toBe(starters[c]);
  await act('menu');
  await act('rest');
  await expect(p.locator('.vh-float')).toContainText('Sparat.');
  await act('roster');
  await expect(action(p, 'play')).toContainText(name, { timeout: 90000 });
  if (await p.locator('#rotate-go').isVisible()) await press(p.locator('#rotate-go'));
  if (saved.mended) await expect(p.locator('.resume')).toContainText('Ylvas flöte');
  await act('play');
  await expect(p.locator('.vhh .player')).toContainText(name);
  await expect(p.locator('.paint-veil')).toBeHidden({ timeout: 35000 });
  await expect.poll(() => status(p)).toEqual(saved);
  await expect(p.locator('.north-map')).toBeHidden();
  await p.screenshot({ path: info.outputPath('resume.png') });
  if (saved.mended) {
    await expect(p.locator('.vhh .tracker')).toContainText('krabbklor');
    await act('bag');
    const splinter = p.locator('.slot[aria-label*="rotflisa"]');
    await expect(splinter.locator('.v2i img')).toBeVisible();
    await press(splinter);
    await expect(p.locator('.modal .trail-piece .v2i img')).toBeVisible();
    await expect(p.locator('.modal')).toContainText('Från Ylvas nät');
    await p.keyboard.press('Escape');
  }
  if (!touch) {
    await p.keyboard.press('n');
    await expect(p.locator('.north-map')).toBeVisible();
    await p.keyboard.press('m');
    await expect(p.locator('.vhh-map')).toBeVisible();
    await p.keyboard.press('m');
    await act('menu');
    await act('roster');
    await start(p, press, 1, 'Ljusglimt');
    expect(await status(p)).toEqual({ xp: 0, splinters: 0, mended: false, weapon: 'ekstav', quests: {} });
    await expect(p.locator('.vhh .tracker')).toContainText('Prata med Ylva');
    await act('menu');
    await act('roster');
    await press(p.locator('.listing .choice').filter({ hasText: name }));
    await act('play');
    await expect(p.locator('.vhh .player')).toContainText(name);
    await expect(p.locator('.paint-veil')).toBeHidden({ timeout: 35000 });
    await expect.poll(() => status(p)).toEqual(saved);
  }
  expect(errors).toEqual([]);
});
async function status(page) {
  return page.evaluate(() => {
    const { client } = window.varldstradet;
    const hero = client.world.players[client.me];
    return {
      xp: hero.saga.xp ?? 0,
      weapon: hero.saga.gear.weapon,
      quests: hero.saga.quests,
      mended: hero.saga.done.includes('mg_natet'),
      splinters: hero.inventory.reduce((n, s) => n + (s?.item === 'svart_rotflisa' ? s.count : 0), 0),
    };
  });
}
