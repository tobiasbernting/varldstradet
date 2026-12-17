// A guard for the move of the stop layout into stoplayout.ts (plans/06-dungeon-layouts.md, PR 1): for seeds 1-50, every dungeon and
// run levels 0 and 2, the plan of a run and (seeds 1-10) every built stop must stay byte-identical. One hash per (dungeon, level)
// was captured from the code before the move. PR 3 replaces the generator on purpose and then replaces this file with it.
// To print fresh hashes: SNAPSHOT_PRINT=1 pnpm --filter @varldstradet/shared exec vitest run src/stoplayout.snapshot.test.ts
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { DUNGEON_IDS, TILE, buildStop, generateRun, type DungeonId, type RunLevel } from './index.ts';

/** JSON with sorted keys, so the hash does not depend on the order the fields were written in. The `look` fields (PR 2) are left out: they are new data, not a change to the stops, so the captured hashes stay as they were. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined && k !== 'look')
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable(o[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v) ?? 'null';
}

const LEVELS: RunLevel[] = [0, 2];
const PLAN_SEEDS = 50;
const BUILD_SEEDS = 10;

function fingerprint(boss: DungeonId, level: RunLevel): string {
  const h = createHash('sha256');
  for (let seed = 1; seed <= PLAN_SEEDS; seed++) {
    const plan = generateRun(seed, { boss, level });
    h.update(stable(plan));
    if (seed > BUILD_SEEDS) continue;
    for (const z of plan.stops) {
      const w = buildStop(plan, z.node, `saga:run${seed}z${z.node}`);
      h.update(w.terrain.join(','));
      h.update(
        stable(
          Object.values(w.objects)
            .sort((a, b) => a.id - b.id)
            .map((o) => [o.kind, o.x, o.y, o.variant ?? 0]),
        ),
      );
      const inst = w.saga!;
      h.update(stable({ start: inst.start, exit: inst.exit, rests: inst.rests, gate: inst.gate, packs: inst.packs }));
      h.update(
        stable(
          Object.values(inst.mobs)
            .sort((a, b) => a.id - b.id)
            .map((m) => [m.species, m.kind, m.pack, m.home.x, m.home.y, w.animals[m.id]!.x, w.animals[m.id]!.y, TILE]),
        ),
      );
    }
  }
  return h.digest('hex').slice(0, 16);
}

const EXPECTED: Record<string, string> = {
  'draug:0': 'fa55a38e35f08a56',
  'draug:2': 'ce1716e20749f905',
  'frost:0': 'b8d93bc32ce159b0',
  'frost:2': 'c271835a3df31025',
  'surt:0': 'c61d7ed8d1ebce32',
  'surt:2': '6440a2c12a749c93',
  'hel:0': '89f02603abbd0b09',
  'hel:2': 'fb4c452e0291d0f8',
  'dvarg:0': '47414e9e834da8e3',
  'dvarg:2': '5ac5d697b0958634',
  'orm:0': 'e28150872d940efc',
  'orm:2': 'c7e28599ab1789d0',
  'alv:0': 'd095666db98e6ce8',
  'alv:2': 'e23f1610ccba438e',
  'fenrir:0': '0f0440d7c5b21a30',
  'fenrir:2': 'f4a2df6eae51e283',
  'loke:0': '0bd40371e0bd1367',
  'loke:2': '1999b094881340cc',
};

// These tests are long and synchronous: yield to the event loop before each, so vitest's worker can answer its runner
// (otherwise "Timeout calling onTaskUpdate" once a file has blocked for a minute).
beforeEach(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

describe('stop generation snapshot (seeds 1-50, levels 0 and 2)', () => {
  for (const boss of DUNGEON_IDS)
    for (const level of LEVELS)
      it(`${boss} level ${level} is unchanged`, () => {
        const got = fingerprint(boss, level);
        if (process.env.SNAPSHOT_PRINT) console.log(`SNAP ${boss}:${level} ${got}`);
        else expect(got).toBe(EXPECTED[`${boss}:${level}`]);
      }, 60_000);
});
