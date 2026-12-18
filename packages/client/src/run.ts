// Runs (färdar) on the client: the run the server last told us about, its card offer, the sagaträd and the summary of the
// run that just ended, plus the clocks that tick between two server messages. The windows and the HUD are in ui/run.ts.
import type { Change, NodeKind, RunOfferSnap, RunOutcome, RunSnap } from '@varldstradet/shared';
import { bus, client } from './state.ts';

/** The pictures of the stops of a route (the väg-runor on the floor carry the same ones) and their colours. */
export const KIND_ICON: Record<NodeKind, string> = { flock: '⚔️', mini: '👹', rest: '💚', boss: '👑', shop: '🪙', event: '❓', treasure: '💎', elite: '💀' };
export const KIND_COLOR: Record<NodeKind, string> = { flock: '#ff9a3c', mini: '#c07cff', rest: '#4fe39a', boss: '#ffd23f', shop: '#ffd86b', event: '#6ec6ff', treasure: '#5ce0d8', elite: '#ff6a5a' };

export interface RunEnded {
  discoveries?: { name: string; piece: string; isNew: boolean }[];
  comboFriend?: string;
  outcome: RunOutcome;
  ms: number;
  seeds: number;
  silver?: number;
  zones: number;
  runor: string[];
  level?: number;
  spiritUsed?: number;
  path?: NodeKind[];
  trophy?: string;
  trophyWhere?: string;
  /** Runmärken: how many bronze, silver and gold medals the party won. */
  medals?: [number, number, number];
}
export interface TreeInfo {
  seeds: number;
  earned: number;
  tree: string[];
  stage: number;
}

export const runClient = {
  /** The run I am in, else one going on that I could join (`others`), and when it arrived. */
  run: null as RunSnap | null,
  /** Every run going on, by id (several parties may be in runs at once). */
  runs: {} as Record<string, RunSnap>,
  runAt: 0,
  offer: null as RunOfferSnap | null,
  offerAt: 0,
  tree: null as TreeInfo | null,
  ended: null as RunEnded | null,
  /** Gillet: the three dishes the arch offers for the next run (the server sends them with the run's state and after a choice). */
  dishes: [] as string[],
  /** The last run I was in, as the summary needs its chapter. */
  last: null as RunSnap | null,
  /** The open invitation on the server (one at a time), as Budkavlen shows it. */
  invitation: null as Extract<Change, { t: 'run'; ev: 'invitation' }>['invitation'],
};

/** The run I am in (null: none, or I only see it from the farm). */
export const myRun = (): RunSnap | null => {
  const r = runClient.run;
  return r && r.phase !== 'ended' && r.party.some((p) => p.id === client.me) ? r : null;
};

/** Run time now (ms): the server's number plus what has passed since it arrived. */
export const runElapsed = (): number => (runClient.run ? runClient.run.elapsed + (performance.now() - runClient.runAt) : 0);
/** Time left of the vote on the way on (ms), or -1 until someone has stepped onto a rune. */
export const routeLeft = (): number => {
  const r = runClient.run;
  if (!r || r.routeLeft === undefined) return -1;
  return r.routeLeft < 0 ? -1 : Math.max(0, r.routeLeft - (performance.now() - runClient.runAt));
};
/** Time left of everyone's choice of path (ms), or 0 when none is going on. */
export const pickLeft = (): number => {
  const r = runClient.run;
  return r?.pick ? Math.max(0, r.pick.left - (performance.now() - runClient.runAt)) : 0;
};
/** The path (väg) a player chose in the run I am in (an id, or undefined). */
export const pathOf = (id: string): string | undefined => myRun()?.paths[id];
/** Time left of the vote on a runa (ms). */
export const offerLeft = (): number => (runClient.offer ? Math.max(0, runClient.offer.left - (performance.now() - runClient.offerAt)) : 0);

// Only credit a real, observed collaboration in this run. No rankings or inferred effort.
let combo: { run: string; hero: string; friend: string } | undefined;
bus.on('change', (c: Change) => {
  if (c.t === 'hit' && c.kind === 'combo' && c.by?.includes(client.me)) {
    const run = myRun();
    const friend = run?.party.find((p) => !p.bot && p.id !== client.me && c.by!.includes(p.id));
    if (run && run.area === c.area && friend) combo = { run: run.id, hero: client.me, friend: friend.name };
  }
  if (c.t === 'run') {
    if (c.ev === 'state') {
      // Runmärken: a stop's medal that was not there before (shown big for a moment: ui/run.ts)
      const mine = (r: RunSnap | null | undefined): boolean => !!r && r.phase !== 'ended' && r.party.some((p) => p.id === client.me);
      const before = runClient.run?.medals ?? {};
      if (c.run && runClient.run?.id === c.run.id && mine(c.run))
        for (const [node, m] of Object.entries(c.run.medals ?? {})) if (before[Number(node)] === undefined) bus.emit('medal', m);
      // the runs going on: this one updated, or gone (an id: that run is over; none: no run at all)
      if (c.run && c.run.phase !== 'ended') runClient.runs[c.run.id] = c.run;
      else if (c.run) delete runClient.runs[c.run.id];
      else if (c.id !== undefined) delete runClient.runs[c.id];
      else runClient.runs = {};
      // the run shown: mine, else the one just heard of (to hang on), else any other going on
      const all = Object.values(runClient.runs);
      const shown = all.find(mine) ?? (c.run && c.run.phase !== 'ended' ? c.run : undefined) ?? all[0] ?? null;
      const wasMine = mine(runClient.run);
      runClient.run = shown;
      runClient.runAt = performance.now();
      if (wasMine && !mine(shown)) runClient.offer = null;
      if (myRun()) runClient.last = shown;
    } else if (c.ev === 'invitation') {
      runClient.invitation = c.invitation;
      bus.emit('me', undefined);
    } else if (c.ev === 'gillet') {
      if (c.to === null || c.to === client.me) runClient.dishes = c.dishes;
    } else if (c.ev === 'offer') {
      runClient.offer = c.offer;
      runClient.offerAt = performance.now();
    } else if (c.ev === 'ended' && c.to === client.me) runClient.ended = { comboFriend: combo && combo.hero === client.me && combo.run === runClient.last?.id ? combo.friend : undefined, outcome: c.outcome, ms: c.ms, seeds: c.seeds, silver: c.silver, zones: c.zones, runor: c.runor, level: c.level, spiritUsed: c.spiritUsed, path: c.path, trophy: c.trophy, trophyWhere: c.trophyWhere, medals: c.medals, discoveries: c.discoveries };
  } else if (c.t === 'seed' && c.ev === 'tree' && c.to === client.me) runClient.tree = { seeds: c.seeds, earned: c.earned, tree: c.tree, stage: c.stage };
});
