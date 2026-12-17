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
  spawnSagaMob,
  rebuildOccupancy,
  castSpell,
  classSpells,
  drinkPotion,
  setTarget,
  buffsOf,
  tileIndex,
  type Change,
  type ClassId,
} from '@varldstradet/shared';

// The normal server advances a full route. Drive just the shared combat clock here.
export function chapter(cls: ClassId) {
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
  startRun(world, p.id, { seed: 3, level: 1, companion: false }, party.ctx());
  const run = runOf(world)!,
    area = world.areas![run.key]!,
    inst = area.saga!;
  area.objects = {};
  area.animals = {};
  rebuildOccupancy(area);
  area.terrain.fill('void');
  for (let y = 7; y < 18; y++) for (let x = 2; x < 22; x++) area.terrain[tileIndex(area, x, y)] = 'floor_stone';
  Object.assign(inst, { packs: [], mobs: {}, rests: [], gate: [], plates: [], start: { x: 12, y: 15 }, checkpoint: -1 });
  const link = inst.run!;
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
  }
  p.x = 12 * TILE;
  p.y = 15 * TILE;
  step();
  const hero = inst.fighters[p.id]!;
  const waves = [['gravrotta', 'gravrotta'], ['sjodraug', 'draugbage'], ['draugkung']];
  function wave(index: number) {
    inst.zones = [];
    hero.hp = hero.max;
    hero.cd = {};
    hero.pips = 1;
    delete hero.target;
    p.x = 12 * TILE;
    p.y = 15 * TILE;
    waves[index]!.forEach((species, i) => {
      const boss = index === 2;
      const a = spawnSagaMob(area, inst, species, (boss ? 12 : i ? 14 : 10) * TILE, 9 * TILE, boss ? 'boss' : 'mob', -1);

      if (boss) inst.boss = a.id;
    });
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
  return { party, p, hero, inst, area, events, step, wave, use, rune };
}
export type Chapter = ReturnType<typeof chapter>;
