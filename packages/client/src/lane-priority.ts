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

/** A cue belongs to one hero in one fight and stop. Null means it cannot be shown. */
export function targetCueContext(hero: string, fighting: boolean, area: string, node?: number, phase?: string): string | null {
  return hero && fighting && area ? JSON.stringify([hero, area, node ?? null, phase ?? null]) : null;
}

export function targetCueText(device: Device): string {
  return device === 'touch' ? T.sagaTargetHintTouch : device === 'pad' ? T.sagaTargetHintPad : T.sagaTargetHint;
}
