import { describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 30_000 });
import { makeParty, step } from './runplay.ts';
import { devRunNext, runOf, startRun, voteEvent } from './runsim.ts';
import { frostPilotLane } from './frostpilot.ts';
import { generateRoute } from './runmap.ts';
import type { ClassId } from './saga.ts';

const seed = Array.from({ length: 100 }, (_, i) => i + 1).find((n) => frostPilotLane(generateRoute(n, { dungeon: 'frost', level: 0 })))!;
function lesson(classes: ClassId[]) {
  const party = makeParty(classes, { seed, level: 3 });
  party.players[0]!.saga!.cleared = ['draug'];
  startRun(party.world, party.players[0]!.id, { seed, level: 0, dungeon: 'frost', companion: false }, party.ctx());
  const run = runOf(party.world)!;
  devRunNext(party.world, party.players[0]!.id, 'frost-rescue', undefined, party.ctx());
  for (let i = 0; i < 10 && run.phase !== 'event'; i++) step(party, false, []);
  expect(run.event?.id).toBe('israddning');
  return { party, run };
}
function chooseRescue(party: ReturnType<typeof makeParty>) {
  for (const p of party.players) voteEvent(party.world, p.id, 1, party.ctx());
}

describe('development Frost rescue', () => {
  for (const cls of ['vaktare', 'krigare', 'magiker', 'helare'] as ClassId[]) it(`${cls} can complete both ice rescues and waves`, () => {
    const { party, run } = lesson([cls]);
    chooseRescue(party);
    expect(run.frostRescue?.stage).toBe(1);
    for (let i = 0; i < 2400 && run.phase === 'stop'; i++) step(party, true, []);
    expect(run.phase).toBe('route');
    expect(run.frostRescue).toBeUndefined();
    expect(run.purse).toBeGreaterThan(0);
    const purse = run.purse;
    expect(devRunNext(party.world, party.players[0]!.id, 'frost-rescue', undefined, party.ctx())).toEqual([]);
    for (let i = 0; i < 10; i++) step(party, false, []);
    expect(run.purse).toBe(purse);
  });
  it('can be skipped for free', () => {
    const { party, run } = lesson(['krigare']);
    voteEvent(party.world, party.players[0]!.id, 0, party.ctx());
    expect(run.phase).toBe('route');
    expect(run.purse).toBe(0);
  });
  it('opens the route without a reward if the target disappears', () => {
    const { party, run } = lesson(['krigare']);
    chooseRescue(party);
    const inst = party.world.areas![run.key]!.saga!;
    delete inst.mobs[run.frostRescue!.ice];
    step(party, false, []);
    expect(run.phase).toBe('route');
    expect(run.purse).toBe(0);
    expect(run.frostRescue).toBeUndefined();
  });
});

describe('rescue fallback', () => {
  it('times out without a reward and removes the target', () => {
    const { party, run } = lesson(['krigare']);
    chooseRescue(party);
    const area = party.world.areas![run.key]!;
    const ice = run.frostRescue!.ice;
    run.elapsed = run.frostRescue!.until;
    step(party, false, []);
    expect(run.phase).toBe('route');
    expect(area.animals[ice]).toBeUndefined();
    expect(run.purse).toBe(0);
  });
  it('recovers from a wipe without spending a spirit', () => {
    const { party, run } = lesson(['krigare']);
    chooseRescue(party);
    const inst = party.world.areas![run.key]!.saga!;
    const f = inst.fighters[party.players[0]!.id]!;
    const spirit = run.spirit;
    f.down = party.now;
    f.hp = 0;
    inst.wipeAt = party.now + 5000;
    step(party, false, []);
    expect(run.phase).toBe('route');
    expect(f.down).toBeUndefined();
    expect(f.hp).toBeGreaterThan(0);
    expect(run.spirit).toBe(spirit);
  });
});

it('continues when a participant disconnects before voting', () => {
  const { party, run } = lesson(['krigare', 'magiker']);
  party.players[1]!.online = false;
  voteEvent(party.world, party.players[0]!.id, 1, party.ctx());
  expect(run.frostRescue?.stage).toBe(1);
});

it('a mixed party can complete the lesson together', () => {
  const { party, run } = lesson(['vaktare', 'helare']);
  chooseRescue(party);
  for (let i = 0; i < 2400 && run.phase === 'stop'; i++) step(party, true, []);
  expect(run.phase).toBe('route');
  expect(run.purse).toBeGreaterThan(0);
}, 30_000);

it('defaults to the free skip when nobody votes', () => {
  const { party, run } = lesson(['krigare']);
  run.elapsed = run.event!.until;
  step(party, false, []);
  expect(run.phase).toBe('route');
  expect(run.purse).toBe(0);
});
