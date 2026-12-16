import { describe, expect, it } from 'vitest';
import { makeParty } from './runplay.ts';
import { runMessage, runOf, tickRuns } from './runsim.ts';
import { setOnline } from './sim.ts';

const setup = () => makeParty(['krigare', 'vaktare', 'helare', 'magiker', 'krigare']);

describe('arch invitations', () => {
  it('lets a capped bystander stay and refuses a capped accepted hero', () => {
    const party = setup();
    const [a, b] = party.players;
    const ctx = { ...party.ctx(), levelCap: (id: string) => id === b!.id ? 0 : 4 };
    const changes = runMessage(party.world, a!.id, { t: 'run', a: 'invite', level: 2, dungeon: 'draug' }, ctx);
    const invitation = changes.find((c) => c.t === 'run' && c.ev === 'invitation');
    if (!invitation || invitation.t !== 'run' || invitation.ev !== 'invitation' || !invitation.invitation) throw Error('missing invitation');
    const id = invitation.invitation.id;
    runMessage(party.world, b!.id, { t: 'run', a: 'ready', invitation: id, ready: true }, ctx);
    runMessage(party.world, a!.id, { t: 'run', a: 'start', invitation: id, level: 2, dungeon: 'draug' }, ctx);
    expect(runOf(party.world)).toBeUndefined();
    runMessage(party.world, b!.id, { t: 'run', a: 'ready', invitation: id, ready: false }, ctx);
    runMessage(party.world, a!.id, { t: 'run', a: 'start', invitation: id, level: 2, dungeon: 'draug' }, ctx);
    expect(runOf(party.world)?.party).toEqual([a!.id]);
    expect(a!.runPrefs?.level).toBe(2);
    expect(runMessage(party.world, a!.id, { t: 'run', a: 'start', level: 2 }, ctx)).toEqual([]);
    expect(runMessage(party.world, b!.id, { t: 'run', a: 'start', level: 2 }, ctx).some((c) => c.t === 'toast')).toBe(true);
  });

  it('retains the first three seats, rejects stale replies and permits only one launch', () => {
    const party = setup();
    const [a, b, c, d, e] = party.players;
    const changes = runMessage(party.world, a!.id, { t: 'run', a: 'invite', level: 1, dungeon: 'draug' }, party.ctx());
    const change = changes.find((x) => x.t === 'run' && x.ev === 'invitation');
    if (!change || change.t !== 'run' || change.ev !== 'invitation' || !change.invitation) throw Error('missing invitation');
    const id = change.invitation.id;
    for (const p of [b!, c!, d!, e!]) runMessage(party.world, p.id, { t: 'run', a: 'ready', invitation: id, ready: true }, party.ctx());
    runMessage(party.world, a!.id, { t: 'run', a: 'start', invitation: id, level: 1, dungeon: 'draug' }, party.ctx());
    const run = runOf(party.world)!;
    expect(run.party).toEqual([a!.id, b!.id, c!.id, d!.id]);
    runMessage(party.world, e!.id, { t: 'run', a: 'start', level: 1 }, party.ctx());
    expect(runOf(party.world)).toBe(run);
    expect(runMessage(party.world, e!.id, { t: 'run', a: 'ready', invitation: id, ready: true }, party.ctx())).toEqual([]);
  });

  it('clears a seat after leaving and expires the invitation', () => {
    const party = setup();
    const [a, b] = party.players;
    const changes = runMessage(party.world, a!.id, { t: 'run', a: 'invite', level: 1, dungeon: 'draug' }, party.ctx());
    const change = changes.find((x) => x.t === 'run' && x.ev === 'invitation');
    if (!change || change.t !== 'run' || change.ev !== 'invitation' || !change.invitation) throw Error('missing invitation');
    const id = change.invitation.id;
    runMessage(party.world, b!.id, { t: 'run', a: 'ready', invitation: id, ready: true }, party.ctx());
    setOnline(party.world, b!.id, false);
    setOnline(party.world, b!.id, true);
    expect(runMessage(party.world, b!.id, { t: 'run', a: 'ready', invitation: id, ready: true }, party.ctx())).toEqual([]);
    party.now += 60_000;
    tickRuns(party.world, 50, party.ctx());
    runMessage(party.world, a!.id, { t: 'run', a: 'start', invitation: id, level: 1, dungeon: 'draug' }, party.ctx());
    expect(runOf(party.world)).toBeUndefined();
  });
});
