// A hero's own holme (DESIGN.md 7.5, phase 3): walked to over Bifrost from the town, made once, with Klädkistan and Hundkojan.
import { afterAll, describe, expect, it } from 'vitest';
import {
  NPCS,
  TILE,
  createPlayer,
  generateTown,
  generateWorld,
  getArea,
  holmeKey,
  mapH,
  mulberry32,
  performAction,
  setOnline,
  tick,
  type Change,
  type PlayerState,
  type SimCtx,
  type WorldState,
} from './index.ts';

// generateTown moves the lobby NPCs; put them back for the other test files
const saved = Object.fromEntries(Object.entries(NPCS).map(([k, n]) => [k, { ...n }]));
afterAll(() => {
  for (const [k, n] of Object.entries(saved)) Object.assign((NPCS as Record<string, object>)[k]!, n);
});

const ctx = (): SimCtx => ({ season: 'none', rnd: mulberry32(7), now: 1_000_000 });
const look = { skin: '#f0c0a0', hair: '#553322', hairStyle: 'short' as const };

function town(): { farm: WorldState; a: PlayerState } {
  const farm = generateTown();
  const a = createPlayer(farm, 'Astrid', look);
  setOnline(farm, a.id, true);
  return { farm, a };
}

const stand = (p: PlayerState, tx: number, ty: number): void => {
  p.x = (tx + 0.5) * TILE;
  p.y = (ty + 0.5) * TILE;
  delete p.moveLock;
};

/** Ticks until the move lock has worn off (or a few seconds pass). */
const settle = (farm: WorldState, out: Change[] = []) => {
  for (let i = 0; i < 40; i++) out.push(...tick(farm, 50, ctx()));
  return out;
};

describe('the holme', () => {
  it('walking off the end of the town\'s Bifrost takes you to your own holme, and back', () => {
    const { farm, a } = town();
    stand(a, 32, mapH(farm) - 2);
    const out = settle(farm);
    expect(a.area).toBe(holmeKey(a.id));
    expect(out.some((c) => c.t === 'areaData' && c.to === a.id)).toBe(true);
    // the same holme every time: it is made once
    const holme = getArea(farm, holmeKey(a.id))!;
    expect(getArea(farm, holmeKey(a.id))).toBe(holme);
    // and off its Bifrost, back to the town
    stand(a, 32, mapH(holme) - 2);
    settle(farm);
    expect(a.area).toBe('farm');
  });

  it('starts with the longhouse, Klädkistan and Hundkojan, no sample loot and no färdport', () => {
    const { farm, a } = town();
    const kinds = Object.values(getArea(farm, holmeKey(a.id))!.objects).map((o) => o.kind);
    for (const k of ['longhouse', 'sea_chest', 'hound_hut', 'yard_gate']) expect(kinds).toContain(k);
    for (const k of ['fardport', 'gear_stand', 'trophy_draugkung', 'solruna']) expect(kinds).not.toContain(k);
  });

  it('Klädkistan opens the looks and Hundkojan the pets\' gear', () => {
    const { farm, a } = town();
    stand(a, 32, mapH(farm) - 2);
    settle(farm);
    const holme = getArea(farm, holmeKey(a.id))!;
    const chest = Object.values(holme.objects).find((o) => o.kind === 'sea_chest')!;
    const hut = Object.values(holme.objects).find((o) => o.kind === 'hound_hut')!;
    stand(a, chest.x, chest.y + 1);
    expect(performAction(holme, a.id, chest.x, chest.y, ctx())).toContainEqual({ t: 'open', to: a.id, ui: 'looks' });
    stand(a, hut.x, hut.y + 1);
    expect(performAction(holme, a.id, hut.x, hut.y, ctx())).toContainEqual({ t: 'open', to: a.id, ui: 'petGear' });
  });

  it('today\'s Gården has no Bifrost to walk off: nothing changes there', () => {
    const farm = generateWorld(1);
    const a = createPlayer(farm, 'Bo', look);
    setOnline(farm, a.id, true);
    stand(a, 32, mapH(farm) - 2);
    settle(farm);
    expect(a.area).toBe('farm');
  });
});
