// The party rules of the fight: Märke (the skull), Samslag, Kraftklot, Guldringen and the Runmärken (DESIGN.md 5.8).
import { describe, expect, it, vi } from 'vitest';
import {
  CLASSES,
  COMBO_CAP,
  DUNGEONS,
  MARK_LOCK_MS,
  DUNK,
  ADULT,
  FAR,
  farName,
  MOB_ARCHETYPE,
  SAGA_QUESTS,
  generateRun,
  mobBase,
  MEDAL_SILVER,
  ORB,
  RING,
  RUN_LEVELS,
  RUN_T,
  SAGA_BOSSES,
  SAMSLAG,
  T,
  TILE,
  botStep,
  buffsOf,
  castSpell,
  markMob,
  medalFor,
  newMind,
  runOf,
  sagaSnapshot,
  setTarget,
  spawnSagaMob,
  startRun,
  stopPar,
  stun,
  tick,
  type Change,
  type ClassId,
  type MobRole,
  type RunLevel,
  type SagaMob,
} from './index.ts';
import { makeParty } from './runplay.ts';
import { GILLET } from './run.ts';

// not a generator test: share one run plan per seed and options (test-runcache.ts)
vi.mock('./runmap.ts', async (orig) => (await import('./test-runcache.ts')).withRunCache(await orig()));

// (these tests pin a hero's exact numbers: nobody eats a dish here; fight3.test.ts has the dishes)
GILLET.on = false;

const NEVER = Number.MAX_SAFE_INTEGER;

function lab(classes: ClassId[], opts: { level?: RunLevel; companion?: boolean } = {}) {
  const party = makeParty(classes, { seed: 3 });
  startRun(party.world, party.players[0]!.id, { seed: 3, companion: opts.companion ?? false, ...(opts.level === undefined ? {} : { level: opts.level }) }, party.ctx());
  const run = runOf(party.world)!;
  const area = party.world.areas![run.key]!;
  const inst = area.saga!;
  const rnd = { v: 0.99 };
  const ctx = () => ({ season: 'none' as const, now: party.now, rnd: () => rnd.v });
  const go = (ms: number): Change[] => {
    const out: Change[] = [];
    for (let t = 0; t < ms; t += 50) {
      party.now += 50;
      out.push(...tick(party.world, 50, ctx()));
    }
    return out;
  };
  go(100);
  const p = party.players[0]!;
  const room = run.plan.stops[run.node]!.def.rooms[0]!;
  Object.values(area.players).forEach((pl, i) => {
    pl.x = (room.x + Math.floor(room.w / 2)) * TILE + TILE / 2;
    pl.y = (room.y + Math.floor(room.h / 2) + [0, 1, -1, 2][i]!) * TILE + TILE / 2;
  });
  const place = (species: string, dx: number, o: { kind?: SagaMob['kind']; role?: MobRole; dy?: number; still?: boolean } = {}): SagaMob => {
    const a = spawnSagaMob(area, inst, species, p.x + dx * TILE, p.y + (o.dy ?? 0) * TILE, o.kind ?? 'mob', -1, o.role);
    const m = inst.mobs[a.id]!;
    m.hp = m.max = 100_000;
    m.state = 'fight';
    m.threat[p.id] = 5;
    m.atkAt = NEVER;
    if (o.still) m.stunUntil = NEVER;
    return m;
  };
  const mute = (): void => {
    for (const ff of Object.values(inst.fighters)) ff.cd[CLASSES[ff.cls].auto] = NEVER;
  };
  const q = party.players[1];
  return { party, run, area, inst, p, f: inst.fighters[p.id]!, q, fq: q ? inst.fighters[q.id] : undefined, go, ctx, rnd, place, mute };
}
type Lab = ReturnType<typeof lab>;
const hereOf = (l: Lab) => ({ farm: l.party.world, area: l.area, inst: l.inst, key: l.run.key });
const hitsOn = (out: Change[], id: number): number[] => out.flatMap((c) => (c.t === 'hit' && c.on === id && (c.kind === 'dmg' || c.kind === 'crit') ? [c.n] : []));
const press = (l: Lab, who: 'p' | 'q', spell: string, target?: number, pips?: number): Change[] => {
  const pl = who === 'p' ? l.p : l.q!;
  const f = l.inst.fighters[pl.id]!;
  delete f.cd[spell];
  f.gcd = 0;
  if (pips !== undefined) f.pips = pips;
  return castSpell(l.party.world, pl.id, spell, target, l.ctx());
};

