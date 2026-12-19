// v2's open world (zones.ts): the zones are big, joined up, and you can fly and walk between them.
import { describe, expect, it } from 'vitest';
import {
  NPCS,
  SAGA_QUESTS,
  npcState,
  questState,
  sagaQuest,
  sagaQuestAct,
  CAMP_BACK_MS,
  castSpell,
  leaveSaga,
  devZone,
  tick,
  DRAUGKRYPTAN_DOOR,
  MIDGARD_ARRIVAL,
  YLVA_NET,
  MIDGARD_VILLAGE,
  TILE,
  TOWN_ROOST,
  ZONES,
  ZONE_IDS,
  createPlayer,
  generateWorld,
  generateZone,
  getArea,
  isSolidForPlayer,
  mapH,
  mapW,
  mulberry32,
  objectDef,
  passTarget,
  performAction,
  setOnline,
  tileIndex,
  zoneKey,
  mobXp,
  mobSight,
  zoneCamps,
  ensureGear,
  XP_LEVELS,
  type SimCtx,
  type WorldState,
} from './index.ts';

const ctx = (): SimCtx => ({ season: 'none', rnd: mulberry32(7), now: 1_000_000 });
const look = { skin: '#f0c0a0', hair: '#553322', hairStyle: 'short' as const };

/** Tiles reachable on foot from (x,y). */
function reach(w: WorldState, x: number, y: number): Set<number> {
  const seen = new Set<number>([tileIndex(w, x, y)]);
  const q: [number, number][] = [[x, y]];
  while (q.length) {
    const [cx, cy] = q.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= mapW(w) || ny >= mapH(w)) continue;
      const i = tileIndex(w, nx, ny);
      if (seen.has(i) || isSolidForPlayer(w, nx, ny)) continue;
      seen.add(i);
      q.push([nx, ny]);
    }
  }
  return seen;
}
const passOf = (w: WorldState, kind: string) => Object.values(w.objects).find((o) => o.kind === kind)!;
/** Can a hero stand next to the object (so they can tap it)? */
const besideReachable = (w: WorldState, seen: Set<number>, ox: number, oy: number) =>
  [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen.has(tileIndex(w, ox + dx!, oy + dy!)));

