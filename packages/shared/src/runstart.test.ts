// A seed whose stops cannot be laid out must never throw out of startRun (it would take the server down): the start is retried
// on seeds derived from it, and refused with a message when every try fails.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hashInts, runOf, startRun } from './index.ts';
import { RUN_T } from './sv.ts';
import { layoutFaults } from './stoplayout.ts';
import { makeParty } from './runplay.ts';

afterEach(() => layoutFaults.seeds.clear());

const retrySeed = (seed: number, retry: number): number => hashInts(seed, retry, 0x5eed) & 0x7fffffff;

describe('startRun when a layout fails', () => {
  it('starts the run on the next derived seed, and logs the failure', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    layoutFaults.seeds.add(5);
    const party = makeParty(['krigare'], { seed: 5 });
    const out = startRun(party.world, party.players[0]!.id, { seed: 5, companion: false }, party.ctx());
    expect(out.length).toBeGreaterThan(0);
    const run = runOf(party.world)!;
    expect(run).toBeDefined();
    expect(run.seed).toBe(retrySeed(5, 1));
    expect(err).toHaveBeenCalledTimes(1);
    err.mockRestore();
  });

  it('refuses cleanly when every try fails', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    let s = 7;
    layoutFaults.seeds.add(s);
    for (let retry = 1; retry <= 3; retry++) {
      s = retrySeed(s, retry);
      layoutFaults.seeds.add(s);
    }
    const party = makeParty(['krigare'], { seed: 7 });
    let out: ReturnType<typeof startRun> = [];
    expect(() => (out = startRun(party.world, party.players[0]!.id, { seed: 7, companion: false }, party.ctx()))).not.toThrow();
    expect(runOf(party.world)).toBeUndefined();
    expect(JSON.stringify(out)).toContain(RUN_T.noLayout);
    expect(err).toHaveBeenCalledTimes(4);
    err.mockRestore();
  });
});
