import {
  generateTown,
  createPlayer,
  newSagaProgress,
  addItem,
  setOnline,
  mulberry32,
  archFrontOf,
  ensureRunPlaces,
} from '@varldstradet/shared';
import {
  TILE,
  startRun,
  runOf,
  tickSaga,
  tickRuns,
  enterStop,
  isSolidForPlayer,
  castSpell,
  classSpells,
  drinkPotion,
  setTarget,
  buffsOf,
  mapW,
  type Change,
  type ClassId,
} from '@varldstradet/shared';

// The PoC selects three generated stops and advances both shared clocks locally.
export function chapter(cls: ClassId, seed: number, index: number) {
  const world = generateTown();
  ensureRunPlaces(world);
  const p = createPlayer(world, 'Saga', { skin: '#f1c9a5', hair: '#2b2119', hairStyle: 'short' });
  p.saga = {
    ...newSagaProgress(),
    cls,
    heard: true,
    gear: {
      weapon: cls === 'krigare' ? 'jarnyxa' : cls === 'vaktare' ? 'jarnsvard' : 'ekstav',
      offhand: 'traskold',
      amulet: 'stenamulett',
    },
  };
  addItem(p.inventory, 'healing_potion', 3);
  setOnline(world, p.id, true);
  const front = archFrontOf(world);
  p.x = (front.x + 0.5) * TILE;
  p.y = (front.y + 1.5) * TILE;
  const rnd = mulberry32(98),
    party = { now: 1000000, ctx: () => ({ season: 'none' as const, now: party.now, rnd }) };
  startRun(world, p.id, { seed, level: 1, companion: false }, party.ctx());
  const run = runOf(world)!;
  const nodes = Object.keys(run.plan.stops).map(Number);
  const flocks = nodes.filter((n) => run.plan.stops[n]!.kind === 'flock');
  const node = index === 2 ? nodes.find((n) => run.plan.stops[n]!.kind === 'boss')! : flocks[index]!;
  if (run.node !== node) enterStop(world, run, node, party.ctx());
  const area = world.areas![run.key]!,
    inst = area.saga!,
    link = inst.run!;
  link.moves = [0, 1, 2];
  link.dmgMul = 0.36;
  link.hpMul = 0.65;
  link.levelHp = 0.14;
  link.bossMul = cls === 'helare' ? 0.16 : 0.38;
  link.ring = false;
  const events: Change[] = [];
  function step() {
    party.now += 50;
    tickSaga(area, run.key, 50, party.ctx(), events);
    events.push(...tickRuns(world, 50, party.ctx()));
  }
  step();
  const hero = inst.fighters[p.id]!;
  hero.pips = 1;
  function cleared() {
    return index === 2 ? inst.bossDown : inst.gateOpen;
  }
  // Breadth-first search on the same collision grid used for manual movement.
  function path(to?: { x: number; y: number }) {
    const w = mapW(area);
    const cell = (x: number, y: number) => Math.floor(y) * w + Math.floor(x);
    const start = cell(p.x / TILE, p.y / TILE);
    const targets = new Set<number>();
    if (to) targets.add(cell(to.x, to.y));
    else
      for (const m of Object.values(inst.mobs)) {
        if (index !== 2 && !run.plan.stops[node]!.required.includes(m.pack)) continue;
        const a = area.animals[m.id]!;
        targets.add(cell(a.x / TILE, a.y / TILE));
      }
    const queue = [start],
      parent = new Map([[start, -1]]);
    for (const i of queue) {
      if (targets.has(i)) {
        const route = [];
        for (let j = i; j !== start; j = parent.get(j)!) route.push({ x: (j % w) + 0.5, y: Math.floor(j / w) + 0.5 });
        return route.reverse();
      }
      for (const j of [i - 1, i + 1, i - w, i + w]) {
        if (parent.has(j) || isSolidForPlayer(area, j % w, Math.floor(j / w))) continue;
        parent.set(j, i);
        queue.push(j);
      }
    }
    return [];
  }
  function rune(power: boolean) {
    const b = (link.buffs[p.id] ??= buffsOf({}));
    if (power) b.power += 0.45;
    else b.taken += 0.4;
  }
  function use(slot: number, target?: number) {
    if (target) events.push(...setTarget(world, p.id, target));
    events.push(
      ...(slot === 5
        ? drinkPotion(world, p.id, party.ctx())
        : castSpell(world, p.id, classSpells(cls)[slot]!, target, party.ctx())),
    );
  }
  return { party, p, hero, inst, area, events, step, path, cleared, seed, node, use, rune };
}
export type Chapter = ReturnType<typeof chapter>;