describe('the zones', () => {
  it('are big maps, built the same way every time', () => {
    for (const id of ZONE_IDS) {
      const a = generateZone(id);
      expect(mapW(a)).toBe(ZONES[id].w);
      expect(mapH(a)).toBeGreaterThanOrEqual(128);
      expect(JSON.stringify(generateZone(id).terrain)).toBe(JSON.stringify(a.terrain));
      for (const o of Object.values(a.objects)) expect(() => objectDef(o.kind)).not.toThrow();
    }
  });

  it("Midgård: from the raven's landing you can walk to the village, the crypt, the roost and the pass", () => {
    const m = generateZone('midgard');
    const seen = reach(m, MIDGARD_ARRIVAL.x, MIDGARD_ARRIVAL.y);
    expect(seen.has(tileIndex(m, MIDGARD_VILLAGE.x, MIDGARD_VILLAGE.y))).toBe(true);
    expect(besideReachable(m, seen, DRAUGKRYPTAN_DOOR.x, DRAUGKRYPTAN_DOOR.y)).toBe(true);
    for (const k of ['zone_roost', 'zone_pass']) {
      const o = passOf(m, k);
      expect(besideReachable(m, seen, o.x, o.y), k).toBe(true);
    }
    // it is a world, not a room: most of the map is walkable ground
    expect(seen.size).toBeGreaterThan(mapW(m) * mapH(m) * 0.4);
  });

  it("Jotunheim: the pass gate and the giants' camp are joined by the road", () => {
    const j = generateZone('jotunheim');
    const gate = passOf(j, 'zone_pass');
    const seen = reach(j, gate.x + 2, gate.y);
    expect(seen.has(tileIndex(j, 110, 82))).toBe(true);
  });

  it('every pass lands you on walkable ground, and the way back returns you to the same side', () => {
    const farm = generateWorld();
    expect(passOf(farm, 'zone_roost')).toMatchObject(TOWN_ROOST);
    const maps: Record<string, WorldState> = { farm, [zoneKey('midgard')]: generateZone('midgard'), [zoneKey('jotunheim')]: generateZone('jotunheim') };
    for (const [key, w] of Object.entries(maps))
      for (const o of Object.values(w.objects)) {
        if (objectDef(o.kind).interact !== 'pass') continue;
        const t = passTarget(key, o.kind)!;
        expect(t, `${key} ${o.kind}`).toBeDefined();
        expect(isSolidForPlayer(maps[t.key]!, t.spot.x, t.spot.y), `${key} -> ${t.key}`).toBe(false);
      }
  });

  it('tapping the roost in the town flies you to Midgård, and the gate there takes you on to Jotunheim', () => {
    const farm = generateWorld();
    const p = createPlayer(farm, 'Saga', look);
    setOnline(farm, p.id, true);
    p.x = TOWN_ROOST.x * TILE + TILE / 2;
    p.y = (TOWN_ROOST.y + 1) * TILE + TILE / 2;
    let out = performAction(farm, p.id, TOWN_ROOST.x, TOWN_ROOST.y, ctx());
    expect(p.area).toBe(zoneKey('midgard'));
    expect(out.some((c) => c.t === 'areaData' && c.key === zoneKey('midgard'))).toBe(true);
    const mid = getArea(farm, zoneKey('midgard'))!;
    const gate = passOf(mid, 'zone_pass');
    p.x = (gate.x - 1) * TILE + TILE / 2;
    p.y = gate.y * TILE + TILE / 2;
    delete p.moveLock;
    // a level 1 hero is stopped at the pass: Jotunheim is for level 5 and up
    out = performAction(mid, p.id, gate.x, gate.y, ctx());
    expect(p.area).toBe(zoneKey('midgard'));
    expect(out.some((c) => c.t === 'toast')).toBe(true);
    p.saga = { chapter: 0, heard: true, cleared: [], titles: [], quests: {}, done: [], found: [], xp: 1000 } as unknown as typeof p.saga;
    delete p.moveLock;
    out = performAction(mid, p.id, gate.x, gate.y, ctx());
    expect(p.area).toBe(zoneKey('jotunheim'));
    expect(mid.players[p.id]).toBeUndefined();
    expect(getArea(farm, zoneKey('jotunheim'))!.players[p.id]).toBe(p);
  });
});

describe('fighting in the open world', () => {
  it('monster camps stand in the zone, a hero beats one with class spells and gets XP, and the camp comes back later', () => {
    const farm = generateWorld();
    const p = createPlayer(farm, 'Saga', look);
    setOnline(farm, p.id, true);
    p.saga = { chapter: 0, heard: true, cleared: [], titles: [], quests: {}, done: [], found: [], cls: 'krigare' } as unknown as typeof p.saga;
    const out = devZone(farm, p.id, 'midgard');
    expect(out.length).toBeGreaterThan(0);
    const mid = getArea(farm, zoneKey('midgard'))!;
    const inst = mid.saga!;
    expect(inst.packs.length).toBeGreaterThanOrEqual(8);
    // stand by the first wolf camp
    const camp = inst.packs.findIndex((pk) => pk.members.every((id) => mid.animals[id]?.species === 'ulv'));
    const wolf = mid.animals[inst.packs[camp]!.members[0]!]!;
    p.x = wolf.x + TILE;
    p.y = wolf.y;
    delete p.moveLock;
    const xp0 = p.saga!.xp ?? 0;
    let now = 2_000_000;
    const c = (): SimCtx => ({ season: 'none', rnd: mulberry32(now), now });
    for (let i = 0; i < 2400 && !inst.packs[camp]!.dead; i++) {
      now += 50;
      tick(farm, 50, c());
      const target = inst.packs[camp]!.members.find((id) => inst.mobs[id]);
      if (target !== undefined) {
        const m = mid.animals[target]!;
        p.x = m.x + TILE;
        p.y = m.y;
        castSpell(mid, p.id, 'yxhugg', target, c());
        castSpell(mid, p.id, 'jattehugg', target, c());
      }
      const f = inst.fighters[p.id];
      if (f) f.hp = f.max; // (this test is about the camp, not about surviving it)
    }
    expect(inst.packs[camp]!.dead).toBe(true);
    expect(p.saga!.xp ?? 0).toBeGreaterThan(xp0);
    // nobody near: it comes back after CAMP_BACK_MS
    p.x = MIDGARD_ARRIVAL.x * TILE;
    p.y = MIDGARD_ARRIVAL.y * TILE;
    now += 1000;
    tick(farm, 50, c());
    now += CAMP_BACK_MS + 1000;
    const back = tick(farm, 50, c());
    expect(inst.packs[camp]!.dead).toBe(false);
    expect(back.some((ch) => ch.t === 'animal' && ch.animal?.species === 'ulv')).toBe(true);
  });
});

