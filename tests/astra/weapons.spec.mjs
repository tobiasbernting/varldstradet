import { expect } from '@playwright/test';
import { test } from './server.mjs';

test('side attacks hold one weapon at the painted fist', async ({ page, request }, info) => {
  const cls = { desktop: 'magiker', 'touch-1024': 'helare', 'touch-1280': 'krigare', 'touch-820': 'vaktare' }[info.project.name];
  const response = await request.post('/api/players', {
    data: { name: 'Liv', cls, request: 'pose-liv' },
  });
  expect(response.ok()).toBeTruthy();
  await page.goto('/?fx=none');
  const press = (el) => (info.project.use.hasTouch ? el.tap() : el.click());
  const play = page.locator('[data-a=play]').first();
  await play.waitFor();
  if (await page.locator('#rotate-go').isVisible()) await press(page.locator('#rotate-go'));
  await press(play);
  await expect(page.locator('.vhh .player')).toContainText('Liv');
  await expect(page.locator('.paint-veil')).toBeHidden({ timeout: 40000 });
  await page.keyboard.down('d');
  await page.waitForTimeout(300);
  await page.keyboard.up('d');
  await page.waitForFunction(
    () => {
      const { view } = window.varldstradet;
      const cast = view().skin.cast;
      return ['magiker', 'helare', 'krigare', 'vaktare'].map((id) => cast.pictureAt(id, 'right', 0)).every(Boolean);
    },
    null,
    { timeout: 45000 },
  );
  // Exercise the real atlas and draw queue arguments on copies, without changing the hero or inventory.
  const sheet = await page.evaluate(() => {
    const { view, client } = window.varldstradet;
    const skin = view().skin;
    const canvas = document.createElement('canvas');
    canvas.width = 3840;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#536768';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    let row = 0;
    for (const [cls, starter] of Object.entries({
      helare: 'ekstav',
      magiker: 'ekstav',
      krigare: 'jarnyxa',
      vaktare: 'jarnsvard',
    })) {
      for (const flip of [-1, 1]) {
        let col = flip === 1 ? 12 : 0;
        for (const weapon of [starter, 'runsvard']) {
          const hero = {
            ...client.world.players[client.me],
            outfit: {},
            saga: { cls, gear: { weapon } },
            facing: flip === 1 ? 'right' : 'left',
          };
          const seen = new Set();
          for (const swing of [0, -1, ...Array.from({ length: 26 }, (_, i) => (26 - i) / 100), 0]) {
            hero.moving = swing < 0;
            const motion = { walk: 0.28, swing: Math.max(0, swing) };
            const body = skin.hero(hero, motion, 0, false);
            const g = skin.cast.gear(motion, weapon, flip);
            const draws = [];
            skin.gear({ push: (...args) => draws.push(args) }, hero, motion, 0, 0, 0, flip);
            if (!body || !g || draws.length !== 1 || draws[0][1] !== g.s) throw Error('Missing or duplicate ' + cls + ' ' + weapon);
            const [, s, x, y, w, h, angle] = draws[0];
            const dx = x + g.ax * Math.cos(angle) - g.ay * Math.sin(angle) - g.x;
            const dy = y + g.ax * Math.sin(angle) + g.ay * Math.cos(angle) - g.y;
            if (Math.hypot(dx, dy) > 0.001) throw Error('Grip drift');
            if (weapon === 'ekstav' && swing > 0 && g.x * flip >= 4 && angle * flip < 0) throw Error('Staff leans across face');
            const key = swing <= 0 ? String(swing) : skin.cast.poses.get(motion).index;
            if (seen.has(key)) continue;
            seen.add(key);
            function draw(sprite, x, y, w, h, angle) {
              const { sheet, u0, u1, v0, v1 } = sprite;
              const side = sheet.canvas.width;
              ctx.save();
              ctx.translate(80 + 160 * col + 4 * x, 150 + 160 * row + 4 * y);
              ctx.rotate(angle);
              ctx.scale(Math.sign(w), 1);
              ctx.drawImage(
                sheet.canvas,
                u0 * side,
                v0 * side,
                (u1 - u0) * side,
                (v1 - v0) * side,
                -2 * Math.abs(w),
                -2 * h,
                4 * Math.abs(w),
                4 * h,
              );
              ctx.restore();
            }
            draw(body, 0, -body.h / 2, body.w * flip, body.h, 0);
            draw(s, x, y, w, h, angle);
            col++;
          }
        }
      }
      row++;
    }
    return canvas.toDataURL();
  });
  const act = (id) => press(page.locator('[data-a="' + id + '"]:visible').first());
  await act('menu');
  await act('rest');
  await expect(page.locator('.vh-float')).toContainText('Sparat.');
  await act('roster');
  await expect(play).toContainText('Liv', { timeout: 90000 });
  if (await page.locator('#rotate-go').isVisible()) await press(page.locator('#rotate-go'));
  await press(play);
  await expect(page.locator('.vhh .player')).toContainText('Liv');
  await expect(page.locator('.paint-veil')).toBeHidden({ timeout: 40000 });
  await act('bag');
  await press(page.getByText('Byt utrustning', { exact: true }));
  await expect(page.locator('.kit [data-slot=weapon] .trail-piece').first()).toHaveText(
    { magiker: 'Ekstav', helare: 'Ekstav', krigare: 'Järnyxa', vaktare: 'Järnsvärd' }[cls],
  );
  const { writeFile } = await import('node:fs/promises');
  await writeFile(info.outputPath('poses.png'), Buffer.from(sheet.split(',')[1], 'base64'));
});
