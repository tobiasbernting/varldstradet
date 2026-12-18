// A hero's own holme (DESIGN.md 7.5, phase 3): walked to over Bifrost from the town, made once, with Klädkistan and Hundkojan.
import { describe, expect, it } from 'vitest';
import {
  HOLME_DOOR,
  TILE,
  createPlayer,
  generateTown,
  adoptPet,
  awardTrophy,
  SAGASTIGEN,
  syncMemorials,
  syncSagastigen,
  pickUpFurniture,
  yardFits,
  enterHolme,
  enterHouseFromHolme,
  inviteHome,
  mayVisit,
  toggleGate,
  nameAnimal,
  T,
  getArea,
  holmeKey,
  homeKey,
  leaveHouse,
  HOLME_BIFROST_TOP,
  TOWN_BIFROST_END,
  NPCS,
  HEIMDALL_ID,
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
    stand(a, 32, TOWN_BIFROST_END);
    const out = settle(farm);
    expect(a.area).toBe(holmeKey(a.id));
    expect(out.some((c) => c.t === 'areaData' && c.to === a.id)).toBe(true);
    // the same holme every time: it is made once
    const holme = getArea(farm, holmeKey(a.id))!;
    expect(getArea(farm, holmeKey(a.id))).toBe(holme);
    // you come in from the top, facing down, and keep walking the way you came
    expect(a.facing).toBe('down');
    expect(Math.floor(a.y / TILE)).toBeLessThan(HOLME_BIFROST_TOP + 6);
    // and up off its Bifrost, back to the town
    stand(a, 32, HOLME_BIFROST_TOP);
    settle(farm);
    expect(a.area).toBe('farm');
  });

  it('walking up into the longhouse\'s door goes into your house, and out of the house onto your holme', () => {
    const { farm, a } = town();
    stand(a, 32, TOWN_BIFROST_END);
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
    stand(a, 32, TOWN_BIFROST_END);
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
    stand(a, 32, HOLME_BIFROST_TOP);
    settle(farm);
    expect(a.area).toBe('farm');
    expect(Object.values(farm.animals).filter((x) => x.owner === a.id)).toHaveLength(1);
  });
});