describe('credit in the open world', () => {
  it("only the crab in Ylva's net counts for her rescue, only those near or fighting share a kill, and the net's crab is back soon", () => {
    const farm = generateWorld();
    const mk = (name: string) => {
      const p = createPlayer(farm, name, look);
      setOnline(farm, p.id, true);
      p.saga = { chapter: 0, heard: true, cleared: [], titles: [], quests: { mg_natet: 0 }, done: [], found: [], cls: 'krigare' } as unknown as typeof p.saga;
      devZone(farm, p.id, 'midgard');
      return p;
    };
    const p = mk('Krigo');
    const far = mk('Långt');
    const mid = getArea(farm, zoneKey('midgard'))!;
    const inst = mid.saga!;
    far.x = MIDGARD_ARRIVAL.x * TILE;
    far.y = MIDGARD_ARRIVAL.y * TILE;
    let now = 3_000_000;
    const c = (): SimCtx => ({ season: 'none', rnd: mulberry32(now), now });
    const beat = (camp: number) => {
      for (let i = 0; i < 2400 && !inst.packs[camp]!.dead; i++) {
        now += 50;
        tick(farm, 50, c());
        const target = inst.packs[camp]!.members.find((id) => inst.mobs[id]);
        if (target !== undefined) {
          const m = mid.animals[target]!;
          p.x = m.x + TILE;
          p.y = m.y;
          castSpell(mid, p.id, 'yxhugg', target, c());
          castSpell(mid, p.id, 'jattehugg', target, c());
        }
        for (const id of [p.id, far.id]) {
          const f = inst.fighters[id];
          if (f) f.hp = f.max;
        }
        far.x = MIDGARD_ARRIVAL.x * TILE;
        far.y = MIDGARD_ARRIVAL.y * TILE;
      }
      expect(inst.packs[camp]!.dead).toBe(true);
    };
    const crabCamp = (near: boolean) =>
      inst.packs.findIndex((pk) => {
        const a = mid.animals[pk.members[0]!];
        return a?.species === 'jattekrabba' && (Math.hypot(a.x / TILE - YLVA_NET.x, a.y / TILE - YLVA_NET.y) < 7) === near;
      });
    // a crab on the beach: no credit for the rescue
    beat(crabCamp(false));
    expect(p.saga!.quests.mg_natet).toBe(0);
    // the crab in the net: credit for Krigo, none for the hero by the raven's landing
    const net = crabCamp(true);
    const farXp = far.saga!.xp ?? 0;
    beat(net);
    expect(p.saga!.quests.mg_natet).toBe(1);
    expect(far.saga!.quests.mg_natet).toBe(0);
    expect(far.saga!.xp ?? 0).toBe(farXp);
    // the net's crab comes back in seconds, not minutes (once nobody stands on its spot)
    p.x = MIDGARD_ARRIVAL.x * TILE;
    p.y = MIDGARD_ARRIVAL.y * TILE;
    now += 1000;
    tick(farm, 50, c());
    now += 21_000;
    tick(farm, 50, c());
    expect(inst.packs[net]!.dead).toBe(false);
  });

  it("the crab tangled in Ylva's net never comes for a hero idling beside it (no XP without a blow)", () => {
    const farm = generateWorld();
    const p = createPlayer(farm, 'Runa', look);
    setOnline(farm, p.id, true);
    p.saga = { chapter: 0, heard: true, cleared: [], titles: [], quests: {}, done: [], found: [], cls: 'krigare' } as unknown as typeof p.saga;
    devZone(farm, p.id, 'midgard');
    const mid = getArea(farm, zoneKey('midgard'))!;
    const inst = mid.saga!;
    const net = inst.packs.findIndex((pk) => {
      const a = mid.animals[pk.members[0]!];
      return a?.species === 'jattekrabba' && Math.hypot(a.x / TILE - YLVA_NET.x, a.y / TILE - YLVA_NET.y) < 7;
    });
    const crab = mid.animals[inst.packs[net]!.members[0]!]!;
    // right beside it, in plain sight, for a minute
    p.x = crab.x + TILE * 1.5;
    p.y = crab.y;
    let now = 5_000_000;
    for (let i = 0; i < 1200; i++) {
      now += 50;
      tick(farm, 50, { season: 'none', rnd: mulberry32(now), now });
    }
    expect(inst.mobs[crab.id]!.state).toBe('idle');
    expect(p.saga!.xp ?? 0).toBe(0);
    // a blow wakes it
    castSpell(mid, p.id, 'yxhugg', crab.id, { season: 'none', rnd: mulberry32(now), now });
    now += 50;
    tick(farm, 50, { season: 'none', rnd: mulberry32(now), now });
    expect(inst.mobs[crab.id]!.state).toBe('fight');
  });
});

