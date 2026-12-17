// A hero's own holme (DESIGN.md 7.5, phase 3): walked to over Bifrost from the town, made once, with Klädkistan and Hundkojan.
import { describe, expect, it } from 'vitest';
import {
  HOLME_DOOR,
  TILE,
  createPlayer,
  generateTown,
  adoptPet,
  nameAnimal,
  T,
  getArea,
  holmeKey,
  homeKey,
  leaveHouse,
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
    // you come in from the top, facing down, and keep walking the way you came
    expect(a.facing).toBe('down');
    expect(Math.floor(a.y / TILE)).toBeLessThan(10);
    // and up off its Bifrost, back to the town
    stand(a, 32, 1);
    settle(farm);
    expect(a.area).toBe('farm');
  });

  it('walking up into the longhouse\'s door goes into your house, and out of the house onto your holme', () => {
    const { farm, a } = town();
    stand(a, 32, mapH(farm) - 2);
    settle(farm);
    stand(a, HOLME_DOOR.x0, HOLME_DOOR.y);
    a.facing = 'up';
    a.moving = true;
    tick(farm, 50, ctx());
    expect(a.area).toBe(homeKey(a.id));
    expect(leaveHouse(farm, a.id).length).toBeGreaterThan(0);
    expect(a.area).toBe(holmeKey(a.id));
    expect(Math.floor(a.y / TILE)).toBe(HOLME_DOOR.y + 1);
  });

  it('every house has Sagaboken, fixed by the back wall; using it opens the saga', () => {
    const { farm, a } = town();
    const house = getArea(farm, homeKey(a.id))!;
    const book = Object.values(house.objects).filter((o) => o.kind === 'saga_lectern');
    expect(book).toHaveLength(1);
    a.area = homeKey(a.id);
    house.players[a.id] = a;
    stand(a, book[0]!.x, book[0]!.y + 1);
    expect(performAction(house, a.id, book[0]!.x, book[0]!.y, ctx())).toContainEqual({ t: 'open', to: a.id, ui: 'journal' });
    // a house saved before the book existed gets it when it loads
    for (const o of book) delete house.objects[o.id];
    getArea(farm, homeKey(a.id));
    expect(Object.values(house.objects).filter((o) => o.kind === 'saga_lectern')).toHaveLength(1);
  });

  it('starts with the longhouse, Klädkistan and Hundkojan, no sample loot and no färdport', () => {
    const { farm, a } = town();
    const kinds = Object.values(getArea(farm, holmeKey(a.id))!.objects).map((o) => o.kind);
    for (const k of ['longhouse', 'sea_chest', 'hound_hut', 'yard_gate']) expect(kinds).toContain(k);
    for (const k of ['fardport', 'gear_stand', 'trophy_draugkung', 'solruna']) expect(kinds).not.toContain(k);
  });

  it('Klädkistan opens the looks; Hundkojan gives the first pet, free and once, then opens the pets\' gear', () => {
    const { farm, a } = town();
    stand(a, 32, mapH(farm) - 2);
    settle(farm);
    const holme = getArea(farm, holmeKey(a.id))!;
    const chest = Object.values(holme.objects).find((o) => o.kind === 'sea_chest')!;
    const hut = Object.values(holme.objects).find((o) => o.kind === 'hound_hut')!;
    stand(a, chest.x, chest.y + 1);
    expect(performAction(holme, a.id, chest.x, chest.y, ctx())).toContainEqual({ t: 'open', to: a.id, ui: 'clothes' });
    stand(a, hut.x, hut.y + 1);
    expect(performAction(holme, a.id, hut.x, hut.y, ctx())).toContainEqual({ t: 'open', to: a.id, ui: 'kennel', id: hut.id });
    expect(adoptPet(farm, a.id, 'cow', ctx())).toEqual([]);
    const got = adoptPet(farm, a.id, 'cat', ctx());
    const named = got.find((c) => c.t === 'open' && c.ui === 'nameAnimal') as { id: number } | undefined;
    const pet = Object.values(holme.animals).find((x) => x.owner === a.id)!;
    expect([pet.species, pet.id]).toEqual(['cat', named?.id]);
    expect(nameAnimal(farm, a.id, pet.id, 'Misse')).toContainEqual({ t: 'animal', id: pet.id, animal: pet, area: holmeKey(a.id) });
    expect(adoptPet(farm, a.id, 'dog', ctx()).some((c) => c.t === 'toast' && c.text === T.kennelOnce)).toBe(true);
    expect(performAction(holme, a.id, hut.x, hut.y, ctx())).toContainEqual({ t: 'open', to: a.id, ui: 'petGear' });
    // it comes along to town
    stand(a, 32, 1);
    settle(farm);
    expect(a.area).toBe('farm');
    expect(Object.values(farm.animals).filter((x) => x.owner === a.id)).toHaveLength(1);
  });
});