describe('Märke: the skull', () => {
  it('marks an idle pack without waking it', () => {
    const l = lab(['krigare']);
    const a = l.place('skelett', 2);
    const b = l.place('skelett', 3);
    a.state = b.state = 'idle';
    a.pack = b.pack = 42;
    markMob(l.party.world, l.p.id, a.id, l.ctx());
    expect(l.inst.skull?.id).toBe(a.id);
    expect([a.state, b.state]).toEqual(['idle', 'idle']);
  });

  it('everyone’s auto-attack and untargeted spells go for the marked monster; an explicit target still wins; it is in the snapshot and goes when the monster falls', () => {
    const l = lab(['magiker', 'helare']);
    const near = l.place('skelett', 2, { still: true });
    const far = l.place('skelett', 4, { still: true });
    setTarget(l.party.world, l.p.id, near.id);
    markMob(l.party.world, l.q!.id, far.id, l.ctx());
    expect(l.inst.skull).toMatchObject({ id: far.id, by: l.q!.id });
    expect(sagaSnapshot(l.party.world, l.party.now)![l.run.key]!.k).toBe(far.id);
    l.go(2500);
    expect(far.hp).toBeLessThan(far.max);
    expect(near.hp).toBe(near.max);
    // an untargeted spell follows the skull, a targeted one its target
    l.mute();
    const hp = far.hp;
    press(l, 'p', 'isspjut');
    expect(far.hp).toBeLessThan(hp);
    press(l, 'p', 'isspjut', near.id);
    expect(near.hp).toBeLessThan(near.max);
    // marking wakes nobody; the mark goes with the monster
    far.hp = 1;
    press(l, 'p', 'isspjut');
    expect(l.inst.skull).toBeUndefined();
    expect(sagaSnapshot(l.party.world, l.party.now)![l.run.key]!.k).toBeUndefined();
    expect(T.sagaSkullText).toMatch(/2/);
  });

  it('the newest mark wins, but another player cannot replace it for 2 s; the one who marked can', () => {
    const l = lab(['krigare', 'magiker']);
    const a = l.place('skelett', 2, { still: true });
    const b = l.place('skelett', 3, { still: true });
    markMob(l.party.world, l.p.id, a.id, l.ctx());
    markMob(l.party.world, l.q!.id, b.id, l.ctx());
    expect(l.inst.skull!.id).toBe(a.id);
    markMob(l.party.world, l.p.id, b.id, l.ctx());
    expect(l.inst.skull!.id).toBe(b.id);
    l.mute();
    l.go(MARK_LOCK_MS);
    markMob(l.party.world, l.q!.id, a.id, l.ctx());
    expect(l.inst.skull).toMatchObject({ id: a.id, by: l.q!.id });
    l.go(MARK_LOCK_MS);
    markMob(l.party.world, l.p.id, null, l.ctx());
    expect(l.inst.skull).toBeUndefined();
  });

  it('the careful bot marks by its kill order when it is the first human, and the Hirdmannen follows the mark', () => {
    const l = lab(['krigare'], { companion: true, level: 2 });
    const c = Object.values(l.area.players).find((x) => x.bot)!;
    l.place('skelett', 1.5);
    const healer = l.place('skelett', 3, { role: 'healer' });
    healer.roleAt = NEVER;
    const mind = newMind('careful', () => 0.5);
    for (let t = 0; t < 3000; t += 50) {
      botStep(l.party.world, l.p.id, mind, l.ctx(), 50);
      l.go(50);
    }
    expect(l.inst.skull).toMatchObject({ id: healer.id, by: l.p.id });
    expect(l.inst.fighters[c.id]!.target).toBe(healer.id);
  });
});