describe('quests in Midgård', () => {
  it("the village's people stand in Midgård, offer their quests from the start, and pay XP when one is handed in", () => {
    const farm = generateWorld();
    const p = createPlayer(farm, 'Saga', look);
    setOnline(farm, p.id, true);
    p.saga = { chapter: 0, heard: false, cleared: [], titles: [], quests: {}, done: [], found: [], cls: 'krigare' } as unknown as typeof p.saga;
    devZone(farm, p.id, 'midgard');
    const mid = getArea(farm, zoneKey('midgard'))!;
    const here = SAGA_QUESTS.filter((q) => q.zone === 'midgard');
    expect(here.length).toBeGreaterThanOrEqual(6);
    for (const q of here) {
      expect(NPCS[q.npc]?.area).toBe(zoneKey('midgard'));
      // a chained quest waits for the one before it (Ylva's hunt after the first crab in her net)
      expect(questState(p, q)).toBe(q.after ? 'locked' : 'offer');
    }
    // tap Ylva: her window opens
    const st = npcState(mid, 'ylva');
    p.x = st.x + TILE;
    p.y = st.y;
    delete p.moveLock;
    const opened = performAction(mid, p.id, Math.floor(st.x / TILE), Math.floor(st.y / TILE), ctx());
    expect(opened.some((c) => c.t === 'open' && c.ui === 'npc' && c.npc === 'ylva')).toBe(true);
    // the first win: the crab in her net, once; the reward (the root splinter) is paid once, and opens the hunt
    sagaQuestAct(mid, p.id, 'mg_natet');
    p.saga!.quests.mg_natet = 1;
    sagaQuestAct(mid, p.id, 'mg_natet');
    expect(questState(p, sagaQuest('mg_natet')!)).toBe('done');
    sagaQuestAct(mid, p.id, 'mg_natet');
    expect(p.inventory.filter((s) => s?.item === 'svart_rotflisa').reduce((n, s) => n + (s?.count ?? 0), 0)).toBe(1);
    expect(questState(p, sagaQuest('mg_krabbor')!)).toBe('offer');
    // take the crab hunt, "beat" four crabs, hand it in
    sagaQuestAct(mid, p.id, 'mg_krabbor');
    expect(questState(p, sagaQuest('mg_krabbor')!)).toBe('active');
    p.saga!.quests.mg_krabbor = 4;
    const xp = p.saga!.xp ?? 0;
    sagaQuestAct(mid, p.id, 'mg_krabbor');
    expect(questState(p, sagaQuest('mg_krabbor')!)).toBe('done');
    expect((p.saga!.xp ?? 0) - xp).toBe(40);
  });
});

