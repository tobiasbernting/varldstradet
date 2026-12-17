import { T } from '@varldstradet/shared';
import type { Device } from './a11y.ts';

/** Smaller numbers are more urgent. Preserve arrival order within each kind. */
export type LanePriority = 'danger' | 'objective' | 'reward' | 'tip';
const rank: Record<LanePriority, number> = { danger: 0, objective: 1, reward: 2, tip: 3 };
export const laneRank = (priority: LanePriority): number => rank[priority];
export const yieldsTo = (shown: LanePriority | undefined, incoming: LanePriority | undefined): boolean => laneRank(shown ?? 'objective') > laneRank(incoming ?? 'objective');
export function insertByPriority<T extends { priority?: LanePriority }>(items: T[], item: T): void {
  const at = items.findIndex((other) => laneRank(other.priority ?? 'objective') > laneRank(item.priority ?? 'objective'));
  if (at < 0) items.push(item);
  else items.splice(at, 0, item);
}

/** The lane shows ONE banner at a time (plan 5.1): the next waits its turn, by the order above, and a more urgent one takes the place. */
export const LANE_MAX_SHOWN = 1;
/** How long a short status line stays as a toast (ms). */
export const TOAST_MS = 2000;
/** The longest a line may be to count as a "short status line" ("Hirdmannen följer med.", "Färden börjar! Tio steg till bossen."). */
export const TOAST_MAX_CHARS = 48;

/**
 * A short status line is a brief toast, not a card in the lane. Only plain run/system lines qualify: nothing with a second line, a
 * picture of its own, a banner class, or a danger/objective/reward meaning (those keep their place in the lane). The log has every line.
 */
export function isBriefStatus(text: string, o: { kind?: string; sub?: string; custom?: boolean; priority?: LanePriority; ms?: number }): boolean {
  if (o.sub || o.custom || o.ms) return false;
  if (o.kind !== 'run' && o.kind !== 'system') return false;
  if (o.priority && o.priority !== 'tip') return false;
  return text.trim().length > 0 && text.length <= TOAST_MAX_CHARS;
}

/** A cue belongs to one hero in one fight and stop. Null means it cannot be shown. */
export function targetCueContext(hero: string, fighting: boolean, area: string, node?: number, phase?: string): string | null {
  return hero && fighting && area ? JSON.stringify([hero, area, node ?? null, phase ?? null]) : null;
}

export function targetCueText(device: Device): string {
  return device === 'touch' ? T.sagaTargetHintTouch : device === 'pad' ? T.sagaTargetHintPad : T.sagaTargetHint;
}