describe('Samslag', () => {
  it('a spender on a monster dazed or slowed by ANOTHER hero does 50 % more and says who; your own daze is only your combo; capped at 3 times', () => {
    const scene = () => {
      const l = lab(['magiker', 'krigare']);
      l.mute();
      for (const id of Object.keys(l.inst.fighters)) l.inst.run!.buffs[id] = buffsOf({ power: 19 }); // (so that rounding does not blur the ratios)
      return { l, m: l.place('skelett', 1.5) };
    };
    const plain = scene();
    const base = hitsOn(press(plain.l, 'p', 'runsmall', plain.m.id, 1), plain.m.id)[0]!;
    // the Krigare's Stormsteg dazes it; the mage's Runsmäll shatters (1.5) and it is a Samslag (1.5)
    const both = scene();
    press(both.l, 'q', 'stormsteg', both.m.id);
    expect(both.m.stunBy).toBe(both.l.q!.id);
    const out = press(both.l, 'p', 'runsmall', both.m.id, 1);
    expect(hitsOn(out, both.m.id)[0]! / base).toBeCloseTo(1.5 * SAMSLAG, 1);
    const combo = out.find((c) => c.t === 'hit' && c.kind === 'combo');
    expect(combo && combo.t === 'hit' ? [combo.on, combo.by] : null).toEqual([both.m.id, [both.l.q!.id, both.l.p.id]]);
    // the mage's own Isspjut: the class combo, no Samslag
    const own = scene();
    press(own.l, 'p', 'isspjut', own.m.id);
    const mine = press(own.l, 'p', 'runsmall', own.m.id, 1);
    expect(mine.some((c) => c.t === 'hit' && c.kind === 'combo')).toBe(false);
    expect(hitsOn(mine, own.m.id)[0]! / base).toBeCloseTo(1.5, 1);
    // a pet's daze counts as another's; Jättehugg's double and the Samslag stop at three times
    const k = lab(['krigare', 'magiker']);
    k.mute();
    for (const id of Object.keys(k.inst.fighters)) k.inst.run!.buffs[id] = buffsOf({ power: 19 });
    const m = k.place('skelett', 1.5);
    const one = hitsOn(press(k, 'p', 'jattehugg', m.id, 1), m.id)[0]!;
    stun(hereOf(k), m, 2000, k.party.now, [], `pet:${k.p.id}`);
    const three = press(k, 'p', 'jattehugg', m.id, 1);
    expect(hitsOn(three, m.id)[0]! / one).toBeCloseTo(COMBO_CAP, 1);
    expect(three.some((c) => c.t === 'hit' && c.kind === 'combo' && c.by?.[0] === `pet:${k.p.id}`)).toBe(true);
    expect([SAMSLAG, COMBO_CAP]).toEqual([1.5, 3]);
    expect(T.sagaSamslagText).toMatch(/50/);
  });
});

describe('Kraftklot', () => {
  it('a special monster drops an orb for 5 s (10 s on Lätt); the first hero within 0.8 tile gets full pips; an ordinary monster drops none', () => {
    const drop = (level: RunLevel, role?: MobRole) => {
      const l = lab(['magiker', 'helare'], { level });
      l.mute();
      const m = l.place('skelett', 3, role ? { role, still: true } : { still: true });
      m.hp = 1;
      press(l, 'p', 'isspjut', m.id);
      return { l, orb: l.inst.zones.find((z) => z.kind === 'orb') };
    };
    expect(drop(2).orb).toBeUndefined();
    const d = drop(2, 'shield');
    expect(d.orb).toMatchObject({ shape: 'circle', dmg: 0, r: ORB.radius });
    expect(d.orb!.until! - d.orb!.at).toBe(ORB.ms);
    expect(drop(1, 'archer').orb!.until! - drop(1, 'archer').orb!.at).toBe(ORB.easyMs);
    // nobody near: it lies there; a hero walks over it
    d.l.f.pips = 0;
    d.l.go(1000);
    expect(d.l.f.pips).toBe(0);
    d.l.p.x = d.orb!.x + 0.5 * TILE;
    d.l.p.y = d.orb!.y;
    const out = d.l.go(100);
    expect(d.l.f.pips).toBe(3);
    expect(out.some((c) => c.t === 'hit' && c.kind === 'orb' && c.on === d.l.p.id && c.n === 3)).toBe(true);
    expect(d.l.inst.zones.some((z) => z.kind === 'orb')).toBe(false);
    // left alone it is gone after its time
    const e = drop(2, 'healer');
    e.l.go(ORB.ms + 100);
    expect(e.l.inst.zones.some((z) => z.kind === 'orb')).toBe(false);
    expect(e.l.f.pips).toBe(0);
    expect(T.sagaOrbText).toMatch(/5/);
  });
});

/** A boss beside the hero that casts its Guldring now. */
function ringCast(l: Lab, species = 'draugkung') {
  const m = l.place(species, 1.5, { kind: 'boss' });
  const def = SAGA_BOSSES[species]!;
  const i = def.moves.findIndex((mv) => mv.move === 'ring');
  m.phase = 1;
  m.next = def.moves.map((_, k) => (k === i ? l.party.now : Infinity));
  l.go(100);
  return { m, i, zone: l.inst.zones.find((z) => z.kind === 'gold') };
}

