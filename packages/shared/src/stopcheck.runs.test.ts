// The validator on every stop of whole runs: seeds 1-2 (seed counts kept small, a stop takes ~30 ms; the 200 sampled seeds are in
// stopcheck.test.ts), both levels, all nine dungeons, plus the boss's stop with the replay modifier `vakten` (the guard room).
import { beforeEach, describe, expect, it } from 'vitest';
import { DUNGEON_IDS, generateRun, type RunLevel } from './index.ts';
import { checkStop } from './stopcheck.ts';

/** Rule 3 failures of today's layouts, as `dungeon:seed:level:node` (see stopcheck.test.ts for why they are listed, not dropped). */
const RULE3_TODAY: string[] = [
  'hel:1:0:1',
  'hel:1:2:1',
  'dvarg:1:0:1',
  'dvarg:1:2:1',
  'orm:1:0:1',
  'orm:1:2:1',
  'alv:1:0:1',
  'alv:1:2:1',
  'loke:1:0:1',
  'loke:1:2:1',
];

// One test per dungeon, so no single test blocks vitest's worker for long (see stopcheck.test.ts).
// These tests are long and synchronous: yield to the event loop before each, so vitest's worker can answer its runner
// (otherwise "Timeout calling onTaskUpdate" once a file has blocked for a minute).
beforeEach(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

describe('checkStop on whole runs of today\'s layouts', () => {
  it.each(DUNGEON_IDS)('%s passes rules 1, 2, 5 and 8 on every stop and rule 3 on every stop but the listed ones', (boss) => {
    const other: string[] = [];
    const rule3: string[] = [];
    for (const level of [0, 2] as RunLevel[])
      for (let seed = 1; seed <= 2; seed++) {
        const plan = generateRun(seed, { boss, level });
        for (const z of plan.stops)
          for (const p of checkStop(plan, z.node)) (p.startsWith('rule 3') ? rule3 : other).push(`${boss}:${seed}:${level}:${z.node} ${p}`);
      }
    // the boss's hall behind the mid-boss's guard room
    for (let seed = 1; seed <= 10; seed++) {
      const plan = generateRun(seed, { boss, level: 2, replay: true, modifiers: ['vakten'] });
      const node = plan.route.nodes.find((n) => n.kind === 'boss')!.id;
      expect(plan.stops[node]!.def.rooms.some((r) => r.kind === 'mini')).toBe(true);
      for (const p of checkStop(plan, node)) (p.startsWith('rule 3') ? rule3 : other).push(`${boss}:${seed}:guard:${node} ${p}`);
    }
    expect(other).toEqual([]);
    if (!process.env.STOPCHECK_PRINT) expect(rule3.map((s) => s.split(' ')[0])).toEqual(RULE3_TODAY.filter((c) => c.startsWith(`${boss}:`)));
    else console.log('R3 ' + JSON.stringify(rule3.map((s) => s.split(' ')[0])));
  }, 120_000);
});
