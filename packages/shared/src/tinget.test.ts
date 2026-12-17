import { describe, expect, it } from 'vitest';
import { HOLME_BIFROST_TOP, TOWN_BIFROST_END } from './homekeys.ts';
import { SPAWN, addObject, emptyWorld, mapH, mapW, tileIndex } from './map.ts';
import { createPlayer, isSolidForPlayer } from './sim.ts';
import { generateHolme, generateTown, generateWorld, relayLobby } from './tinget.ts';
import { TILE, type WorldState } from './types.ts';

const kinds = (w: WorldState) => Object.values(w.objects).map((o) => o.kind);

/** Tiles a hero can reach on foot from (sx, sy). */
function reach(w: WorldState, sx: number, sy: number): Set<number> {
  const seen = new Set<number>([tileIndex(w, sx, sy)]);
  const q: [number, number][] = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx;
      const ny = y + dy;
      if (isSolidForPlayer(w, nx, ny)) continue;
      const i = tileIndex(w, nx, ny);
      if (seen.has(i)) continue;
      seen.add(i);
      q.push([nx, ny]);
    }
  }
  return seen;
}

/** True when some tile within 2 of (x, y) is in `r`. */
const near = (w: WorldState, r: Set<number>, x: number, y: number) => {
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (r.has(tileIndex(w, x + dx, y + dy))) return true;
  return false;
};

/** Ground that is not void on the map's border, (Bifrost now ends in the void). */
const borderLand = (w: WorldState) => {
  const out: string[] = [];
  for (let y = 0; y < mapH(w); y++)
    for (let x = 0; x < mapW(w); x++) {
      if (x > 0 && y > 0 && x < mapW(w) - 1 && y < mapH(w) - 1) continue;
      const t = w.terrain[tileIndex(w, x, y)]!;
      if (t !== 'void' && t !== 'bifrost') out.push(`${x},${y}:${t}`);
    }
  return out;
};

describe('Tinget vid Asken (town greybox)', () => {
  const town = generateTown();

  it('is the same map every time', () => {
    expect(generateTown().terrain).toEqual(town.terrain);
    expect(kinds(generateTown())).toEqual(kinds(town));
  });

  it('has the trunk, the färdport, the sagaträd, Budkavlen, Sagahallen and a stone for every boss', () => {
    const k = kinds(town);
    for (const want of ['ask_trunk', 'fardport', 'yggdrasil', 'party_board', 'saga_hall', 'saga_stone', 'yard_gate']) expect(k).toContain(want);
    expect(k.filter((x) => x === 'rune_stone')).toHaveLength(9);
  });

  it('floats in the void: nothing but void and Bifrost on the border', () => {
    expect(borderLand(town)).toEqual([]);
  });

  it('every islet can be walked to from the square, and the void stops you', () => {
    const r = reach(town, 32, 26);
    for (const [x, y, name] of [[7, 24, 'Völvans holme'], [57, 24, 'Sagahallen'], [15, 43, 'Långelden'], [48, 43, 'Smedjan'], [32, TOWN_BIFROST_END, 'Bifrost']] as const)
      expect(near(town, r, x, y), name).toBe(true);
    expect(r.has(tileIndex(town, 2, 50))).toBe(false);
  });
});

describe('a holme (home greybox)', () => {
  const holme = generateHolme();

  it('is the same map every time', () => {
    expect(generateHolme().terrain).toEqual(holme.terrain);
  });

  it('has the longhouse, the sagaträd, the gate and the keepsakes', () => {
    const k = kinds(holme);
    for (const want of ['longhouse', 'yggdrasil', 'yard_gate', 'sea_chest', 'hound_hut', 'saga_plate']) expect(k).toContain(want);
  });

  it('floats in the void, and the yard reaches the bridge home', () => {
    expect(borderLand(holme)).toEqual([]);
    const r = reach(holme, 32, 33);
    expect(near(holme, r, 32, HOLME_BIFROST_TOP)).toBe(true);
    expect(near(holme, r, 24, 35)).toBe(true);
  });
});

describe('the lobby saved before the town', () => {
  /** A save of the old homestead lobby: grass, its farmhouse and kennel, a hero by the house and their dog. */
  function oldSave(): WorldState {
    const w = emptyWorld();
    addObject(w, 'house', 8, 5);
    addObject(w, 'kennel', 18, 21);
    for (let i = 0; i < 40; i++) addObject(w, 'tree_pine', i, 60);
    const p = createPlayer(w, 'Astrid', { skin: '#f0c0a0', hair: '#553322', hairStyle: 'short' });
    p.x = 10.5 * TILE;
    p.y = 9.5 * TILE;
    w.animals[w.nextId] = { id: w.nextId++, species: 'dog', name: 'Fido', x: p.x, y: p.y + 3, facing: 'down', moving: true, hearts: 0, heartProgress: 0, fed: false, petted: true, owner: p.id } as WorldState['animals'][number];
    return w;
  }

  it('is laid again as Tinget vid Asken once; heroes and pets stand on the square, no stored id is reused', () => {
    const w = oldSave();
    const oldIds = Object.keys(w.objects).map(Number);
    const hero = Object.values(w.players)[0]!;
    const before = { players: Object.keys(w.players), animals: Object.keys(w.animals), inv: JSON.stringify(hero.inventory) };
    expect(relayLobby(w)).toBe(true);
    expect(w.terrain).toEqual(generateWorld().terrain);
    expect(kinds(w).sort()).toEqual(kinds(generateWorld()).sort());
    for (const id of Object.keys(w.objects).map(Number)) expect(oldIds).not.toContain(id);
    expect([Object.keys(w.players), Object.keys(w.animals), JSON.stringify(hero.inventory)]).toEqual([before.players, before.animals, before.inv]);
    const r = reach(w, SPAWN.x, SPAWN.y);
    const at = (o: { x: number; y: number }) => tileIndex(w, Math.floor(o.x / TILE), Math.floor(o.y / TILE));
    expect(r.has(at(hero))).toBe(true);
    for (const a of Object.values(w.animals)) expect(w.terrain[at(a)]).not.toBe('void');
    // once only
    const again = JSON.stringify(w);
    expect(relayLobby(w)).toBe(false);
    expect(JSON.stringify(w)).toBe(again);
  });

  it('a new server starts in the town and is never laid again', () => {
    const w = generateWorld();
    expect(w.terrain).toContain('void');
    expect(relayLobby(w)).toBe(false);
  });
});