describe('Guldringen', () => {
  it('every last boss has it from phase 1, and the mid-bosses of chapters 6 to 10; the journal says gold is IN and red is OUT', () => {
    for (const d of Object.values(DUNGEONS)) {
      const ring = SAGA_BOSSES[d.boss]!.moves.filter((mv) => mv.move === 'ring');
      expect(ring, d.id).toHaveLength(1);
      expect(ring[0]).toMatchObject({ phase: 1, every: 30_000, warn: 4000, radius: 2.6, dmg: 1.4 });
      expect(ring[0]!.text).toContain('Guld = spring IN, rött = spring UT');
      expect(SAGA_BOSSES[d.mini]!.moves.some((mv) => mv.move === 'ring'), d.mini).toBe(d.chapter >= 6);
    }
  });

  it('everyone in the ring for the last 2 s: nobody is hurt and the boss is open for 6 s; otherwise everyone takes a mark of 1.4', () => {
    const scene = (stand: 'all' | 'one' | 'late', classes: ClassId[] = ['krigare', 'helare'], level: RunLevel = 2) => {
      const l = lab(classes, { level });
      l.mute();
      const { m, zone } = ringCast(l);
      expect(zone).toMatchObject({ shape: 'circle', kind: 'gold', r: RING.radius, dmg: 0 });
      const a = l.area.animals[m.id]!;
      const d = Math.hypot(zone!.x - a.x, zone!.y - a.y) / TILE;
      expect(d).toBeGreaterThanOrEqual(RING.near);
      expect(d).toBeLessThanOrEqual(RING.far);
      const warn = Math.round(RING.warn * RUN_LEVELS[level].warn);
      expect(zone!.at - m.cast!.start).toBe(warn);
      expect(sagaSnapshot(l.party.world, l.party.now)![l.run.key]!.c![m.id]![0]).toBe('ring');
      const players = Object.values(l.area.players);
      const into = (who: typeof players): void => {
        for (const pl of who) {
          pl.x = zone!.x;
          pl.y = zone!.y;
        }
      };
      m.atkAt = NEVER;
      if (stand === 'all') into(players);
      if (stand === 'one') into(players.slice(1));
      l.go(warn - 1000);
      if (stand === 'late') into(players);
      const hp = players.map((pl) => l.inst.fighters[pl.id]!.hp);
      const out = l.go(1100);
      return { l, m, out, lost: players.map((pl, i) => (hp[i]! - l.inst.fighters[pl.id]!.hp) / l.inst.fighters[pl.id]!.max) };
    };
    const won = scene('all');
    expect(won.lost).toEqual([0, 0]);
    expect(won.m.open).toBeGreaterThan(won.l.party.now + RING.open - 200);
    expect(won.out.some((c) => c.t === 'hit' && c.on === won.m.id && c.kind === 'kick')).toBe(true);
    expect(won.l.inst.zones.some((z) => z.kind === 'gold')).toBe(false);
    // one of two stayed out, or they came too late
    for (const how of ['one', 'late'] as const) {
      const lost = scene(how);
      expect(lost.m.open, how).toBeUndefined();
      for (const part of lost.lost) expect(part, how).toBeCloseTo(RUN_LEVELS[2].mark * RING.weight, 2);
      expect(lost.l.inst.markHits).toBe(2);
    }
    // three fighters: all but one is enough
    expect(scene('one', ['krigare', 'helare', 'magiker']).lost).toEqual([0, 0, 0]);
    // Lätt: a failed ring is harmless (half a small mark)
    for (const part of scene('one', ['krigare', 'helare'], 1).lost) expect(part).toBeCloseTo(RUN_LEVELS[1].mark * RING.easyWeight, 2);
  });

  it('Mycket lätt never sees it, Lätt does (beside the first two attacks); the careful and the clumsy bot walk in, the masher does not', () => {
    const seen = (level: RunLevel): boolean => {
      const l = lab(['krigare'], { level });
      l.mute();
      const m = l.place('draugkung', 1.5, { kind: 'boss' });
      m.phase = 2;
      m.next = SAGA_BOSSES.draugkung!.moves.map((mv) => (mv.move === 'ring' ? l.party.now : Infinity));
      l.go(300);
      return l.inst.zones.some((z) => z.kind === 'gold');
    };
    expect([seen(0), seen(1), seen(2)]).toEqual([false, true, true]);
    const walks = (style: 'careful' | 'clumsy' | 'masher'): boolean => {
      const l = lab(['krigare'], { level: 2 });
      l.mute();
      const { m, zone } = ringCast(l);
      const mind = newMind(style, () => 0.5);
      for (let t = 0; t < RING.warn + 100; t += 50) {
        botStep(l.party.world, l.p.id, mind, l.ctx(), 50);
        l.go(50);
      }
      void zone;
      return m.open !== undefined;
    };
    expect([walks('careful'), walks('clumsy'), walks('masher')]).toEqual([true, true, false]);
  });
});