describe('visiting', () => {
  function two(): { farm: WorldState; a: PlayerState; b: PlayerState } {
    const { farm, a } = town();
    const b = createPlayer(farm, 'Bo', look);
    setOnline(farm, b.id, true);
    return { farm, a, b };
  }
  const opened = (out: Change[], to: string, ui: string) => out.some((c) => c.t === 'open' && c.to === to && c.ui === ui);

  it('the end of Bifrost always takes you home; Heimdall at its head sends you to an open holme', () => {
    const { farm, a, b } = two();
    stand(a, 32, TOWN_BIFROST_END);
    settle(farm);
    expect(a.area).toBe(holmeKey(a.id));
    // Heimdall opens the picker
    stand(b, NPCS[HEIMDALL_ID]!.x, NPCS[HEIMDALL_ID]!.y + 1);
    b.facing = 'up';
    expect(performAction(farm, b.id, NPCS[HEIMDALL_ID]!.x, NPCS[HEIMDALL_ID]!.y, ctx())).toContainEqual({ t: 'open', to: b.id, ui: 'holmar' });
    enterHolme(farm, b.id, a.id);
    expect(b.area).toBe(holmeKey(a.id));
  });

  it('visits an open holme, also while its owner is away; the owner hears of it; the chest is theirs, the house may be looked at', () => {
    const { farm, a, b } = two();
    setOnline(farm, a.id, false);
    const out = enterHolme(farm, b.id, a.id);
    expect(b.area).toBe(holmeKey(a.id));
    expect(out.some((c) => c.t === 'toast' && c.to === b.id && c.text.includes('Astrids holme'))).toBe(true);
    const holme = getArea(farm, holmeKey(a.id))!;
    const chest = Object.values(holme.objects).find((o) => o.kind === 'sea_chest')!;
    stand(b, chest.x, chest.y + 1);
    const tried = performAction(holme, b.id, chest.x, chest.y, ctx());
    expect(tried.some((c) => c.t === 'open')).toBe(false);
    expect(tried.some((c) => c.t === 'toast' && c.text.includes('Astrids holme'))).toBe(true);
    // in through the longhouse to Astrid's house, and out onto her holme again
    stand(b, HOLME_DOOR.x0, HOLME_DOOR.y);
    expect(enterHouseFromHolme(farm, b.id).length).toBeGreaterThan(0);
    expect(b.area).toBe(homeKey(a.id));
    leaveHouse(farm, b.id);
    expect(b.area).toBe(holmeKey(a.id));
    // the owner online hears of a guest
    setOnline(farm, a.id, true);
    stand(b, 32, HOLME_BIFROST_TOP);
    settle(farm);
    expect(b.area).toBe('farm');
    expect(enterHolme(farm, b.id, a.id).some((c) => c.t === 'toast' && c.to === a.id)).toBe(true);
  });

  it('Grinden shuts the holme to all but the invited; the owner turns it at the gate', () => {
    const { farm, a, b } = two();
    enterHolme(farm, a.id);
    const holme = getArea(farm, holmeKey(a.id))!;
    const gate = Object.values(holme.objects).find((o) => o.kind === 'yard_gate')!;
    stand(a, gate.x, gate.y + 1);
    performAction(holme, a.id, gate.x, gate.y, ctx());
    expect(a.holmeGate).toBe('invite');
    expect(mayVisit(farm, b.id, a.id)).toBe(false);
    expect(enterHolme(farm, b.id, a.id).some((c) => c.t === 'toast' && c.to === b.id)).toBe(true);
    expect(b.area).toBe('farm');
    const invite = inviteHome(farm, a.id, b.id);
    expect(invite).toContainEqual({ t: 'open', to: b.id, ui: 'holmeInvite', from: a.id });
    enterHolme(farm, b.id, a.id);
    expect(b.area).toBe(holmeKey(a.id));
    // a visitor cannot turn someone else's gate
    stand(b, gate.x, gate.y + 1);
    performAction(holme, b.id, gate.x, gate.y, ctx());
    expect(a.holmeGate).toBe('invite');
    stand(a, gate.x, gate.y + 1);
    performAction(holme, a.id, gate.x, gate.y, ctx());
    expect(a.holmeGate).toBeUndefined();
  });
});

