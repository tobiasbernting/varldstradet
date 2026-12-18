// The run's look rolls (plans/06-dungeon-layouts.md, PR 2): three options per run, never the same as the starting hero's last run of the
// chapter, written to the whole party. Nothing reads the options yet.
import { describe, expect, it } from 'vitest';
import { DUNGEON_IDS, farmOf, generateRun, readRun, rollLook, runOf, startRun, stopStreams, type RunLook } from './index.ts';
import { makeParty } from './runplay.ts';

const KEYS = ['terrain', 'atmosphere', 'story'] as const;
const same = (a: RunLook, b: RunLook): boolean => KEYS.every((k) => a[k] === b[k]);

describe('rollLook', () => {
  it('is the same for the same seed and chapter, and valid', () => {
    for (let seed = 1; seed <= 100; seed++)
      for (const boss of DUNGEON_IDS) {
        const a = rollLook(seed, boss);
        expect(rollLook(seed, boss)).toEqual(a);
        for (const k of KEYS) expect([0, 1, 2]).toContain(a[k]);
      }
  });

  it('uses all three options of every roll across seeds', () => {
    for (const k of KEYS) expect(new Set(Array.from({ length: 200 }, (_, s) => rollLook(s + 1, 'draug')[k])).size).toBe(3);
  });

  it('never repeats an option of the last run, and is deterministic with it', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const last = rollLook(seed * 7919, 'surt');
      const next = rollLook(seed, 'surt', last);
      for (const k of KEYS) expect(next[k]).not.toBe(last[k]);
      expect(rollLook(seed, 'surt', last)).toEqual(next);
    }
  });

  it('with no (or half a) record has no restriction on the rest', () => {
    const seen = new Set(Array.from({ length: 200 }, (_, s) => rollLook(s + 1, 'hel', { story: 1 }).terrain));
    expect(seen.size).toBe(3);
    expect(new Set(Array.from({ length: 200 }, (_, s) => rollLook(s + 1, 'hel', { story: 1 }).story))).toEqual(new Set([0, 2]));
  });
});

describe('the look in the plan', () => {
  it('is rolled once per run and copied to every stop', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const plan = generateRun(seed, { boss: 'frost' });
      expect(plan.look).toEqual(rollLook(seed, 'frost'));
      for (const z of plan.stops) expect(z.look).toEqual(plan.look);
    }
  });

  it('follows `last` and does not move anything else of the plan', () => {
    const base = generateRun(5, { boss: 'orm' });
    const plan = generateRun(5, { boss: 'orm', last: base.look });
    for (const k of KEYS) expect(plan.look[k]).not.toBe(base.look[k]);
    // the route, the deck and every stop's rooms and corridors stay; the story moves only the packs and props (and, when a story does not
    // fit a room on any of its tries, the stop takes its next layout attempt, plans/06 6.3: rare, and counted here)
    expect(JSON.stringify(plan.route)).toBe(JSON.stringify(base.route));
    expect(plan.deck).toEqual(base.deck);
    let moved = 0;
    for (const z of base.stops) {
      const o = plan.stops[z.node]!;
      expect(o.kind).toBe(z.kind);
      expect(o.plan).toBe(z.plan);
      if (o.attempts !== z.attempts) { moved++; continue; }
      expect(o.def.rooms.map((r) => [r.x, r.y, r.w, r.h, r.shape])).toEqual(z.def.rooms.map((r) => [r.x, r.y, r.w, r.h, r.shape]));
      expect(o.def.paths).toEqual(z.def.paths);
    }
    expect(moved).toBeLessThanOrEqual(1);
  });
});