describe('Runmärken', () => {
  it('gold: at most one mark hit per fighter, no monster heal completed, under par; silver two of the three; bronze for clearing', () => {
    const base = { kind: 'flock' as const, level: 2 as RunLevel, fighters: 2, markHits: 2, mobHeals: 0, ms: stopPar('flock', 2, 2) };
    expect(medalFor(base)).toBe(3);
    expect(medalFor({ ...base, markHits: 3 })).toBe(2);
    expect(medalFor({ ...base, mobHeals: 1 })).toBe(2);
    expect(medalFor({ ...base, ms: base.ms + 1 })).toBe(2);
    expect(medalFor({ ...base, markHits: 3, mobHeals: 1 })).toBe(1);
    expect(medalFor({ ...base, markHits: 9, mobHeals: 4, ms: 1e9 })).toBe(1);
    expect([MEDAL_SILVER[1], MEDAL_SILVER[2], MEDAL_SILVER[3]]).toEqual([0, 4, 8]);
    for (const kind of ['flock', 'elite', 'treasure', 'mini', 'boss'] as const) expect(stopPar(kind, 2, 2)).toBeGreaterThan(30_000);
    expect(stopPar('flock', 0, 1)).toBeGreaterThan(stopPar('flock', 2, 1));
  });

  it('a cleared stop gives the party its medal: in the run snapshot, paid in hacksilver, told without a name', () => {
    const clear = (markHits: number, level: RunLevel = 2) => {
      const l = lab(['krigare', 'helare'], { level });
      l.inst.markHits = markHits;
      for (const pk of l.inst.packs) {
        for (const id of pk.members) {
          delete l.inst.mobs[id];
          delete l.area.animals[id];
        }
        pk.dead = true;
      }
      const purse = l.run.purse;
      const out = l.go(200);
      return { l, out, paid: l.run.purse - purse };
    };
    const gold = clear(0);
    expect(gold.l.run.medals[gold.l.run.node]).toBe(3);
    const silver = clear(5);
    expect(silver.l.run.medals[silver.l.run.node]).toBe(2);
    expect(gold.paid - silver.paid).toBe(4);
    expect(clear(0, 1).paid - clear(5, 1).paid).toBe(6); // (x1.5 on the gentle levels)
    const snap = gold.out.filter((c) => c.t === 'run' && c.ev === 'state' && c.run).pop();
    expect(snap && snap.t === 'run' && snap.ev === 'state' ? snap.run!.medals : null).toEqual({ [gold.l.run.node]: 3 });
    const told = silver.out.filter((c) => c.t === 'toast' && c.text.includes('Runmärke'));
    expect(told.length).toBe(2); // (each of the two humans is told once)
    for (const c of told) if (c.t === 'toast') for (const pl of silver.l.party.players) expect(c.text).not.toContain(pl.name);
    expect(RUN_T.medalText).toMatch(/1/);
  });
});

