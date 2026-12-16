/**
 * Repeat the route-preview audit from plans/03:
 *   packages/server/node_modules/.bin/tsx packages/shared/src/route-sweep.ts
 *
 * Every reachable node with at least two outgoing edges is an eligible fork, not a
 * player visit. Expected visits are a separate model: choose each outgoing edge
 * uniformly, independently, from the start. They are not telemetry.
 *
 * Room packs are the generated stop definition consumed by buildDungeon, in room
 * order. A required index points into that flattened list. Mini/boss stops can
 * have other packs; only the required indexes belong in the preview.
 */
import { generateRun, routePreview } from './runmap.ts';
import { DUNGEON_IDS } from './saga.ts';
import { RUN_LEVEL_MEDEL, type RunLevel } from './run.ts';

for (const level of [0, RUN_LEVEL_MEDEL] as RunLevel[]) {
  let runs = 0;
  let stops = 0;
  let forks = 0;
  let choices = 0;
  let differingGroups = 0;
  let differingMonsters = 0;
  let expectedVisits = 0;
  let expectedDifferentGroups = 0;
  const kinds: Record<string, number> = {};
  for (const boss of DUNGEON_IDS) {
    for (let seed = 1; seed <= 1000; seed++) {
      const plan = generateRun(seed, { boss, level });
      runs++;
      const visits = new Array<number>(plan.route.nodes.length).fill(0);
      visits[0] = 1;
      for (const node of plan.route.nodes) {
        const stop = plan.stops[node.id]!;
        const packs = stop.def.rooms.flatMap((room) => room.packs ?? []);
        const required = stop.required;
        const where = `${boss} level ${level} seed ${seed} node ${node.id} (${node.kind})`;
        if (new Set(required).size !== required.length || required.some((i) => !Number.isInteger(i) || i < 0 || i >= packs.length)) {
          throw new Error(`Invalid required pack index: ${where}`);
        }
        if (['flock', 'treasure', 'elite'].includes(node.kind) && required.length !== packs.length) {
          throw new Error(`Fight packs are not all required: ${where}`);
        }
        const preview = routePreview(stop);
        const monsters = required.reduce((sum, i) => sum + packs[i]!.length, 0);
        if (preview.groups !== required.length || preview.monsters !== monsters) {
          throw new Error(`Preview mismatch: ${where}; got ${JSON.stringify(preview)}, expected ${required.length} groups and ${monsters} monsters`);
        }
        stops++;
        kinds[node.kind] = (kinds[node.kind] ?? 0) + 1;
        const weight = visits[node.id]!;
        if (weight <= 0) throw new Error(`Unreachable node: ${where}`);
        if (node.next.length > 1) {
          forks++;
          choices += node.next.length;
          expectedVisits += weight;
          const previews = node.next.map((id) => routePreview(plan.stops[id]!));
          if (new Set(previews.map((p) => p.groups)).size > 1) {
            differingGroups++;
            expectedDifferentGroups += weight;
          }
          if (new Set(previews.map((p) => p.monsters)).size > 1) differingMonsters++;
        }
        for (const next of node.next) visits[next] = visits[next]! + weight / node.next.length;
      }
      if (Math.abs(visits[visits.length - 1]! - 1) > 1e-9) throw new Error(`Probability did not reach boss: ${boss} ${level} ${seed}`);
    }
  }
  console.log(JSON.stringify({ level, runs, stops, kinds, eligibleForks: forks, forkChoices: choices, forksWithDifferentGroups: differingGroups, forksWithDifferentMonsters: differingMonsters, uniformModelExpectedForkVisits: +expectedVisits.toFixed(2), uniformModelExpectedVisitsWithDifferentGroups: +expectedDifferentGroups.toFixed(2) }, null, 2));
}
