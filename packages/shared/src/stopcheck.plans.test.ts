// Every room plan of every kind of stop it fits, and every room outline (rect, oval, octagon, cross, cave, gallery) forced on every room of
// every chapter, through the validator. The base kits build rectangles only, so the outlines are forced with a kit of the test's own
// (`RunOptions.kit`): the engine and the validator must handle all of them for the chapter kits that come after.
import { beforeEach, describe, expect, it } from 'vitest';
import { DUNGEON_IDS, KITS, NODE_KINDS, ROOM_PLANS, ROOM_SHAPES, generateRun, planStop, plansOf, stopStreams, type NodeKind, type RoomPlanId, type RoomShape, type RunPlan } from './index.ts';
import { checkRoomPlans, checkStop } from './stopcheck.ts';
import { planFits } from './stoplayout.ts';
import { baseKit } from './kits.ts';

beforeEach(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

/** The run `plan` with stop `node` laid out in room plan `p` instead of the one it was dealt. */
function withPlan(plan: RunPlan, node: number, p: RoomPlanId): RunPlan {
  const z = plan.stops[node]!;
  const replaced = planStop(plan.seed, plan.route.nodes[node]!, plan.boss, plan.modifiers, plan.route.level, plan.look, stopStreams(plan.seed, node, plan.look), p, KITS[plan.boss]);
  return { ...plan, stops: plan.stops.map((q) => (q === z ? replaced : q)) };
}

describe('every room plan of every kind of stop', () => {
  it.each(DUNGEON_IDS)('%s: each plan that fits a kind of stop passes the validator on three seeds', async (boss) => {
    const problems: string[] = [];
    const seen = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      // (let the test runner report in between seeds: every chapter draws terrain now, and a worker that never does times out)
      await new Promise((r) => setImmediate(r));
      const plan = generateRun(seed, { boss, level: 2, replay: true, modifiers: ['vakten'] });
      for (const n of plan.route.nodes) {
        // one stop of each kind per seed, every plan that fits it
        if (seen.has(`${seed}:${n.kind}`)) continue;
        seen.add(`${seed}:${n.kind}`);
        for (const p of plansOf(n.kind, n.kind === 'boss')) {
          if (!planFits(n.kind, n.kind === 'boss', p, boss, KITS[boss])) continue;
          const forced = withPlan(plan, n.id, p);
          expect(forced.stops[n.id]!.plan).toBe(p);
          for (const q of checkStop(forced, n.id)) problems.push(`${boss}:${seed}:${n.id} ${n.kind}/${p} ${q}`);
        }
      }
    }
    expect(problems).toEqual([]);
  }, 60_000);

  it('every kind of stop has at least four plans that fit it in every chapter, so a stop can always differ from the ones before it', () => {
    for (const boss of DUNGEON_IDS)
      for (const kind of NODE_KINDS as readonly NodeKind[])
        for (const guard of kind === 'boss' ? [false, true] : [false]) {
          const fit = ROOM_PLANS.filter((p) => plansOf(kind, guard).includes(p) && planFits(kind, guard, p, boss, KITS[boss]));
          expect(fit.length, `${boss} ${kind}${guard ? ' with a guard' : ''}`).toBeGreaterThanOrEqual(guard ? 2 : 4);
        }
  });
});

describe('every room outline, forced on every room', () => {
  const FORCED = ROOM_SHAPES.filter((s) => s !== 'rect');
  it.each(DUNGEON_IDS)('%s: oval, octagon, cross, cave and gallery rooms pass the validator on every stop of three runs, the guard room included', async (boss) => {
    const problems: string[] = [];
    for (const shape of FORCED as RoomShape[]) {
      await new Promise((r) => setImmediate(r));
      // (on the chapter's base kit, with no terrain: the outlines are what is tested here, and `stopterrain.test.ts` tests the terrain)
      const kit = { ...baseKit(boss), shapes: [shape] };
      for (let seed = 1; seed <= 3; seed++) {
        const plan = generateRun(seed, { boss, level: seed === 2 ? 0 : 2, kit, ...(seed === 3 ? { replay: true, modifiers: ['vakten'] } : {}) });
        for (const z of plan.stops) {
          // (a hall and a boss's stop are never caves, they take ovals; a room of packs is never a gallery, it takes a rectangle)
          const alt = shape === 'cave' ? 'oval' : shape === 'gallery' ? 'rect' : shape;
          expect(z.def.rooms.every((r) => (r.shape ?? 'rect') === shape || (r.shape ?? 'rect') === alt), `${boss} ${shape} stop ${z.node}`).toBe(true);
          for (const p of checkStop(plan, z.node)) problems.push(`${boss}:${shape}:${seed}:${z.node} ${p}`);
        }
        for (const p of checkRoomPlans(plan)) problems.push(`${boss}:${shape}:${seed} ${p}`);
      }
    }
    expect(problems).toEqual([]);
  }, 60_000);
});