describe('the new species and the old rules', () => {
  it('a stat-mate counts for its original in a kill quest', () => {
    const q = SAGA_QUESTS.find((x) => x.kind === 'kill' && x.target === 'skelett')!;
    expect(mobBase('rostdraug')).toBe('skelett');
    const l = lab(['magiker']);
    l.mute();
    l.p.saga!.quests[q.id] = 0;
    for (const species of ['rostdraug', 'skelett', 'gravrotta']) {
      const m = l.place(species, 3, { still: true });
      m.hp = 1;
      press(l, 'p', 'isspjut', m.id);
    }
    expect(l.p.saga!.quests[q.id]).toBe(2);
  });

  it('a Skytt is a shooter and a Sköldbärare a brute wherever the pack has one that is free', () => {
    let archers = 0;
    let shields = 0;
    for (const seed of [1, 2, 3, 4]) {
      for (const stop of generateRun(seed, { boss: 'draug', level: 3 }).stops) {
        for (const r of stop.def.rooms) {
          (r.packs ?? []).forEach((members, pi) => {
            const roles = r.roles?.[pi] ?? [];
            const taken = (i: number): boolean => !!roles[i];
            members.forEach((species, i) => {
              const role = roles[i];
              if (role !== 'archer' && role !== 'shield') return;
              const want = role === 'archer' ? 'shooter' : 'brute';
              const hasFree = members.some((sp, k) => MOB_ARCHETYPE[sp] === want && (k === i || !taken(k)));
              if (role === 'archer') archers++;
              else shields++;
              if (hasFree) expect(MOB_ARCHETYPE[species], `seed ${seed} stop ${stop.node}`).toBe(want);
            });
          });
        }
      }
    }
    expect(archers).toBeGreaterThan(5);
    expect(shields).toBeGreaterThan(5);
  });

  it('big monsters are in packs from the first wing on: about one pack in three there, most packs later, fewer on Mycket lätt', () => {
    const share = (level: RunLevel, wing: number): number => {
      let big = 0;
      let all = 0;
      for (let seed = 1; seed <= 12; seed++) {
        for (const stop of generateRun(seed, { boss: 'draug', level }).stops) {
          if ((stop.row <= 4 ? 0 : stop.row <= 8 ? 1 : 2) !== wing || stop.kind === 'elite') continue;
          for (const r of stop.def.rooms) for (const members of r.packs ?? []) {
            all++;
            if (members.some((sp) => mobBase(sp) === 'skelett')) big++;
          }
        }
      }
      return big / Math.max(1, all);
    };
    expect(share(2, 0)).toBeGreaterThan(0.2);
    expect(share(2, 0)).toBeLessThan(0.45);
    expect(share(2, 1)).toBeGreaterThan(0.55);
    expect(share(1, 0)).toBeGreaterThan(0.2);
    expect(share(0, 0)).toBeGreaterThan(0.08);
    expect(share(0, 0)).toBeLessThan(share(2, 0));
  });
});

describe('ranged pressure: nobody ignores the marks by standing far off', () => {
  const scene = (level: RunLevel) => {
    const l = lab(['magiker', 'krigare'], { level });
    l.mute();
    // the boss four tiles to the left, the Krigare beside it, the mage where she is (and then further off)
    const m = l.place('gravvaktare', -4, { kind: 'mini' });
    m.next = SAGA_BOSSES.gravvaktare!.moves.map(() => Infinity);
    m.phase = 0;
    m.threat = { [l.q!.id]: 50 }; // (it keeps to the Krigare beside it)
    const a = l.area.animals[m.id]!;
    l.q!.x = a.x + TILE;
    l.q!.y = a.y;
    l.p.x = a.x + 6 * TILE;
    return { l, m };
  };
  it('Medel: every 10 s a circle lands under each hero more than 4 tiles from the boss: a mark of the level, by itself, whatever the boss is doing', () => {
    const { l, m } = scene(2);
    l.go(RUN_LEVELS[2].far!.every - 200);
    expect(l.inst.zones.filter((z) => z.auto)).toHaveLength(0);
    l.go(400);
    const zones = l.inst.zones.filter((z) => z.auto);
    expect(zones).toHaveLength(1); // (the mage; the Krigare stands by the boss)
    expect(zones[0]).toMatchObject({ shape: 'circle', r: FAR.radius, by: m.id });
    expect(Math.hypot(zones[0]!.x - l.p.x, zones[0]!.y - l.p.y)).toBeLessThan(2);
    expect(zones[0]!.dmg).toBeCloseTo(RUN_LEVELS[2].mark);
    const hp = l.f.hp;
    const out = l.go(FAR.warn + 100);
    expect(hp - l.f.hp).toBe(Math.round(l.f.max * RUN_LEVELS[2].mark));
    expect(out.some((c) => c.t === 'hit' && c.on === l.p.id && c.mark)).toBe(true);
    expect(l.inst.zones.some((z) => z.auto)).toBe(false);
    // the next one: she steps out of it
    l.f.hp = l.f.max;
    l.go(RUN_LEVELS[2].far!.every - FAR.warn - 100);
    expect(l.inst.zones.some((z) => z.auto)).toBe(true);
    l.p.y += 3 * TILE;
    l.go(FAR.warn + 100);
    expect(l.f.hp).toBe(l.f.max);
  });
  it('Mycket lätt has none, Lätt one every 25 s and harmless; a boss with a rain of its own lends its name', () => {
    expect([0, 1, 2, 3, 4].map((lv) => RUN_LEVELS[lv as RunLevel].far)).toEqual([null, { every: 25_000, weight: 0.5 }, { every: 10_000, weight: 1 }, { every: 10_000, weight: 1 }, { every: 10_000, weight: 1 }]);
    const never = scene(0);
    never.l.go(30_000);
    expect(never.l.inst.zones.some((z) => z.auto)).toBe(false);
    const easy = scene(1);
    easy.l.go(25_200);
    expect(easy.l.inst.zones.find((z) => z.auto)!.dmg).toBeCloseTo(RUN_LEVELS[1].mark * 0.5);
    expect(farName('draugkung')).toBe('Gravfrost');
    expect(farName('gravvaktare')).toBe(T.sagaFarName);
    expect(T.sagaFarText).toMatch(/10/);
  });
});

