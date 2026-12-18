import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SURVIVOR, SURVIVOR_ROWS, acceptSurvivor, leaveSurvivor, newSurvivor, pickSurvivorStop, stepSurvivor, survivorMode, survivorSilver, type SurvivorSeen } from './survivor.ts';
import { DUNGEON_IDS } from './saga.ts';
import { generateRoute, generateRun } from './runmap.ts';
import { makeParty, step } from './runplay.ts';
import { devClearStop, devRunNext, runOf, startRun } from './runsim.ts';
import { setTarget } from './sagasim.ts';
import { farmOf } from './sim.ts';
import { STORY_NAMES } from './sv.ts';
import { storyPropArt, storySpecs } from './storyspecs.ts';

// not a generator test: share one run plan per seed and options (test-runcache.ts)
vi.mock('./runmap.ts', async (orig) => (await import('./test-runcache.ts')).withRunCache(await orig()));

vi.setConfig({ testTimeout: 15_000 });
beforeEach(() => new Promise<void>((r) => setTimeout(r, 0)));

const here: SurvivorSeen = { elapsed: 1000, targetHere: true, freed: false, wiped: false };
const started = () => acceptSurvivor(newSurvivor(3), 77, 1000);

describe('survivor lifecycle', () => {
  it('is free to ignore: nothing starts, nothing is paid, leaving drops it', () => {
    const s = newSurvivor(3);
    for (const seen of [here, { ...here, wiped: true }, { ...here, targetHere: false }, { ...here, elapsed: 1e9 }]) expect(stepSurvivor(s, seen)).toEqual({ state: s, event: 'none' });
    const left = leaveSurvivor(s);
    expect(left.stage).toBe('ended');
    expect(left.paid).toBe(false);
    expect(stepSurvivor(left, { ...here, freed: true }).event).toBe('none');
  });
  it('pays exactly once when the target is freed', () => {
    let s = started();
    expect(s.until).toBe(1000 + SURVIVOR.limitMs);
    expect(stepSurvivor(s, here).event).toBe('none');
    const r = stepSurvivor(s, { ...here, freed: true, targetHere: false });
    expect(r.event).toBe('pay');
    s = r.state;
    expect(s).toMatchObject({ stage: 'saved', paid: true });
    for (let i = 0; i < 5; i++) {
      const again = stepSurvivor(s, { ...here, freed: true, elapsed: 1e9, wiped: true });
      expect(again.event).toBe('none');
      expect(again.state).toBe(s);
    }
    expect(acceptSurvivor(s, 9, 5)).toBe(s);
  });
  it('fails quietly on a timeout', () => {
    const r = stepSurvivor(started(), { ...here, elapsed: 1000 + SURVIVOR.limitMs });
    expect(r.event).toBe('end');
    expect(r.state).toMatchObject({ stage: 'ended', end: 'timeout', paid: false });
    expect(stepSurvivor(r.state, { ...here, freed: true }).event).toBe('none');
  });
  it('ends cleanly if the target disappears', () => {
    const r = stepSurvivor(started(), { ...here, targetHere: false });
    expect(r.event).toBe('end');
    expect(r.state).toMatchObject({ stage: 'ended', end: 'gone', paid: false });
  });
  it('ends on a party wipe without a payout', () => {
    const r = stepSurvivor(started(), { ...here, wiped: true });
    expect(r.event).toBe('end');
    expect(r.state).toMatchObject({ stage: 'ended', end: 'wipe', paid: false });
  });
  it('cannot be accepted twice or after it ended', () => {
    const s = started();
    expect(acceptSurvivor(s, 99, 5000)).toBe(s);
    const ended = leaveSurvivor(s);
    expect(acceptSurvivor(ended, 99, 5000)).toBe(ended);
  });
  it('pays more on the gentle levels', () => {
    expect(survivorSilver(0)).toBeGreaterThan(survivorSilver(2));
  });
});

