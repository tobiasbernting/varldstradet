// The stop generator (plans/06-dungeon-layouts.md, 6.2-6.3): deterministic by seed and look, different on every run, cheap to regenerate,
// one landmark per stop, packs spaced out, the room plans dealt from the run's own deck.
import { beforeEach, describe, expect, it } from 'vitest';
import { DUNGEON_IDS, KITS, MIN_HALL_FLOOR, ROOM_PLANS, generateRun, buildStop, inRoom, plansOf, type DungeonId, type RunLevel } from './index.ts';
import { layoutDiffers } from './stopcheck.ts';
import { storyLog } from './stoplayout.ts';

// One test per dungeon, and none long: vitest's worker has to answer the runner in between (see stopcheck.test.ts).
beforeEach(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

const cheb = (ax: number, ay: number, bx: number, by: number): number => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

/** The first stop of each of the ten route rows. */
const firstOfRows = (plan: ReturnType<typeof generateRun>): number[] => {
  const out: number[] = [];
  for (const n of plan.route.nodes) if (!out[n.row - 1]) out[n.row - 1] = n.id + 1;
  return out.map((id) => id - 1);
};

describe('the stop generator', () => {
  it.each(DUNGEON_IDS)('%s: the same seed and look make byte-identical stops, whatever the look', (boss) => {
    for (let seed = 1; seed <= 6; seed++) {
      const a = generateRun(seed, { boss, level: 2 });
      const b = generateRun(seed, { boss, level: 2 });
      expect(JSON.stringify(b.stops)).toBe(JSON.stringify(a.stops));
      expect(b.deck).toEqual(a.deck);
      // the layout is rolled from its own stream: another look (terrain, story) does not move a room
      const other = generateRun(seed, { boss, level: 2, last: a.look });
      for (const z of a.stops) {
        const o = other.stops[z.node]!;
        // (a story that fits none of its tries takes the next layout attempt, plans/06 6.3; storyretries.test counts how rarely)
        if (o.attempts !== z.attempts) continue;
        expect(o.def.rooms.map((r) => [r.x, r.y, r.w, r.h, r.shape])).toEqual(z.def.rooms.map((r) => [r.x, r.y, r.w, r.h, r.shape]));
        expect(o.def.paths).toEqual(z.def.paths);
      }
    }
  }, 30_000);

  it.each(DUNGEON_IDS)('%s: two seeds in a row differ at nine or ten of the ten route rows', (boss) => {
    for (let seed = 1; seed <= 12; seed += 2) {
      const a = generateRun(seed, { boss, level: 2 });
      const b = generateRun(seed + 1, { boss, level: 2 });
      const rows = firstOfRows(a);
      const rowsB = firstOfRows(b);
      expect(rows.length).toBe(10);
      let differ = 0;
      rows.forEach((node, i) => {
        if (layoutDiffers(a, b, node, rowsB[i]!)) differ++;
      });
      expect(differ, `${boss}:${seed}`).toBeGreaterThanOrEqual(9);
    }
  }, 60_000);

  // (counted a slice of seeds at a time, so each test stays short: Surts smedja's runs draw terrain and take longer to make)
  for (const boss of DUNGEON_IDS) {
    const hist: number[] = [];
    for (let from = 1; from <= 200; from += 25) {
      it(`${boss}: a stop is nearly always the first layout tried (attempts stay low), seeds ${from}-${from + 24}`, () => {
        for (let seed = from; seed < from + 25; seed++) {
          const plan = generateRun(seed, { boss, level: (seed % 2 ? 0 : 2) as RunLevel });
          for (const z of plan.stops) hist.push(z.attempts);
        }
        if (from + 24 < 200) return;
        const sorted = [...hist].sort((x, y) => x - y);
        const p99 = sorted[Math.floor(sorted.length * 0.99)]!;
        expect(sorted.reduce((a, b) => a + b, 0) / sorted.length, `${boss} mean`).toBeLessThan(0.5);
        expect(p99, `${boss} 99th percentile`).toBeLessThanOrEqual(6);
        expect(sorted[sorted.length - 1]!, `${boss} most`).toBeLessThan(60);
      }, 60_000);
    }
  }

  it.each(DUNGEON_IDS)('%s: the deck is the seven plans, and no stop shares a plan with one that leads to it', (boss) => {
    for (let seed = 1; seed <= 40; seed++) {
      const plan = generateRun(seed, { boss, level: 2 });
      expect([...plan.deck].sort()).toEqual([...ROOM_PLANS].sort());
      for (const n of plan.route.nodes) {
        expect(plansOf(n.kind, false)).toContain(plan.stops[n.id]!.plan);
        for (const m of n.next) expect(plan.stops[m]!.plan).not.toBe(plan.stops[n.id]!.plan);
      }
    }
  }, 30_000);

  it.each(DUNGEON_IDS)('%s: every stop has one landmark of its kit, whole inside a room, and the packs stand apart from it and each other', (boss) => {
    for (let seed = 1; seed <= 12; seed++) {
      const plan = generateRun(seed, { boss, level: 2 });
      for (const z of plan.stops) {
        const marks = z.def.rooms.filter((r) => r.landmark);
        expect(marks.length, `${boss}:${seed}:${z.node}`).toBe(1);
        const room = marks[0]!;
        const lm = room.landmark!;
        expect(KITS[boss].landmarks).toContain(lm.kind);
        for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 4; dx++) expect(inRoom(room, lm.x + dx, lm.y + dy)).toBe(true);
        // the landmark's own picture stands in a room that holds something worth the light: a hall, a rest or glade, else the last pack room
        const world = buildStop(plan, z.node, `saga:lm${z.node}`);
        const objs = Object.values(world.objects).filter((o) => o.kind === lm.kind);
        expect(objs.length).toBe(1);
        // packs: in their room, spaced
        for (const r of z.def.rooms) {
          const spots = r.spots ?? [];
          spots.forEach((p, i) => {
            expect(inRoom(r, p.x, p.y)).toBe(true);
            for (let j = i + 1; j < spots.length; j++) expect(Math.hypot(p.x - spots[j]!.x, p.y - spots[j]!.y)).toBeGreaterThanOrEqual(3);
            if (r.landmark) expect(cheb(p.x, p.y, lm.x + 1.5, lm.y + 1.5)).toBeGreaterThan(2.5);
          });
        }
      }
    }
  }, 60_000);

  it('the landmarks of a chapter follow one another through the run', () => {
    const kit = { ...KITS.draug, landmarks: ['landmark_base_draug', 'landmark_surt_forge'] as const };
    const plan = generateRun(3, { boss: 'draug', level: 2, kit });
    const kinds = new Map<number, string>();
    for (const z of plan.stops) kinds.set(plan.route.nodes[z.node]!.row, z.def.rooms.find((r) => r.landmark)!.landmark!.kind);
    for (const [row, kind] of kinds) expect(kind).toBe(kit.landmarks[(row - 1) % 2]);
    expect(new Set(kinds.values()).size).toBe(2);
  });

  it.each(DUNGEON_IDS)('%s: the halls keep their floor', (boss: DungeonId) => {
    for (let seed = 1; seed <= 12; seed++) {
      const plan = generateRun(seed, { boss, level: 2 });
      for (const z of plan.stops)
        for (const r of z.def.rooms)
          if (r.kind === 'boss' || r.kind === 'mini') expect(r.w * r.h).toBeGreaterThanOrEqual(MIN_HALL_FLOOR[boss][r.kind === 'boss' ? 'boss' : 'mini']);
    }
  }, 30_000);
});

describe('story placement in whole runs', () => {
  it('rarely needs another layout attempt, and reports how often it retried (6.3)', { timeout: 300_000 }, () => {
    const before = { rooms: storyLog.rooms, failed: storyLog.failedAttempts, tries: [...storyLog.tries] };
    for (const boss of DUNGEON_IDS) for (const seed of [1, 2, 3, 4]) generateRun(seed, { boss, level: 2 });
    const rooms = storyLog.rooms - before.rooms;
    const failed = storyLog.failedAttempts - before.failed;
    const tries = storyLog.tries.map((n, i) => n - before.tries[i]!);
    console.log(`story placement: ${rooms} rooms, first story try ${tries[0]}, second ${tries[1]}, third ${tries[2]}, new layout attempts ${failed}`);
    expect(rooms).toBeGreaterThan(100);
    expect(failed / rooms).toBeLessThan(0.02);
  });
});