describe('the adult bot and the wipe rule', () => {
  it('the adult is the careful bot with a reaction time: it starts to leave a mark 350 ms later', () => {
    expect(newMind('adult', () => 0.5).lane).toBe('safe');
    const leaves = (style: 'careful' | 'adult'): number => {
      const l = lab(['krigare'], { level: 2 });
      l.mute();
      const m = l.place('gravvaktare', 1.5, { kind: 'boss' });
      m.phase = 0;
      m.next = SAGA_BOSSES.gravvaktare!.moves.map((_, k) => (k === 0 ? l.party.now : Infinity));
      l.go(100);
      const x = l.p.x;
      const y = l.p.y;
      const mind = newMind(style, () => 0.5);
      for (let t = 0; t < 1500; t += 50) {
        botStep(l.party.world, l.p.id, mind, l.ctx(), 50);
        l.go(50);
        if (Math.hypot(l.p.x - x, l.p.y - y) > 2) return t;
      }
      return Infinity;
    };
    expect(leaves('adult') - leaves('careful')).toBe(ADULT.react);
  });

  it('from Medel every human down is a wipe though the Hirdmannen stands, and the banner says so; on Lätt he fights on', () => {
    const fall = (level: RunLevel) => {
      const l = lab(['krigare'], { level, companion: true });
      l.mute();
      l.place('skelett', 1.5);
      l.f.hp = 0;
      l.f.down = l.party.now;
      const out = l.go(300);
      return { l, out };
    };
    const medel = fall(2);
    expect(medel.l.inst.wipeAt).toBeDefined();
    const banner = medel.out.find((c) => c.t === 'banner' && c.to === medel.l.p.id);
    expect(banner && banner.t === 'banner' ? banner.sub : '').toContain(RUN_T.wipeHird);
    expect(RUN_T.wipeRule).toMatch(/1/);
    const latt = fall(1);
    expect(latt.l.inst.wipeAt).toBeUndefined();
    expect(latt.out.some((c) => c.t === 'banner' && c.to === latt.l.p.id)).toBe(false);
  });
});