describe('choosing the stop', () => {
  const seeds = Array.from({ length: 100 }, (_, i) => i + 1);
  it.each(DUNGEON_IDS)('%s: one pack stop on row 1, 2, 6 or 7, the same every time', (dungeon) => {
    let found = 0;
    for (const seed of seeds) {
      const route = generateRoute(seed, { dungeon, level: 0 });
      const nodes = route.nodes;
      const id = pickSurvivorStop(seed, nodes);
      expect(pickSurvivorStop(seed, nodes)).toBe(id);
      expect(id).toBeDefined();
      if (id === undefined) continue;
      found++;
      const n = nodes.find((x) => x.id === id)!;
      expect(SURVIVOR_ROWS).toContain(n.row);
      expect(['flock', 'elite', 'treasure']).toContain(n.kind);
    }
    expect(found).toBe(seeds.length);
  });
  it('spreads over the rows and does not always pick the first stop', () => {
    const rows = new Set<number>();
    for (const seed of seeds) {
      const route = generateRoute(seed, { dungeon: 'draug', level: 0 });
      rows.add(route.nodes.find((x) => x.id === pickSurvivorStop(seed, route.nodes))!.row);
    }
    expect(rows.size).toBeGreaterThanOrEqual(3);
  });
  it('has nothing to pick on a route without pack stops', () => {
    expect(pickSurvivorStop(1, [{ id: 1, row: 1, kind: 'rest' }, { id: 2, row: 3, kind: 'flock' }])).toBeUndefined();
  });
  it('leaves the Frost rescue to its own code', () => {
    expect(survivorMode('frost', 2)).toBe('frost');
    expect(survivorMode('frost', 0)).toBe('generic');
    expect(survivorMode('surt', 2)).toBe('generic');
  });
});

describe('story specs', () => {
  it.each(DUNGEON_IDS)('%s has a camp, a guard and an aftermath with Swedish names', (dungeon) => {
    const specs = storySpecs(dungeon);
    expect(specs.map((s) => s.rule)).toEqual(['camp', 'guard', 'aftermath']);
    expect(new Set(specs.map((s) => s.name)).size).toBe(3);
    expect(STORY_NAMES[dungeon]).toHaveLength(3);
    for (const s of specs) expect(s.kit).toBe(dungeon);
  });
  it('uses the art keys that exist', () => {
    expect(storyPropArt('generic', 'barricade')).toEqual({ key: 'prop_barricade', looks: 1 });
    expect(storyPropArt('surt', 'wreck')).toEqual({ key: 'prop_wreck_surt', looks: 3 });
    expect(storyPropArt('surt', 'survivor').key).toBe('prop_survivor');
    expect(storyPropArt('draug', 'fire').key).toBe('prop_fire_draug');
  });
});

