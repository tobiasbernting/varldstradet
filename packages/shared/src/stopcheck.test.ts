// The validator on today's layouts (plans/06-dungeon-layouts.md, PR 1): the baseline every later generator must beat.
// A stop takes about 30 ms to build and check, so the 200 seeds are sampled, one stop per seed and dungeon (see `sample`); the
// whole runs of the first seeds, all stops, are in stopcheck.runs.test.ts. Both files together stay inside about a minute each.
import { beforeEach, describe, expect, it } from 'vitest';
import { DUNGEON_IDS, generateRun, type DungeonId, type RunLevel } from './index.ts';
import { checkStop } from './stopcheck.ts';

/** The stop a seed checks: every sixth seed the Mellanboss, every sixth the boss, else a stop that rotates with the seed. */
function sample(plan: ReturnType<typeof generateRun>, seed: number): number {
  const nodes = plan.route.nodes;
  if (seed % 6 === 0) return nodes.find((n) => n.kind === 'mini')!.id;
  if (seed % 6 === 1) return nodes.find((n) => n.kind === 'boss')!.id;
  return nodes[(seed * 7) % nodes.length]!.id;
}

/**
 * Rule 3 FAILS on some of today's stops: a prop (decor) stands in the row next to a corridor mouth, so the room's way into the
 * corridor has no 3 × 3 free block (a body three tiles wide cannot be sure to pass). Plan 6.3 rule 3 forbids exactly that
 * ("no blocker, prop or hazard within two tiles of a corridor mouth"), and the new generator (PR 3) must keep it. The rule is not weakened:
 * the exact cases are listed here as `dungeon:seed:level:node`, the test fails if a stop outside the list fails or a listed one starts to pass.
 */
const RULE3_TODAY: string[] = [
  'draug:93:0:5',
  'draug:119:0:16',
  'draug:169:0:17',
  'frost:34:2:10',
  'frost:68:2:0',
  'frost:74:2:8',
  'frost:100:2:3',
  'frost:135:0:5',
  'frost:197:0:11',
  'surt:63:0:16',
  'surt:113:0:11',
  'surt:119:0:16',
  'hel:61:0:18',
  'hel:73:0:19',
  'hel:93:0:5',
  'hel:121:0:16',
  'hel:155:0:13',
  'hel:170:2:2',
  'dvarg:83:0:3',
  'dvarg:93:0:11',
  'orm:19:0:18',
  'orm:55:0:17',
  'orm:67:0:18',
  'orm:74:2:8',
  'orm:93:0:5',
  'orm:119:0:16',
  'orm:127:0:18',
  'alv:68:2:14',
  'alv:83:0:3',
  'alv:93:0:5',
  'alv:113:0:11',
  'fenrir:27:0:9',
  'fenrir:197:0:11',
  'loke:83:0:3',
];

// One test per dungeon: a single test of all nine blocks vitest's worker for over a minute on CI ("Timeout calling onTaskUpdate").
// These tests are long and synchronous: yield to the event loop before each, so vitest's worker can answer its runner
// (otherwise "Timeout calling onTaskUpdate" once a file has blocked for a minute).
beforeEach(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

describe('checkStop on today\'s layouts: 200 seeds × nine dungeons, one stop each', () => {
  it.each(DUNGEON_IDS)('%s passes rules 1, 2, 5 and 8 everywhere and rule 3 everywhere but the listed cases', (boss) => {
    const other: string[] = [];
    const rule3: string[] = [];
    for (let seed = 1; seed <= 200; seed++) {
      const level: RunLevel = seed % 2 ? 0 : 2;
      const plan = generateRun(seed, { boss: boss as DungeonId, level });
      const node = sample(plan, seed);
      const at = `${boss}:${seed}:${level}:${node}`;
      for (const p of checkStop(plan, node)) (p.startsWith('rule 3') ? rule3 : other).push(`${at} ${p}`);
      if (process.env.STOPCHECK_PRINT && rule3.length && rule3[rule3.length - 1]!.startsWith(at)) console.log(`R3 ${at}`);
    }
    expect(other).toEqual([]);
    if (!process.env.STOPCHECK_PRINT) expect(rule3.map((s) => s.split(' ')[0])).toEqual(RULE3_TODAY.filter((c) => c.startsWith(`${boss}:`)));
  }, 120_000);
});
