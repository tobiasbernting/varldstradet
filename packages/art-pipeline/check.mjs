import { castFacing, mageFrame, release } from '../clientljs/src/illustrated/mage.ts';
import { animals } from '../art-illustrated/creatures.ts';
import frames from '../clientljs/src/illustrated/frames.json' with { type: 'json' };
import assert from 'node:assert/strict';
import { chapter } from '../clientljs/src/illustrated/chapter.ts';
import { buildStop, generateRun, TILE, isSolidForPlayer } from '../shared/src/index.ts';
import { resolveCrypt } from '../art-illustrated/resolve.ts';
import theme from '../art-illustrated/theme.json' with { type: 'json' };
const seeds = [1, 3, 7, 19, 42, 99, 721, 2034];
const layouts = new Set();
for (const seed of seeds) {
  const plan = generateRun(seed, { boss: 'draug', level: 1 });
  for (const index of [0, 1, 2]) {
    const { area, node, path, inst, p, step } = chapter('magiker', seed, index);
    const original = buildStop(plan, node, 'reference');
    assert.deepEqual(area.terrain, original.terrain);
    assert.deepEqual(area.occupancy, original.occupancy);
    assert.deepEqual(area.objects, original.objects);
    assert.deepEqual(
      Object.values(inst.mobs).map((m) => [m.species, m.home]),
      Object.values(original.saga.mobs).map((m) => [m.species, m.home]),
    );
    assert.equal(p.x / TILE, inst.start.x + 0.5);
    assert.equal(p.y / TILE, inst.start.y + 0.5);
    const before = JSON.stringify(area);
    const pieces = resolveCrypt(area, seed, node);
    assert.equal(
      pieces.filter((p) => p.kind === 'crypt' || p.kind === 'floor_stone').length,
      area.terrain.filter((t) => t !== 'rock').length,
    );
    assert.deepEqual(pieces, resolveCrypt(area, seed, node));
    const bare = resolveCrypt(area, seed, node, { ...theme, moss: 0 });
    const mossy = resolveCrypt(area, seed, node, { ...theme, moss: 1 });
    assert.ok(mossy.length > bare.length);
    assert.equal(JSON.stringify(area), before);
    const route = path();
    assert.ok(route.length, 'No route for seed ' + seed + ' stop ' + node);
    for (const point of route) assert.ok(!isSolidForPlayer(area, Math.floor(point.x), Math.floor(point.y)));
    if (index === 2) {
      for (const pack of inst.packs) pack.dead = true;
      step();
      assert.ok(inst.gateOpen);
      const boss = area.animals[inst.boss];
      assert.ok(path({ x: boss.x / TILE, y: boss.y / TILE }).length, 'Boss unreachable on seed ' + seed);
    }
    if (!index) layouts.add(area.terrain.join());
  }
}
assert.ok(layouts.size > 1);
console.log('Verified', seeds.length * 3, 'stops against shared generation, collision and cosmetic independence');

// Exercise every generated stop, including mini-bosses and camps outside the archived slice.
let count = 0;
const species = new Set();
for (const seed of seeds) {
  const plan = generateRun(seed, { boss: 'draug', level: 1 });
  for (const key of Object.keys(plan.stops)) {
    const area = buildStop(plan, Number(key), 'check');
    const pieces = resolveCrypt(area, seed, Number(key));
    const tiles = pieces.filter((p) => p.kind === 'crypt' || p.kind === 'floor_stone');
    assert.equal(tiles.length, area.terrain.filter((t) => t === 'crypt' || t === 'floor_stone').length);
    for (const a of Object.values(area.animals)) species.add(a.species);
    count++;
  }
}
for (const id of species) {
  const spec = animals[id];
  assert.ok(spec, 'Missing illustration for ' + id);
  for (const frame of [spec[0], spec[2]].filter(Boolean)) assert.ok(frames[frame], frame);
}
for (const cls of ['krigare', 'vaktare', 'magiker', 'helare']) {
  for (const pose of ['', 'Back', 'Away', 'Step', 'Strike']) assert.ok(frames[cls + pose], cls + pose);
}
console.log('Verified', count, 'generated stops,', species.size, 'creature mappings and four hero pose sets');

for (const [direction, row] of Object.entries({ down: 'mageFront', up: 'mageBack', right: 'mageSide', left: 'mageSide' })) {
  const expectFrame = (i, overrides = {}, moving = false, t = 1, calm = false) => {
    const { key } = mageFrame(direction, moving, { walk: 0, swing: 0, ...overrides }, t, calm);
    assert.equal(key, row + i);
    assert.equal(frames[key].sheet, row);
  };
  for (let i = 0; i < 4; i++) {
    const walk = (i + 0.1) / 7;
    expectFrame(i, { walk }, true);
    expectFrame(i + 4, { walk, running: true }, true);
    expectFrame(i + 8, { swing: 0.26 - [0, 0.07, release, 0.23][i] }, true);
  }
  expectFrame(12);
  expectFrame(13, {}, false, 3);
  expectFrame(12, {}, false, 3, true);
  expectFrame(14, { hurtUntil: 1.1 });
  expectFrame(14, { fallAt: 0.95 });
  expectFrame(15, { fallAt: 0, swing: 0.2 });
  expectFrame(15, { riseAt: 0.95 });
  expectFrame(8, { riseAt: 0.85 });
  expectFrame(12, { riseAt: 0.7 });
}
for (const key of ['iceIcon', 'iceSpear', 'iceRune', 'iceBurst']) assert.equal(frames[key].sheet, 'frost');
console.log('Verified mage animation states in four directions and Isspjut art');
assert.deepEqual([[2,1],[-2,1],[0,2],[0,-1],[0,0]].map(([x,y]) => castFacing(x,y)), ['right','left','down','up',undefined]);