describe("Draugkryptan's door in Midgård", () => {
  it('leads into the dungeon, and its way out leads back to the door', () => {
    const farm = generateWorld();
    const p = createPlayer(farm, 'Saga', look);
    setOnline(farm, p.id, true);
    p.saga = { chapter: 0, heard: true, cleared: [], titles: [], quests: {}, done: [], found: [], cls: 'vaktare' } as unknown as typeof p.saga;
    devZone(farm, p.id, 'midgard', DRAUGKRYPTAN_DOOR.x, DRAUGKRYPTAN_DOOR.y + 1);
    const mid = getArea(farm, zoneKey('midgard'))!;
    delete p.moveLock;
    performAction(mid, p.id, DRAUGKRYPTAN_DOOR.x, DRAUGKRYPTAN_DOOR.y, ctx());
    expect(p.area).toBe('saga:draug');
    leaveSaga(farm, p);
    expect(p.area).toBe(zoneKey('midgard'));
    expect(Math.floor(p.y / TILE)).toBe(DRAUGKRYPTAN_DOOR.y + 2);
  });
});

describe('monster levels in the open world', () => {
  it('XP and sight follow the level difference; a grey monster gives nothing and leaves the hero alone', () => {
    expect(mobXp(5, undefined, 9)).toBe(5);
    expect(mobXp(5, 3, 3)).toBe(5);
    expect(mobXp(5, 5, 3)).toBe(6);
    expect(mobXp(5, 9, 1)).toBe(8);
    expect(mobXp(5, 1, 4)).toBe(4);
    expect(mobXp(5, 1, 6)).toBe(0);
    expect(mobSight(4, 3, 3)).toBe(4);
    expect(mobSight(4, 7, 3)).toBe(6);
    expect(mobSight(4, 1, 5)).toBe(2);
    expect(mobSight(4, 1, 6)).toBe(0);
    // the boundary at Midgård's level-2 beach camp (Astra's 79aa7f6 playtest): level 6 is still noticed (-4), at a
    // short range and for reduced XP; level 7 is grey (-5)
    expect(mobXp(5, 2, 6)).toBe(3);
    expect(mobSight(4, 2, 6)).toBe(2);
    expect(mobXp(5, 2, 7)).toBe(0);
    expect(mobSight(4, 2, 7)).toBe(0);
  });

  it.each([
    { hero: 6, level: 1, xp: 0 },
    { hero: 6, level: 2, xp: 3 },
    { hero: 7, level: 2, xp: 0 },
  ])('level $hero vs beach crab $level grants $xp XP and one hunt credit', ({ hero, level, xp }) => {
    const farm = generateWorld();
    const p = createPlayer(farm, 'Tor', look);
    setOnline(farm, p.id, true);
    p.saga = { chapter: 0, heard: true, cleared: [], titles: [], quests: { mg_krabbor: 0 }, done: ['mg_natet'], found: [], cls: 'krigare', xp: XP_LEVELS[hero - 1] } as unknown as typeof p.saga;
    devZone(farm, p.id, 'midgard');
    const mid = getArea(farm, zoneKey('midgard'))!;
    const inst = mid.saga!;
    for (const m of Object.values(inst.mobs)) {
      expect(m.level).toBeGreaterThanOrEqual(1);
      expect(mid.animals[m.id]!.level).toBe(m.level);
    }
    const crab = Object.values(inst.mobs).find((m) => m.species === 'jattekrabba' && !m.passive && m.level === level)!;
    const a = mid.animals[crab.id]!;
    p.x = a.x + TILE * 2;
    p.y = a.y;
    let now = 7_000_000;
    const step = () => {
      now += 50;
      const ctx: SimCtx = { season: 'none', rnd: mulberry32(now), now };
      tick(farm, 50, ctx);
      return ctx;
    };
    for (let i = 0; i < 100; i++) step();
    expect(crab.state === 'idle').toBe(xp === 0);
    for (let i = 0; i < 600 && inst.mobs[crab.id]; i++) {
      p.x = a.x + TILE;
      p.y = a.y;
      const ctx = step();
      castSpell(mid, p.id, 'yxhugg', crab.id, ctx);
      castSpell(mid, p.id, 'jattehugg', crab.id, ctx);
    }
    expect(p.saga!.quests.mg_krabbor).toBe(1);
    expect(p.saga!.xp).toBe(XP_LEVELS[hero - 1]! + xp);
  });
});

