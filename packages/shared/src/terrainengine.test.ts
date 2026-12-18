// The terrain engine (plans/06-dungeon-layouts.md, PR 4) on synthetic stops: straight, zigzag, U-turn and hub layouts with
// three-wide corridors. Every chapter's option runs over many seeds and must keep rules 1, 3, 4 and 5 (checked by `checkTerrain`,
// which rebuilds the walkable mask from the result instead of trusting the engine's own state).
import { beforeEach, describe, expect, it } from 'vitest';
import { mulberry32 } from './rng.ts';
import { PLAIN_TERRAIN, applyTerrain, checkTerrain, type TerrainGrid, type TerrainResult, type TerrainSpec } from './terrainengine.ts';
import { FIXTURE_LAYOUTS, makeGrid } from './terrainengine.fixtures.ts';
import { TERRAIN_OPTIONS, terrainSpec } from './terrainspecs.ts';
import { WALL_TERRAIN } from './types.ts';

beforeEach(() => new Promise<void>((r) => setTimeout(r, 0)));

const SEEDS = 300;
const run = (grid: TerrainGrid, spec: TerrainSpec, seed: number): TerrainResult => applyTerrain(grid, spec, mulberry32(seed * 31 + 7));

/** One case's stats over the seeds of a layout (seed s uses layout s % 4, so the four layouts of an option share its SEEDS), after asserting the rules on every result. */
function sweep(spec: TerrainSpec, layout: (typeof FIXTURE_LAYOUTS)[number], seeds: number) {
  let features = 0;
  let failed = 0;
  let worst = 0;
  let total = 0;
  let placed = 0;
  let n = 0;
  for (let s = 1; s <= seeds; s++) {
    if (FIXTURE_LAYOUTS[s % FIXTURE_LAYOUTS.length] !== layout) continue;
    n++;
    const grid = makeGrid(layout, s);
    const before = JSON.stringify(grid);
    const res = run(grid, spec, s);
    expect(checkTerrain(grid, res), `${spec.id} ${layout} #${s}`).toEqual([]);
    expect(JSON.stringify(grid), 'the grid, and so every room, stays where it was').toBe(before);
    features += res.attempts.features;
    failed += res.failures.length;
    worst = Math.max(worst, res.attempts.max);
    total += res.attempts.total;
    if (res.tiles.length || res.blockers.length) placed++;
  }
  return { features, failed, worst, total, placed, seeds: n };
}

// One test per option and layout, so no test runs long (CI's worker times out on a long synchronous test).
describe('terrain engine: rules on every layout', () => {
  const surt = TERRAIN_OPTIONS.surt.flatMap((spec) => FIXTURE_LAYOUTS.map((l) => [spec.id, l, spec] as const));
  it.each(surt)('%s on a %s stop keeps rules 1, 3, 4 and 5', (_id, layout, spec) => {
    const r = sweep(spec, layout, SEEDS * 2);
    expect(r.worst).toBeLessThanOrEqual(spec.tries ?? 24);
    expect(r.total / r.seeds).toBeLessThan(40); // draws per stop stay small
    expect(r.failed / Math.max(1, r.features)).toBeLessThan(0.1);
    expect(r.placed / r.seeds).toBeGreaterThan(0.8); // the option shows on most stops
  }, 15000);

  const others = Object.entries(TERRAIN_OPTIONS)
    .filter(([id]) => id !== 'surt')
    .flatMap(([, specs]) => specs.flatMap((spec) => FIXTURE_LAYOUTS.map((l) => [spec.id, l, spec] as const)));
  it.each(others)('%s on a %s stop keeps rules 1, 3, 4 and 5', (_id, layout, spec) => {
    const r = sweep(spec, layout, SEEDS);
    expect(r.worst).toBeLessThanOrEqual(spec.tries ?? 24);
    expect(r.total / r.seeds).toBeLessThan(40);
    expect(r.failed / Math.max(1, r.features)).toBeLessThan(0.45); // the wide bands (3-4 tiles) of Gjöll and Stormklyftan need big rooms
  }, 15000);
});

