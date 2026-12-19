import { expect } from '@playwright/test';
import { test } from './server.mjs';

test.use({ devTeleport: true });

test('party rows below the hero card target the right teammate', async ({ page, request }, info) => {
  const touch = info.project.use.hasTouch;
  const press = (el) => (touch ? el.tap() : el.click());
  const action = (id) => page.locator(`[data-a="${id}"]:visible`).first();
  const create = async (name, cls) => {
    const response = await request.post('/api/players', { data: { name, cls, request: 'party-test-' + name } });
    expect(response.ok()).toBeTruthy();
    return (await response.json()).id;
  };
  // Disposable peers use the local server's normal handshake. Only dungeon entry uses developer positioning.
  async function join(name, cls) {
    const id = await create(name, cls);
    return page.evaluateHandle(async (playerId) => {
      const ws = new WebSocket('ws://' + location.host + '/ws');
      await new Promise((resolve, reject) => {
        ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', playerId }));
        ws.onerror = () => reject(new Error('Peer connection failed'));
        ws.onmessage = (event) => {
          if (JSON.parse(event.data).t === 'welcome') {
            ws.onmessage = null;
            resolve();
          }
        };
      });
      return ws;
    }, id);
  }
  const enter = (peer) => peer.evaluate((ws) => ws.send(JSON.stringify({ t: 'dev', a: 'saga', id: 'draug' })));
  const rows = page.locator('.saga-member:not(.me):visible');
  const card = page.locator('.vhh .player');
  async function check(names, stage) {
    await expect(page.locator('.paint-veil')).toBeHidden({ timeout: 35000 });
    await expect(rows).toHaveCount(names.length);
    await expect(page.locator('.saga-member.me:visible')).toHaveCount(0);
    await expect
      .poll(
        async () => {
          const plate = await card.boundingBox();
          const first = await rows.first().boundingBox();
          return Math.floor(first.y - plate.y - plate.height);
        },
        { timeout: 4000 },
      )
      .toBe(8);
    await page.screenshot({ path: info.outputPath(stage + '.png') });
    for (const name of names) {
      const row = rows.filter({ hasText: name });
      await expect(row.locator('.nm .txt')).toHaveText(name);
      await expect(row.locator('.hp span')).toHaveText(/^\d+$/);
      await expect(row.locator('.hp span')).toBeVisible();
      await expect(row).toBeInViewport({ ratio: 1 });
      await press(row);
      await expect(page.locator('.saga-member.sel .nm .txt')).toHaveText(name);
    }
    // Tapping the selected ally again clears the selection before the next layout.
    await press(rows.filter({ hasText: names.at(-1) }));
    await expect(page.locator('.saga-member.sel')).toHaveCount(0);
    await page.locator('.vhh .tracker').click({ trial: true });
    await action('menu').click({ trial: true });
  }

  await create('Dag', 'vaktare');
  await page.goto('/?fx=none');
  await action('play').waitFor();
  if (await page.locator('#rotate-go').isVisible()) await press(page.locator('#rotate-go'));
  await press(action('play'));
  await expect(card).toContainText('Dag');
  await expect(page.locator('.paint-veil')).toBeHidden({ timeout: 35000 });
  const eira = await join('Eira', 'helare');
  await page.waitForFunction(() => Object.values(window.varldstradet.client.world.players).some((p) => p.name === 'Eira' && p.online));
  await expect(page.locator('.saga-member.me:visible')).toHaveCount(0);
  // Opus's realm filter (3a74052) is present on the combined build.
  if (process.env.ASTRA_INTEGRATED === '1') await expect(rows).toHaveCount(0);
  await page.evaluate(() => window.varldstradet.net.send({ t: 'dev', a: 'saga', id: 'draug' }));
  await enter(eira);
  await check(['Eira'], 'duo');
  await enter(await join('Liv', 'magiker'));
  await enter(await join('Tor', 'krigare'));
  await check(['Eira', 'Liv', 'Tor'], 'four');
  await press(action('menu'));
  await press(action('settings'));
  await press(page.locator('[data-key=t-left]'));
  await press(page.locator('[data-key=hud-large]'));
  await expect(page.locator('[data-key=t-left]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-key=hud-large]')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  if (touch) {
    const { width, height } = page.viewportSize();
    await page.setViewportSize(width > height ? { width: 820, height: 1180 } : { width: 1280, height: 800 });
  }
  await check(['Eira', 'Liv', 'Tor'], 'mirrored');
});
