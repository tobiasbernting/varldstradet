// Several runs at once (online play, phase 2): the server keeps one run per party, not one per server. Two parties start, play and
// end on their own; a player joins the run they name; an ended run takes nothing of the other with it.
import { describe, expect, it } from 'vitest';
import { RUN_T, fmt, joinRun, leaveRun, runMessage, runOf, runOfPlayer, runsOf, startRun, tickRuns, type Change, type PlayerState } from './index.ts';
import { makeParty } from './runplay.ts';

describe('several runs at once', () => {
  it('two parties start, tick and end on their own; a player joins the run they name', () => {
    const party = makeParty(['krigare', 'magiker', 'vaktare', 'helare']);
    const [a, b, c, d] = party.players as [PlayerState, PlayerState, PlayerState, PlayerState];
    const out: Change[] = [];
    out.push(...startRun(party.world, a.id, { seed: 4, participants: [] }, party.ctx()));
    const first = runOfPlayer(party.world, a.id)!;
    // the second party starts while the first is out: refused only for who is in a run already
    out.push(...startRun(party.world, b.id, { seed: 9, dungeon: 'draug', participants: [d.id] }, party.ctx()));
    const second = runOfPlayer(party.world, b.id)!;
    expect(second).toBeDefined();
    expect(runsOf(party.world)).toHaveLength(2);
    expect(second.id).not.toBe(first.id);
    expect(second.key).not.toBe(first.key);
    expect([a.area, b.area, d.area]).toEqual([first.key, second.key, second.key]);
    expect(first.party).toEqual([a.id]);
    expect(second.party).toEqual([b.id, d.id]);
    // each lone hero gets a Hirdmannen of their own
    expect(first.companions).toHaveLength(1);
    expect(runOfPlayer(party.world, first.companions[0]!)).toBe(first);
    // a stop's map finds its own run
    expect(runOf(party.world.areas![second.key]!)).toBe(second);
    // both clocks run
    for (let t = 0; t < 40; t++) {
      party.now += 50;
      out.push(...tickRuns(party.world, 50, party.ctx()));
    }
    expect(first.elapsed).toBeGreaterThan(0);
    expect(second.elapsed).toBeGreaterThan(0);
    // nothing clears every hero's cards at once (an offer to nobody would reach the other party too)
    expect(out.some((ch) => ch.t === 'run' && ch.ev === 'offer' && ch.to === null)).toBe(false);
    // c, back at the arch, joins the run she names
    expect(joinRun(party.world, c.id, party.ctx(), second.id).some((ch) => ch.t === 'toast')).toBe(true);
    expect(second.party).toEqual([b.id, d.id, c.id]);
    expect(c.area).toBe(second.key);
    // the first party's last hero leaves: that run ends, the other goes on
    const end = leaveRun(party.world, a.id, party.ctx());
    expect(end.some((ch) => ch.t === 'run' && ch.ev === 'state' && ch.run === null && ch.id === first.id)).toBe(true);
    expect(runsOf(party.world)).toEqual([second]);
    expect(party.world.areas![first.key]).toBeUndefined();
    expect(party.world.areas![second.key]).toBeDefined();
    expect([b.area, c.area, d.area]).toEqual([second.key, second.key, second.key]);
    expect(a.area).toBe('farm');
    // and a can start again at once
    startRun(party.world, a.id, { seed: 5, participants: [] }, party.ctx());
    expect(runsOf(party.world)).toHaveLength(2);
  });

  it('one gathering at a time: a second hero’s invitation is refused while the first is open, and a hero out on a run cannot invite', () => {
    const party = makeParty(['krigare', 'magiker', 'vaktare']);
    const [a, b, c] = party.players as [PlayerState, PlayerState, PlayerState];
    const first = runMessage(party.world, a.id, { t: 'run', a: 'invite', dungeon: 'draug', level: 1 }, party.ctx());
    expect(first.some((ch) => ch.t === 'run' && ch.ev === 'invitation' && ch.invitation?.starter === a.id)).toBe(true);
    const second = runMessage(party.world, b.id, { t: 'run', a: 'invite', dungeon: 'draug', level: 1 }, party.ctx());
    expect(second.some((ch) => ch.t === 'toast' && ch.text === fmt(RUN_T.inviteBusy, { name: a.name }))).toBe(true);
    // a starts with whoever said Redo (nobody): the invitation closes, and b may gather a party of his own
    runMessage(party.world, a.id, { t: 'run', a: 'start', level: 1, dungeon: 'draug', invitation: (first.find((ch) => ch.t === 'run' && ch.ev === 'invitation') as Extract<Change, { t: 'run'; ev: 'invitation' }>).invitation!.id }, party.ctx());
    expect(runOfPlayer(party.world, a.id)).toBeDefined();
    const third = runMessage(party.world, b.id, { t: 'run', a: 'invite', dungeon: 'draug', level: 1 }, party.ctx());
    expect(third.some((ch) => ch.t === 'run' && ch.ev === 'invitation' && ch.invitation?.starter === b.id)).toBe(true);
    expect(runMessage(party.world, a.id, { t: 'run', a: 'invite', dungeon: 'draug', level: 1 }, party.ctx())).toEqual([]);
    void c;
  });
});