describe('terrain engine: guarantees', () => {
  it('plain changes nothing', () => {
    for (let s = 1; s <= 40; s++) {
      const grid = makeGrid(FIXTURE_LAYOUTS[s % 4]!, s);
      const res = run(grid, PLAIN_TERRAIN, s);
      expect(res.tiles).toEqual([]);
      expect(res.bridges).toEqual([]);
      expect(res.blockers).toEqual([]);
      expect(res.failures).toEqual([]);
    }
  });

  it('plain does not draw from the stream, so a later stage keeps its draws', () => {
    const grid = makeGrid('hub', 3);
    const a = mulberry32(5);
    applyTerrain(grid, PLAIN_TERRAIN, a);
    expect(a()).toBe(mulberry32(5)());
  });

  it('is deterministic: the same grid, spec and stream give the same result', () => {
    for (const spec of Object.values(TERRAIN_OPTIONS).flat()) {
      for (const layout of FIXTURE_LAYOUTS) {
        const s = 11;
        expect(JSON.stringify(run(makeGrid(layout, s), spec, s))).toBe(JSON.stringify(run(makeGrid(layout, s), spec, s)));
      }
    }
  });

  it('gives different stops for different draws', () => {
    for (const spec of TERRAIN_OPTIONS.surt) {
      const seen = new Set<string>();
      for (let s = 1; s <= 40; s++) seen.add(JSON.stringify(run(makeGrid('hub', 4), spec, s)));
      expect(seen.size, spec.id).toBeGreaterThan(25);
    }
  });

  it('the chasm blocks, and bridge ground and patches never do', () => {
    expect(WALL_TERRAIN.has('chasm')).toBe(true);
    for (const spec of Object.values(TERRAIN_OPTIONS).flat())
      for (let s = 1; s <= 10; s++) {
        const res = run(makeGrid(FIXTURE_LAYOUTS[s % 4]!, s), spec, s);
        const at = new Map(res.tiles.map((t) => [`${t.x},${t.y}`, t.terrain]));
        for (const b of res.bridges) expect(WALL_TERRAIN.has(at.get(`${b.x},${b.y}`)!)).toBe(false);
      }
  });

  it('a band that crosses a corridor bridges it, three wide, and a band across a room has a bridge in it', () => {
    let corridorBridges = 0;
    let roomBridges = 0;
    for (let s = 1; s <= 60; s++) {
      const grid = makeGrid(FIXTURE_LAYOUTS[s % 4]!, s);
      const res = run(grid, terrainSpec('surt', 0), s);
      for (const b of res.bridges) (grid.corridor![b.y * 64 + b.x] ? corridorBridges++ : roomBridges++);
      if (res.tiles.some((t) => t.terrain === 'lava') && res.bridges.length === 0) {
        // only a pool: no band, so no bridge
        expect(res.tiles.every((t) => t.terrain === 'lava')).toBe(true);
      }
    }
    expect(corridorBridges).toBeGreaterThan(0);
    expect(roomBridges).toBeGreaterThan(0);
  });

  it('a spec with an impossible feature gives up after its draws and says so', () => {
    const grid = makeGrid('straight', 2);
    const spec: TerrainSpec = { id: 'tight', tries: 5, bands: [{ kind: 'lava', scope: 'room', count: [1, 1], width: [2, 2], bridge: { look: 'iron' }, minRoom: 60 }] };
    const res = run(grid, spec, 2);
    expect(res.failures.length).toBe(1);
    expect(res.tiles).toEqual([]);
    expect(res.attempts.max).toBeLessThanOrEqual(5);
  });

  it("refuses a band of walkable ground", () => {
    const spec: TerrainSpec = { id: 'bad', bands: [{ kind: 'ice', scope: 'map', count: [1, 1], width: [2, 2], bridge: { look: 'iron' } }] };
    expect(() => run(makeGrid('hub', 1), spec, 1)).toThrow();
  });
});

describe('checkTerrain catches broken results', () => {
  const grid = makeGrid('hub', 3);
  const base = run(grid, terrainSpec('surt', 0), 3);
  const at = (p: { x: number; y: number }) => ({ x: p.x, y: p.y, terrain: 'lava' as const });

  it('accepts what the engine made', () => expect(checkTerrain(grid, base)).toEqual([]));
  it('hazard on the spawn', () => expect(checkTerrain(grid, { ...base, tiles: [...base.tiles, at(grid.spawn)] }).length).toBeGreaterThan(0));
  it('hazard within two tiles of a mouth', () => expect(checkTerrain(grid, { ...base, tiles: [at({ x: grid.mouths[0]!.x + 1, y: grid.mouths[0]!.y })] }).length).toBeGreaterThan(0));
  it('a blocker on a rune', () => expect(checkTerrain(grid, { ...base, blockers: [{ kind: 'x', x: grid.runes[0]!.x, y: grid.runes[0]!.y, w: 2, h: 2 }] }).length).toBeGreaterThan(0));
  it('a wall of lava across a corridor with no bridge', () => {
    const c = grid.mouths[0]!;
    const tiles = [-1, 0, 1].flatMap((d) => [3, 4].map((k) => ({ x: c.x + (c.x === grid.spawn.x ? d : k * 2), y: c.y + (c.x === grid.spawn.x ? k * 2 : d), terrain: 'lava' as const })));
    expect(checkTerrain(grid, { ...base, tiles: tiles.filter((t) => grid.floor[t.y * 64 + t.x]) }).length).toBeGreaterThan(0);
  });
  it('a bridge only two wide', () => {
    const b = base.bridges[0]!;
    expect(checkTerrain(grid, { ...base, tiles: [], bridges: [b] }).length).toBeGreaterThan(0);
  });
  it('anything in a hall', () => {
    const hall = grid.rooms.find((r) => r.keepOpen)!;
    expect(checkTerrain(grid, { ...base, tiles: [at({ x: hall.x + 6, y: hall.y + 6 })] }).length).toBeGreaterThan(0);
  });
});