describe('camps in the open', () => {
  it('no tree stands on or just south of a monster camp, so its crown never hides the monsters (#171)', () => {
    for (const id of ['midgard', 'jotunheim'] as const) {
      const z = generateZone(id);
      for (const c of zoneCamps(id)) {
        const hidden = Object.values(z.objects).filter(
          (o) => (o.kind === 'tree' || o.kind === 'tree_pine') && Math.abs(o.x - c.x) <= 2 && o.y - c.y >= -2 && o.y - c.y <= 5,
        );
        expect(hidden.map((o) => `${id} ${o.kind} ${o.x},${o.y}`)).toEqual([]);
      }
    }
  });
});

describe("Ylva's pendant (#158)", () => {
  it('comes once per hero with the rescue, into the bag and not put on; an old save that already helped her gets it on load', () => {
    const farm = generateWorld();
    const p = createPlayer(farm, 'Saga', look);
    setOnline(farm, p.id, true);
    p.saga = { chapter: 0, heard: true, cleared: [], titles: [], quests: { mg_natet: 1 }, done: [], found: [], cls: 'magiker', gear: { weapon: 'ekstav' } } as unknown as typeof p.saga;
    devZone(farm, p.id, 'midgard');
    const ylva = NPCS.ylva!;
    p.x = ylva.x * TILE + TILE / 2;
    p.y = (ylva.y + 1) * TILE + TILE / 2;
    const count = () => p.inventory.reduce((n, s) => n + (s?.item === 'amulet_ylva' ? s.count : 0), 0);
    sagaQuestAct(farm, p.id, 'mg_natet');
    expect(p.saga!.done).toContain('mg_natet');
    expect(count()).toBe(1);
    expect(p.saga!.gear?.amulet).toBeUndefined();
    expect(p.saga!.gear?.weapon).toBe('ekstav');
    // never twice: not on load, not if the bag loses it
    expect(ensureGear(p)).toBe(false);
    expect(count()).toBe(1);
    const slot = p.inventory.findIndex((s) => s?.item === 'amulet_ylva');
    p.inventory[slot] = null;
    ensureGear(p);
    expect(count()).toBe(0);
    // an old save (handed in before the pendant existed) gets it once, on load
    const old = createPlayer(farm, 'Gammal', look);
    old.saga = { chapter: 0, heard: true, cleared: [], titles: [], quests: {}, done: ['mg_natet'], found: [], cls: 'krigare', gear: { weapon: 'jarnyxa' } } as unknown as typeof old.saga;
    expect(ensureGear(old)).toBe(true);
    expect(old.inventory.filter((s) => s?.item === 'amulet_ylva').length).toBe(1);
    expect(ensureGear(old)).toBe(false);
    expect(old.saga!.gear?.amulet).toBeUndefined();
  });
});
