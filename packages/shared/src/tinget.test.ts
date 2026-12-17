import { afterAll, describe, expect, it } from 'vitest';
import { NPCS } from './data.ts';
import { mapH, mapW, tileIndex } from './map.ts';
import { isSolidForPlayer } from './sim.ts';
import { generateHolme, generateTown } from './tinget.ts';
import type { WorldState } from './types.ts';

// generateTown / generateHolme move the lobby NPCs; put them back for the other test files
const saved = Object.fromEntries(Object.entries(NPCS).map(([k, n]) => [k, { ...n }]));
afterAll(() => {
  for (const [k, n] of Object.entries(saved)) Object.assign((NPCS as Record<string, object>)[k]!, n);
});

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

/** Ground that is not void on the map's border, other than the Bifrost bridge leaving south. */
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
    for (const [x, y, name] of [[7, 24, 'Völvans holme'], [57, 24, 'Sagahallen'], [15, 43, 'Långelden'], [48, 43, 'Smedjan'], [32, 62, 'Bifrost']] as const)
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
    const r = reach(holme, 32, 28);
    expect(near(holme, r, 32, 62)).toBe(true);
    expect(near(holme, r, 27, 23)).toBe(true);
  });
});
