import { describe, expect, it } from 'vitest';
import { insertByPriority, targetCueContext, targetCueText, yieldsTo, type LanePriority } from './lane-priority.ts';

describe('message lane priority', () => {
  it('orders danger, objectives, rewards and tips, preserving arrival order within each', () => {
    const queue: { id: string; priority: LanePriority }[] = [];
    for (const [id, priority] of [['tip', 'tip'], ['reward', 'reward'], ['goal1', 'objective'], ['danger', 'danger'], ['goal2', 'objective']] as const)
      insertByPriority(queue, { id, priority });
    expect(queue.map((item) => item.id)).toEqual(['danger', 'goal1', 'goal2', 'reward', 'tip']);
  });
  it('lets an urgent message displace a persistent cue without displacing peers', () => {
    expect(yieldsTo('tip', 'danger')).toBe(true);
    expect(yieldsTo('reward', 'objective')).toBe(true);
    expect(yieldsTo('danger', 'tip')).toBe(false);
    expect(yieldsTo('objective', 'objective')).toBe(false);
  });
});

describe('target cue lifecycle', () => {
  it('invalidates its context on stop, phase, area, hero or combat change', () => {
    const original = targetCueContext('Ada', true, 'dungeon', 1, 'stop');
    expect(original).not.toBeNull();
    for (const next of [
      targetCueContext('Bo', true, 'dungeon', 1, 'stop'),
      targetCueContext('Ada', true, 'dungeon', 2, 'stop'),
      targetCueContext('Ada', true, 'dungeon', 1, 'route'),
      targetCueContext('Ada', true, 'other', 1, 'stop'),
      targetCueContext('Ada', false, 'dungeon', 1, 'stop'),
      targetCueContext('', true, 'dungeon', 1, 'stop'),
      targetCueContext('Ada', true, '', 1, 'stop'),
    ]) expect(next).not.toBe(original);
    expect(targetCueContext('Ada', false, 'dungeon')).toBeNull();
  });
  it('uses the active input, including a switch to a gamepad or tablet', () => {
    expect(targetCueText('touch')).toContain('Tryck');
    expect(targetCueText('pad')).toContain('styrkorset');
    expect(targetCueText('key')).toContain('Tab');
    expect(targetCueText('mouse')).toContain('Klicka');
  });
});
