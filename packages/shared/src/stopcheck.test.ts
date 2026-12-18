// The validator on the new generator (plans/06-dungeon-layouts.md, 6.3): 200 seeds × nine dungeons (50 on a pull request, all 200 nightly,
// see test-sweep.ts), three stops each, every rule must hold everywhere (rule 3 included: no stop is excused). A stop takes about 5 ms to build and check; the whole runs of the first seeds, all
// stops, are in stopcheck.runs.test.ts, and every room plan of every kind of stop and every room outline in stopcheck.plans.test.ts.
import { beforeEach, describe, expect, it } from 'vitest';
import { DUNGEON_IDS, generateRun, type DungeonId, type RunLevel } from './index.ts';
import { checkRoomPlans, checkStop } from './stopcheck.ts';
import { FULL_SWEEP } from './test-sweep.ts';

const SEEDS = FULL_SWEEP ? 200 : 50;
const FROM = Array.from({ length: SEEDS / 25 }, (_, k) => 1 + 25 * k);
/** Per chapter, how many layout attempts each stop of these runs needed (the same runs, so they are made once). */
const attempts = new Map<DungeonId, number[]>(DUNGEON_IDS.map((d) => [d, []]));

/** The stops a seed checks: every sixth seed the Mellanboss, every sixth the boss, else stops that rotate with the seed. */
function sample(plan: ReturnType<typeof generateRun>, seed: number): number[] {
  const nodes = plan.route.nodes;
  const rot = [(seed * 7) % nodes.length, (seed * 11 + 3) % nodes.length, (seed * 13 + 5) % nodes.length];
  if (seed % 6 === 0) return [nodes.find((n) => n.kind === 'mini')!.id, ...rot.slice(0, 2)];
  if (seed % 6 === 1) return [nodes.find((n) => n.kind === 'boss')!.id, ...rot.slice(0, 2)];
  return rot;
}

// One test per dungeon: a single test of all nine blocks vitest's worker for a long time ("Timeout calling onTaskUpdate").
// These tests are long and synchronous: yield to the event loop before each, so vitest's worker can answer its runner.
beforeEach(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

describe('checkStop on the generated stops: 200 seeds × nine dungeons (50 on a pull request)', () => {
  // (each eighth of the seeds is a test of its own, a few seconds, so a slow runner stays far from vitest's limits: every chapter's runs
  // draw terrain)
  it.each(DUNGEON_IDS.flatMap((boss) => FROM.map((from) => [boss, from]) as [DungeonId, number][]))('%s passes rules 1, 2, 3, 5, 7 and 8 on every stop it checks (seeds from %i)', (boss, from) => {
    const problems: string[] = [];
    for (let seed = from; seed < from + 25; seed++) {
      const level: RunLevel = seed % 2 ? 0 : 2;
      const plan = generateRun(seed, { boss: boss as DungeonId, level });
      for (const p of checkRoomPlans(plan)) problems.push(`${boss}:${seed}:${level} ${p}`);
      for (const z of plan.stops) attempts.get(boss as DungeonId)!.push(z.attempts);
      for (const node of new Set(sample(plan, seed))) for (const p of checkStop(plan, node)) problems.push(`${boss}:${seed}:${level}:${node} ${p}`);
    }
    expect(problems).toEqual([]);
  }, 60_000);

  // (after the sweep above, on its runs: each chapter's tests stay together when CI splits this file by chapter)
  it.each(DUNGEON_IDS)('%s: a stop is nearly always the first layout tried (attempts stay low)', (boss) => {
    const sorted = [...attempts.get(boss)!].sort((x, y) => x - y);
    expect(sorted.length).toBeGreaterThan(SEEDS * 9);
    const p99 = sorted[Math.floor(sorted.length * 0.99)]!;
    expect(sorted.reduce((a, b) => a + b, 0) / sorted.length, `${boss} mean`).toBeLessThan(0.5);
    expect(p99, `${boss} 99th percentile`).toBeLessThanOrEqual(6);
    expect(sorted[sorted.length - 1]!, `${boss} most`).toBeLessThan(60);
  });
});
