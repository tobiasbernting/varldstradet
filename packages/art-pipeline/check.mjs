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
