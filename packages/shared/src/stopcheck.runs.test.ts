// The validator on every stop of whole runs: seeds 1-6, both levels, all nine dungeons, plus the boss's stop with the replay modifier
// `vakten` (the guard room) for ten seeds.
import { beforeEach, describe, expect, it } from 'vitest';
import { DUNGEON_IDS, generateRun, type RunLevel } from './index.ts';
import { checkRoomPlans, checkStop } from './stopcheck.ts';

// One test per dungeon, so no single test blocks vitest's worker for long (see stopcheck.test.ts).
beforeEach(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

describe('checkStop on whole runs', () => {
  it.each(DUNGEON_IDS)('%s passes the rules on every stop of whole runs and of the replay boss with a guard room', (boss) => {
    const problems: string[] = [];
    for (const level of [0, 2] as RunLevel[])
      for (let seed = 1; seed <= 6; seed++) {
        const plan = generateRun(seed, { boss, level });
        for (const p of checkRoomPlans(plan)) problems.push(`${boss}:${seed}:${level} ${p}`);
        for (const z of plan.stops) for (const p of checkStop(plan, z.node)) problems.push(`${boss}:${seed}:${level}:${z.node} ${p}`);
      }
    // the boss's hall behind the mid-boss's guard room
    for (let seed = 1; seed <= 10; seed++) {
      const plan = generateRun(seed, { boss, level: 2, replay: true, modifiers: ['vakten'] });
      const node = plan.route.nodes.find((n) => n.kind === 'boss')!.id;
      expect(plan.stops[node]!.def.rooms.some((r) => r.kind === 'mini')).toBe(true);
      for (const p of checkStop(plan, node)) problems.push(`${boss}:${seed}:guard:${node} ${p}`);
      for (const p of checkRoomPlans(plan)) problems.push(`${boss}:${seed}:guard ${p}`);
    }
    expect(problems).toEqual([]);
  }, 60_000);
});