describe('the streams of a stop', () => {
  const look = { terrain: 1, atmosphere: 2, story: 0 } as const;
  const draw = (f: () => number): number[] => Array.from({ length: 4 }, f);
  it('are reproducible', () => {
    const a = stopStreams(9, 3, look);
    const b = stopStreams(9, 3, look);
    expect(draw(a.layout)).toEqual(draw(b.layout));
    expect(draw(a.terrain)).toEqual(draw(b.terrain));
    expect(draw(a.story)).toEqual(draw(b.story));
  });
  it('are three different streams', () => {
    const s = stopStreams(9, 3, look);
    expect(new Set([draw(s.layout).join(), draw(s.terrain).join(), draw(s.story).join()]).size).toBe(3);
  });
  it('keep the layout where it is when a roll changes; terrain and story follow their own option only', () => {
    const a = stopStreams(9, 3, look);
    const b = stopStreams(9, 3, { terrain: 2, atmosphere: 0, story: 0 });
    expect(draw(a.layout)).toEqual(draw(b.layout));
    expect(draw(a.story)).toEqual(draw(b.story));
    expect(draw(stopStreams(9, 3, look).terrain)).not.toEqual(draw(b.terrain));
  });
  it('differ between stops', () => {
    expect(draw(stopStreams(9, 3, look).layout)).not.toEqual(draw(stopStreams(9, 4, look).layout));
  });
});

describe('the options of the last run, per hero', () => {
  it('startRun rolls among the two other options than the starter\'s last run, and the whole party gets them', () => {
    const party = makeParty(['krigare', 'helare'], { seed: 4 });
    const [a, b] = party.players as [typeof party.players[0], typeof party.players[0]];
    // the second hero has a record of their own: it is the starter's that counts
    (b.run ??= { ...readRun(b) }).last = { draug: { terrain: 0, atmosphere: 0, story: 0 } };
    (a.run ??= { ...readRun(a) }).last = { draug: { terrain: 1, atmosphere: 2, story: 0 } };
    startRun(party.world, a.id, { seed: 11, dungeon: 'draug', companion: false }, party.ctx());
    const run = runOf(party.world)!;
    expect(run.plan.look).toEqual(rollLook(11, 'draug', { terrain: 1, atmosphere: 2, story: 0 }));
    expect(run.plan.look.terrain).not.toBe(1);
    expect(run.plan.look.atmosphere).not.toBe(2);
    expect(run.plan.look.story).not.toBe(0);
    for (const p of party.players) expect(readRun(p).last?.draug).toEqual(run.plan.look);
  });

  it('a hero with no record has no restriction; other chapters stay as they were', () => {
    const party = makeParty(['krigare'], { seed: 4 });
    const p = party.players[0]!;
    expect(readRun(p).last).toBeUndefined();
    startRun(party.world, p.id, { seed: 12, dungeon: 'draug', companion: false }, party.ctx());
    const run = runOf(party.world)!;
    expect(run.plan.look).toEqual(rollLook(12, 'draug'));
    expect(Object.keys(readRun(p).last ?? {})).toEqual(['draug']);
  });

  it('bots and the Hirdmannen keep no record and never count', () => {
    const party = makeParty(['krigare'], { seed: 4 });
    const p = party.players[0]!;
    startRun(party.world, p.id, { seed: 13, dungeon: 'draug' }, party.ctx());
    const farm = farmOf(party.world);
    const run = runOf(party.world)!;
    expect(run.companions.length).toBe(1);
    for (const id of run.companions) {
      expect(farm.players[id]!.bot).toBe(true);
      expect(farm.players[id]!.run?.last).toBeUndefined();
    }
    expect(readRun(p).last?.draug).toEqual(run.plan.look);
  });

  it('a bot starting a run is not restricted by, and does not leave, a record', () => {
    const party = makeParty(['krigare'], { seed: 4 });
    const p = party.players[0]!;
    p.bot = true;
    p.run = { ...readRun(p), last: { draug: { terrain: 0, atmosphere: 1, story: 2 } } };
    startRun(party.world, p.id, { seed: 14, dungeon: 'draug', companion: false }, party.ctx());
    const run = runOf(party.world)!;
    expect(run.plan.look).toEqual(rollLook(14, 'draug'));
    expect(readRun(p).last?.draug).toEqual({ terrain: 0, atmosphere: 1, story: 2 });
  });
});