describe('Dunk: a brute slams the ground round itself', () => {
  const scene = (level: RunLevel, species = 'skelett') => {
    const l = lab(['krigare', 'helare'], { level });
    l.mute();
    l.q!.y += 4 * TILE; // (the Helare stands a few tiles off)
    const m = l.place(species, 1.2);
    m.pulledAt = l.party.now;
    const first = DUNK.first + (m.id % 5) * DUNK.stagger;
    return { l, m, first };
  };
  it('Medel: 3 to 5 s into the fight and then every 8 to 10 s it stands still for 1.3 s and slams a circle of 1.8 tiles: 0.7 of a mark on everyone inside, counted, in the snapshot as a stoppable cast', () => {
    expect([0, 1, 2, 3, 4].map((lv) => RUN_LEVELS[lv as RunLevel].dunk)).toEqual([0, 0.5, 0.7, 0.7, 0.7]);
    const { l, m, first } = scene(2);
    expect(MOB_ARCHETYPE.skelett).toBe('brute');
    expect(first).toBeGreaterThanOrEqual(3000);
    expect(first).toBeLessThanOrEqual(5000);
    l.go(first - 100);
    expect(m.cast).toBeUndefined();
    l.go(200);
    expect(m.cast).toMatchObject({ role: 'slam', move: -1 });
    const zone = l.inst.zones.find((z) => z.by === m.id)!;
    expect(zone).toMatchObject({ shape: 'circle', r: DUNK.radius });
    expect(zone.kind).toBeUndefined();
    expect(zone.dmg).toBeCloseTo(RUN_LEVELS[2].mark * 0.7);
    expect(zone.at - m.cast!.start).toBe(DUNK.warn);
    expect(sagaSnapshot(l.party.world, l.party.now)![l.run.key]!.c![m.id]).toEqual(['slam', m.cast!.start, m.cast!.at, 1]);
    const a = { ...l.area.animals[m.id]! };
    const hp = l.f.hp;
    const out = l.go(DUNK.warn + 50);
    // it stood still, the Krigare beside it was hit, the Helare a few tiles off was not
    expect(l.area.animals[m.id]!.x).toBe(a.x);
    expect(hp - l.f.hp).toBe(Math.round(l.f.max * RUN_LEVELS[2].mark * 0.7));
    expect(out.some((c) => c.t === 'hit' && c.on === l.p.id && c.mark)).toBe(true);
    expect(l.fq!.hp).toBe(l.fq!.max);
    expect(l.inst.markHits).toBe(1);
    expect(l.inst.zones.some((z) => z.by === m.id)).toBe(false);
    // the next one 8 to 10 s after the first began
    const every = DUNK.every + (m.id % 5) * DUNK.stagger;
    l.go(every - DUNK.warn - 300);
    expect(m.cast).toBeUndefined();
    l.go(400);
    expect(m.cast?.role).toBe('slam');
  });

  it('a stun or an interrupt cancels it and opens the brute; stepping out avoids it; two brutes do not slam together', () => {
    const { l, m, first } = scene(2);
    l.go(first + 100);
    const out: Change[] = [];
    stun(hereOf(l), m, 500, l.party.now, out);
    expect(m.cast).toBeUndefined();
    expect(m.open).toBeDefined();
    expect(out.some((c) => c.t === 'hit' && c.kind === 'kick')).toBe(true);
    expect(l.inst.zones.some((z) => z.by === m.id)).toBe(false);
    const hp = l.f.hp;
    l.go(DUNK.warn + 100);
    expect(l.f.hp).toBe(hp);
    const dodge = scene(2);
    dodge.m.stunUntil = 0;
    dodge.l.go(dodge.first + 100);
    dodge.l.p.x += 4 * TILE;
    dodge.m.threat = { [dodge.l.q!.id]: 1 };
    const hp2 = dodge.l.f.hp;
    dodge.l.go(DUNK.warn + 100);
    expect(dodge.l.f.hp).toBe(hp2);
    expect(dodge.l.inst.markHits).toBe(0);
    // staggered by the monster's id
    expect(new Set([0, 1, 2, 3, 4].map((id) => DUNK.first + (id % 5) * DUNK.stagger)).size).toBe(5);
  });

  it('Mycket lätt has none, Lätt a harmless one with a longer warning; swarmers and shooters never slam; the journal says what to do', () => {
    const none = scene(0);
    none.l.go(12_000);
    expect(none.m.cast).toBeUndefined();
    const easy = scene(1);
    easy.l.go(easy.first + 100);
    const zone = easy.l.inst.zones.find((z) => z.by === easy.m.id)!;
    expect(zone.dmg).toBeCloseTo(RUN_LEVELS[1].mark * 0.5);
    expect(zone.at - easy.m.cast!.start).toBe(Math.round(DUNK.warn * 1.4));
    const rat = scene(2, 'gravrotta');
    rat.l.go(12_000);
    expect(rat.l.inst.zones.some((z) => z.by === rat.m.id)).toBe(false);
    expect(T.sagaDunkText).toMatch(/1,3/);
  });

  it('the careful bot stops it with its interrupt when nothing else needs that, else steps out; the masher is hit', () => {
    const play = (style: 'careful' | 'masher', withHealer: boolean) => {
      const l = lab(['krigare'], { level: 2 });
      // (the slam is staggered by the monster's id, which moves with every object the stop put down first: take the id the test was written for)
      let m = l.place('skelett', 1.2);
      while (m.id % 5 !== 0) {
        delete l.inst.mobs[m.id];
        delete l.area.animals[m.id];
        m = l.place('skelett', 1.2);
      }
      m.pulledAt = l.party.now;
      if (withHealer) l.place('gravrotta', 3, { role: 'healer' }).roleAt = NEVER;
      l.f.cd.raseri = NEVER;
      const mind = newMind(style, () => 0.5);
      const spells: string[] = [];
      for (let t = 0; t < 7000; t += 50) {
        for (const c of botStep(l.party.world, l.p.id, mind, l.ctx(), 50)) if (c.t === 'spell' && c.by === l.p.id) spells.push(c.spell);
        l.go(50);
        m.atkAt = NEVER;
      }
      return { l, m, spells };
    };
    const stop = play('careful', false);
    expect(stop.l.inst.markHits).toBe(0);
    expect(stop.m.open).toBeDefined();
    const step = play('careful', true);
    expect(step.l.inst.markHits).toBe(0);
    expect(step.m.open).toBeUndefined();
    expect(play('masher', true).l.inst.markHits).toBeGreaterThan(0);
  });
});
