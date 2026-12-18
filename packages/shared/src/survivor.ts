// The survivor (plans/06-dungeon-layouts.md PR 6): one stop of a run may hold a hurt traveller among the wreckage of a fight. Helping
// is optional. It generalises the Frost rescue's lifecycle (runsim.ts `tickFrostRescue`, which stays exactly as it is: Frostjättens
// borg's "Den frusna fången" story IS that rescue, `survivorMode` says so) without any of its ambush waves, and it follows the event
// rules of CONTRIBUTING.md:
//  - free to ignore: a survivor nobody accepts never starts anything and costs nothing; leaving the stop drops it;
//  - one payout: `stepSurvivor` pays at most once, ever;
//  - no penalty for skipping or failing: a timeout, a wipe or a lost target ends it quietly (no health, no spirit, no runa, no progress);
//  - safe if the target disappears: a rescue whose target is gone ends cleanly instead of waiting for it.
// Pure state and pure steps; the sim feeds in what it saw (`SurvivorSeen`) and acts on what comes back (`SurvivorStep`).
import { hashInts } from './rng.ts';
import type { DungeonId } from './saga.ts';

/** The rows (1 to 10) whose pack stops may hold a survivor: the first wing's first two, and the second wing's two free rows. */
export const SURVIVOR_ROWS: readonly number[] = [1, 2, 6, 7];
/** Stops with packs of their own to stand among (a Flock, a Stark vakt, a Skatt). */
export const SURVIVOR_KINDS: readonly string[] = ['flock', 'elite', 'treasure'];
export const SURVIVOR = {
  /** How long a rescue may take once accepted. */
  limitMs: 90_000,
  /** The payout in hacksilver (the sim scales it like its other silver). */
  silver: 40,
  salt: 0x5a71,
} as const;

export interface SurvivorNode {
  id: number;
  row: number;
  kind: string;
}

/** The one stop of the run that holds a survivor, from the run seed alone (not the story roll); undefined when no stop qualifies. */
export function pickSurvivorStop(seed: number, nodes: readonly SurvivorNode[]): number | undefined {
  const ok = nodes.filter((n) => SURVIVOR_ROWS.includes(n.row) && SURVIVOR_KINDS.includes(n.kind)).sort((a, b) => a.id - b.id);
  if (ok.length === 0) return undefined;
  return ok[hashInts(seed, SURVIVOR.salt) % ok.length]!.id;
}

/**
 * How a stop's survivor plays: Frostjättens borg's third story option is the existing Frost rescue (`frostRescue` in the run state,
 * unchanged); every other chapter and option uses the generic survivor of this module.
 */
export function survivorMode(dungeon: DungeonId, story: 0 | 1 | 2): 'frost' | 'generic' {
  return dungeon === 'frost' && story === 2 ? 'frost' : 'generic';
}

export type SurvivorStage = 'waiting' | 'rescuing' | 'saved' | 'ended';
export type SurvivorEnd = 'wipe' | 'gone' | 'timeout' | 'left';
export interface SurvivorState {
  /** The route node it belongs to. */
  stop: number;
  stage: SurvivorStage;
  /** The target in the stop (a mob or animal id) once accepted. */
  target?: number;
  /** When an accepted rescue runs out (the run's elapsed ms). */
  until: number;
  /** The payout has been given. */
  paid: boolean;
  /** Why it ended without a payout. */
  end?: SurvivorEnd;
}

/** What the sim saw this tick. */
export interface SurvivorSeen {
  elapsed: number;
  /** The target is still in the stop. */
  targetHere: boolean;
  /** The target was freed by the party (the sim's own rule: the ice broke, the bonds were cut). */
  freed: boolean;
  /** The whole party is down. */
  wiped: boolean;
}
export interface SurvivorStep {
  state: SurvivorState;
  /** `pay`: give the payout now (exactly once). `end`: it is over, clean up the target and tell the party nothing was lost. */
  event: 'none' | 'pay' | 'end';
}

export const newSurvivor = (stop: number): SurvivorState => ({ stop, stage: 'waiting', until: 0, paid: false });

/** A hero chose to help: start the clock. Accepting twice, or after it ended, changes nothing. */
export function acceptSurvivor(s: SurvivorState, target: number, elapsed: number): SurvivorState {
  return s.stage === 'waiting' ? { ...s, stage: 'rescuing', target, until: elapsed + SURVIVOR.limitMs } : s;
}

/** The party walked on without helping: the survivor is dropped for free. */
export function leaveSurvivor(s: SurvivorState): SurvivorState {
  return s.stage === 'waiting' || s.stage === 'rescuing' ? { ...s, stage: 'ended', end: 'left' } : s;
}

/** One tick. A freed target pays before anything else is looked at (the work is done); then a wipe, a missing target, the clock. */
export function stepSurvivor(s: SurvivorState, seen: SurvivorSeen): SurvivorStep {
  if (s.stage !== 'rescuing') return { state: s, event: 'none' };
  if (seen.freed && !s.paid) return { state: { ...s, stage: 'saved', paid: true }, event: 'pay' };
  if (seen.wiped) return { state: { ...s, stage: 'ended', end: 'wipe' }, event: 'end' };
  if (!seen.targetHere) return { state: { ...s, stage: 'ended', end: 'gone' }, event: 'end' };
  if (seen.elapsed >= s.until) return { state: { ...s, stage: 'ended', end: 'timeout' }, event: 'end' };
  return { state: s, event: 'none' };
}

/** The payout, a little more on the gentle levels like the sim's other silver (level 0 and 1). */
export const survivorSilver = (level: number): number => Math.round(SURVIVOR.silver * (level <= 1 ? 1.5 : 1));