describe('the saga on show', () => {
  it('Sagastigen: a won chapter\'s keepsake stands on its plinth when the hero comes home; the rest are dark plates', () => {
    const { farm, a } = town();
    enterHolme(farm, a.id);
    const holme = getArea(farm, holmeKey(a.id))!;
    const kindAt = (x: number, y: number) => Object.values(holme.objects).find((o) => o.x === x && o.y === y)?.kind;
    for (const s of SAGASTIGEN) expect(kindAt(s.x, s.y)).toBe('saga_plate');
    // Völvan has handed in the chapters up to and including Solrunan's
    a.saga = { ...(a.saga ?? { chapter: 0, heard: false, cleared: [], titles: [], quests: {}, done: [], found: [] }), chapter: 2 };
    stand(a, 32, HOLME_BIFROST_TOP);
    settle(farm);
    const out = enterHolme(farm, a.id);
    expect(kindAt(SAGASTIGEN[0]!.x, SAGASTIGEN[0]!.y)).toBe('solruna');
    for (const s of SAGASTIGEN.slice(1)) expect(kindAt(s.x, s.y)).toBe('saga_plate');
    expect(out.some((c) => c.t === 'object' && c.obj?.kind === 'solruna')).toBe(true);
    // the same again changes nothing
    expect(syncSagastigen(holme, a)).toEqual([]);
  });

  it('Minnesstenarna: a stone (or its trophy) tells who beat its boss; Sagahallen opens the best times', () => {
    const { farm, a } = town();
    const stone = Object.values(farm.objects).find((o) => o.kind === 'rune_stone')!;
    const trophy = Object.values(farm.objects).find((o) => o.x === stone.x + 1 && o.y === stone.y)!;
    const boss = trophy.kind.slice('trophy_'.length);
    stand(a, stone.x, stone.y + 1);
    expect(performAction(farm, a.id, stone.x, stone.y, ctx())).toContainEqual({ t: 'open', to: a.id, ui: 'memorial', from: boss });
    stand(a, trophy.x, trophy.y + 1);
    expect(performAction(farm, a.id, trophy.x, trophy.y, ctx())).toContainEqual({ t: 'open', to: a.id, ui: 'memorial', from: boss });
    const hall = Object.values(farm.objects).find((o) => o.kind === 'saga_hall')!;
    stand(a, hall.x + 3, hall.y + 2);
    expect(performAction(farm, a.id, hall.x + 3, hall.y + 1, ctx())).toContainEqual({ t: 'open', to: a.id, ui: 'sagaHall' });
  });

  it('the trophies on Minnesstenarna shine at the best level anyone has won', () => {
    const { farm, a } = town();
    const trophy = Object.values(farm.objects).find((o) => o.kind === 'trophy_draugkung')!;
    expect(trophy.variant ?? 0).toBe(0);
    const out: Change[] = [];
    awardTrophy(farm, a, 'draugkung', 3, out);
    expect(trophy.variant).toBe(3);
    expect(out.some((c) => c.t === 'object' && c.id === trophy.id)).toBe(true);
    expect(syncMemorials(farm)).toEqual([]);
  });
});

describe('loot in the yard', () => {
  it('the owner puts a trophy down on the holme\'s ground and picks it up again; not in the void, not by a guest', () => {
    const { farm, a } = town();
    const b = createPlayer(farm, 'Bo', look);
    setOnline(farm, b.id, true);
    enterHolme(farm, a.id);
    const holme = getArea(farm, holmeKey(a.id))!;
    settle(farm);
    const trophy = { item: 'trophy_draugkung', count: 1, data: '2' };
    a.inventory[0] = { ...trophy };
    a.selected = 0;
    // a free spot on the yard's grass, next to where Astrid stands
    stand(a, 30, 31);
    expect(yardFits(holme, 31, 31)).toBe(true);
    const out = performAction(holme, a.id, 31, 31, ctx());
    const placed = Object.values(holme.objects).find((o) => o.kind === 'trophy_draugkung')!;
    expect(placed).toMatchObject({ x: 31, y: 31, by: a.id, variant: 2 });
    expect(out.some((c) => c.t === 'object' && c.obj?.kind === 'trophy_draugkung')).toBe(true);
    expect(a.inventory[0]).toBeNull();
    // the void takes nothing
    expect(yardFits(holme, 0, 0)).toBe(false);
    // the fixed things of the holme stay put; the trophy comes back into the bag, still at its level
    const chest = Object.values(holme.objects).find((o) => o.kind === 'sea_chest')!;
    stand(a, chest.x, chest.y + 1);
    expect(pickUpFurniture(holme, a.id, chest.x, chest.y)).toEqual([]);
    stand(a, 30, 31);
    pickUpFurniture(holme, a.id, 31, 31);
    expect(holme.objects[placed.id]).toBeUndefined();
    expect(a.inventory.find((s) => s?.item === 'trophy_draugkung')).toMatchObject({ data: '2' });
    // a guest holding a trophy places nothing on someone else's holme
    enterHolme(farm, b.id, a.id);
    settle(farm);
    b.inventory[0] = { ...trophy };
    b.selected = 0;
    stand(b, 30, 31);
    performAction(holme, b.id, 31, 31, ctx());
    expect(Object.values(holme.objects).some((o) => o.kind === 'trophy_draugkung')).toBe(false);
  });
});