describe('the survivor in a run', () => {
  // a Draugkryptan seed whose run has a survivor (an aftermath story roll)
  const seed = Array.from({ length: 200 }, (_, i) => i + 1).find((n) => generateRun(n, { boss: 'draug', level: 0 }).stops.some((z) => z.def.rooms.some((r) => r.survivor)))!;
  function atSurvivor(companion = false) {
    const party = makeParty(['krigare'], { seed, level: 3 });
    startRun(party.world, party.players[0]!.id, { seed, level: 0, dungeon: 'draug', companion }, party.ctx());
    const run = runOf(party.world)!;
    devRunNext(party.world, party.players[0]!.id, 'survivor', undefined, party.ctx());
    step(party, false, []);
    const inst = farmOf(party.world).areas![run.key]!.saga!;
    return { party, run, inst, id: inst.survivor! };
  }
  const wait = (party: ReturnType<typeof makeParty>, ms: number) => { for (let t = 0; t < ms; t += 50) step(party, false, []); };

  it('has a seed to test with', () => expect(seed).toBeDefined());
  // (Frostjättens borg draws its terrain, so the 80 runs are made a slice at a time, each test short)
  it.each([1, 21, 41, 61])('never appears in Frostjättens borg story option 2 (seeds from %i)', (from) => {
    for (let n = from; n < from + 20; n++) {
      const plan = generateRun(n, { boss: 'frost', level: 0 });
      if (plan.look.story === 2) expect(plan.stops.some((z) => z.def.rooms.some((r) => r.survivor))).toBe(false);
    }
  });
  it('is free to ignore: nothing starts and nothing is paid', () => {
    const { party, run, inst, id } = atSurvivor(true);
    expect(run.survivor?.stage).toBe('waiting');
    expect(inst.mobs[id]?.rescueTarget).toBe(true);
    // (the bots, like the Hirdmannen, fight the packs round it and leave it alone)
    for (let t = 0; t < SURVIVOR.limitMs + 5000 && run.phase === 'stop'; t += 50) step(party, true, []);
    expect(run.survivor?.stage).toBe('waiting');
    expect(inst.mobs[id]?.hp).toBe(inst.mobs[id]?.max);
  });
  it('pays once when the bonds are broken', () => {
    const { party, run, inst, id } = atSurvivor();
    inst.mobs[id]!.hp -= 1;
    step(party, false, []);
    expect(run.survivor?.stage).toBe('rescuing');
    const purse = run.purse;
    // (what sagasim's mobDown does when the bonds break)
    delete inst.mobs[id];
    inst.rescueBroken = id;
    step(party, false, []);
    expect(run.survivor).toMatchObject({ stage: 'saved', paid: true });
    expect(run.purse).toBe(purse + survivorSilver(run.level));
    inst.rescueBroken = id;
    wait(party, 1000);
    expect(run.purse).toBe(purse + survivorSilver(run.level));
  });
  it('is freed in play: after the fight, a hero who chooses it breaks the bonds with the everyday attack', () => {
    const { party, run, inst, id } = atSurvivor();
    const hero = party.players[0]!;
    devClearStop(party.world, hero.id);
    // (the cleared stop pays its packs first)
    for (let i = 0; i < 5; i++) step(party, false, []);
    const a = farmOf(party.world).areas![run.key]!.animals[id]!;
    hero.x = a.x;
    hero.y = a.y + 16;
    setTarget(party.world, hero.id, id);
    const purse = run.purse;
    for (let t = 0; t < 20_000 && run.survivor?.stage !== 'saved'; t += 50) step(party, false, []);
    expect(run.survivor).toMatchObject({ stage: 'saved', paid: true });
    expect(run.purse).toBe(purse + survivorSilver(run.level));
  });
  it('fails for free on the clock, and the target goes', () => {
    const { party, run, inst, id } = atSurvivor();
    inst.mobs[id]!.hp -= 1;
    step(party, false, []);
    const purse = run.purse;
    const hp = inst.fighters[party.players[0]!.id]!.hp;
    wait(party, SURVIVOR.limitMs + 1000);
    expect(run.survivor).toMatchObject({ stage: 'ended', end: 'timeout', paid: false });
    expect(inst.mobs[id]).toBeUndefined();
    expect(run.purse).toBe(purse);
    expect(inst.fighters[party.players[0]!.id]!.hp).toBe(hp);
  });
  it('ends cleanly when the target disappears', () => {
    const { party, run, inst, id } = atSurvivor();
    inst.mobs[id]!.hp -= 1;
    step(party, false, []);
    delete inst.mobs[id];
    step(party, false, []);
    expect(run.survivor).toMatchObject({ stage: 'ended', end: 'gone', paid: false });
  });
  it('ends without a payout on a wipe', () => {
    const { party, run, inst, id } = atSurvivor();
    inst.mobs[id]!.hp -= 1;
    step(party, false, []);
    const purse = run.purse;
    // everyone falls
    for (const p of party.players) Object.assign(inst.fighters[p.id]!, { hp: 0, down: party.now });
    step(party, false, []);
    step(party, false, []);
    expect(inst.wipeAt).toBeDefined();
    expect(run.survivor).toMatchObject({ stage: 'ended', end: 'wipe', paid: false });
    expect(run.purse).toBe(purse);
  });
});
