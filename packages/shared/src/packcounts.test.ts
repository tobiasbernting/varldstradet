// Pins the number of packs (and of monsters in each) of every stop of seeds 1-200 in all nine run dungeons, at run levels 0, 1 and 2 (level 1
// alone on a pull request)
// (plans/06-dungeon-layouts.md, PR 2). `planStop`'s main stream draws the pack counts, so when PR 3 takes the template pick out of it,
// the throwaway draw (`drawLegacyTemplate`, runmap.ts) must stay or every existing seed's packs shift and this test fails.
// The hashes were captured BEFORE the streams and look fields were added. To print fresh ones:
// SNAPSHOT_PRINT=1 pnpm --filter @varldstradet/shared exec vitest run src/packcounts.test.ts
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { DUNGEON_IDS, generateRun, type DungeonId, type RunLevel } from './index.ts';
import { baseKit } from './kits.ts';
import { FULL_SWEEP } from './test-sweep.ts';

// all three levels nightly, level 1 alone on a pull request (see test-sweep.ts)
const LEVELS: RunLevel[] = FULL_SWEEP ? [0, 1, 2] : [1];
const SEEDS = 200;

/** Per stop: the packs of each room as the number of monsters in each pack. */
function counts(boss: DungeonId, level: RunLevel, from = 1, to = SEEDS): string[] {
  const out: string[] = [];
  for (let seed = from; seed <= to; seed++) {
    // (on the chapter's base kit: no terrain to draw, so the runs are quick, and the counts come from the main stream whatever the kit)
    const plan = generateRun(seed, { boss, level, kit: baseKit(boss) });
    out.push(plan.stops.map((z) => `${z.kind}:${z.def.rooms.map((r) => (r.packs ?? []).map((p) => p.length).join('.')).join('/')}`).join(' '));
  }
  return out;
}

const hash = (xs: string[]): string => createHash('sha256').update(xs.join('\n')).digest('hex').slice(0, 16);

const EXPECTED: Record<string, string> = {
  'draug:0': 'b49473fc64ff1ca9',
  'draug:1': 'babadb2ce3863aba',
  'draug:2': '6de366910c1772a7',
  'frost:0': 'f469a05414aed7ee',
  'frost:1': 'd6cf0af161ba4151',
  'frost:2': '600881e206741a46',
  'surt:0': 'b9ed03638174f542',
  'surt:1': '615cbb1510bc1b6e',
  'surt:2': 'f4604dff48f7cb27',
  'hel:0': 'dcfcd26fcbcb0858',
  'hel:1': '321556dbd723070e',
  'hel:2': '1540aa6e7e2062d1',
  'dvarg:0': '70b155952ad7a708',
  'dvarg:1': 'e0959e8390b2a832',
  'dvarg:2': '1a4f7de18ac944ee',
  'orm:0': 'e33b84a12ce4cee6',
  'orm:1': '4a773618d49c912e',
  'orm:2': '636f02639a80455a',
  'alv:0': '657170f18715fd3c',
  'alv:1': '4bcd551f67dc108c',
  'alv:2': 'ced0dafd64d08f02',
  'fenrir:0': '3d49cc844ab1f3e5',
  'fenrir:1': 'e7f10359832a242b',
  'fenrir:2': '07aff5b50baa69d8',
  'loke:0': '7034f2e3e2dd2af2',
  'loke:1': 'd320e96c9807c83e',
  'loke:2': 'fb8c129cc0783640',
};

describe('pack counts per stop (seeds 1-200)', () => {
  // yield to the worker between the heavy tests, so vitest's RPC does not time out (one test per dungeon and level keeps each short)
  beforeEach(() => new Promise<void>((r) => setTimeout(r, 0)));
  for (const boss of DUNGEON_IDS) {
    for (const level of LEVELS) {
      const slice = 50;
      const got: string[] = [];
      for (let from = 1; from <= SEEDS; from += slice) {
        const to = Math.min(SEEDS, from + slice - 1);
        it(`${boss} level ${level}${slice < SEEDS ? ` (seeds ${from}-${to})` : ''}`, () => {
          got.push(...counts(boss, level, from, to));
          if (to < SEEDS) return;
          const h = hash(got);
          if (process.env.SNAPSHOT_PRINT) console.log(`  '${boss}:${level}': '${h}',`);
          else expect(h).toBe(EXPECTED[`${boss}:${level}`]);
        });
      }
    }
  }
});
