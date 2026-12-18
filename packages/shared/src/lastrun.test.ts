// The character picker shows each hero as they last went into a run: the class, the clothes and looks, the visible gear.
// It is kept when a hero is admitted (the start's party and a first late join), never on a refused start or a rejoin.
import { describe, expect, it } from 'vitest';
import { joinRun, leaveRun, placeIn, runOf, startRun, type PlayerState } from './index.ts';
import { archFrontOf } from './runsim.ts';
import { homeKey } from './homekeys.ts';
import { makeParty } from './runplay.ts';

describe('last run look', () => {
  it('is kept for the starting party, copied so later wardrobe changes do not rewrite it', () => {
    const party = makeParty(['magiker', 'vaktare']);
    const [a, b] = party.players as [PlayerState, PlayerState];
    a.outfit = { ...a.outfit, looks: { weapon: 'w|3|', hat: 'h|2|' } };
    expect(a.lastRun).toBeUndefined();
    startRun(party.world, a.id, { seed: 4, companion: false }, party.ctx());
    expect(runOf(party.world)!.party).toEqual([a.id, b.id]);
    expect(a.lastRun).toEqual({ cls: 'magiker', outfit: a.outfit, gear: a.saga!.gear });
    expect(b.lastRun?.cls).toBe('vaktare');
    // changing class and clothes afterwards (in town) leaves the snapshot alone
    const kept = JSON.stringify(a.lastRun);
    a.saga!.cls = 'helare';
    a.outfit.hat = 'hat_volvakrans';
    a.outfit.looks!.weapon = 'x|1|';
    a.saga!.gear!.weapon = 'jaktbage';
    expect(JSON.stringify(a.lastRun)).toBe(kept);
  });

  it('is not changed by a refused start, and a rejoin does not take it again', () => {
    const party = makeParty(['krigare', 'helare']);
    const [a, c] = party.players as [PlayerState, PlayerState];
    // no class: refused, nothing kept
    const cls = a.saga!.cls;
    delete a.saga!.cls;
    startRun(party.world, a.id, { seed: 4 }, party.ctx());
    expect(a.lastRun).toBeUndefined();
    a.saga!.cls = cls;
    // c is at home: she joins later, and is kept then
    placeIn(party.world, c, homeKey(c.id), 5, 5, 'down', []);
    startRun(party.world, a.id, { seed: 4, companion: false }, party.ctx());
    expect(c.lastRun).toBeUndefined();
    const front = archFrontOf(party.world);
    placeIn(party.world, c, 'farm', front.x, front.y, 'down', []);
    joinRun(party.world, c.id, party.ctx());
    expect(c.lastRun?.cls).toBe('helare');
    // she leaves, changes class, and comes back to the same run: no new snapshot
    leaveRun(party.world, c.id, party.ctx());
    c.saga!.cls = 'magiker';
    joinRun(party.world, c.id, party.ctx());
    expect(c.lastRun?.cls).toBe('helare');
  });

  it('is never kept for the hired companion', () => {
    const party = makeParty(['magiker']);
    startRun(party.world, party.players[0]!.id, { seed: 4 }, party.ctx());
    const run = runOf(party.world)!;
    for (const id of run.companions) expect(party.world.players[id]!.lastRun).toBeUndefined();
  });
});
