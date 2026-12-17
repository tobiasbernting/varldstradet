import { describe, expect, it } from 'vitest';
import { LANE_MAX_SHOWN, TOAST_MAX_CHARS, TOAST_MS, insertByPriority, isBriefStatus, targetCueContext, targetCueText, yieldsTo, type LanePriority } from './lane-priority.ts';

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

describe('one banner, brief toasts', () => {
  it('shows one banner at a time and keeps the order danger > objective > reward > tip for the ones that wait', () => {
    expect(LANE_MAX_SHOWN).toBe(1);
    const shown: LanePriority = 'tip';
    // a tip is up: every more urgent kind takes its place, a peer or a lesser one waits
    for (const p of ['danger', 'objective', 'reward'] as const) expect(yieldsTo(shown, p)).toBe(true);
    expect(yieldsTo(shown, 'tip')).toBe(false);
    // a reward is up: danger and objectives displace it, a tip waits
    expect(yieldsTo('reward', 'objective')).toBe(true);
    expect(yieldsTo('reward', 'tip')).toBe(false);
  });
  it('turns a short plain run or system line into a two-second toast', () => {
    expect(TOAST_MS).toBe(2000);
    expect(isBriefStatus('Hirdmannen följer med.', { kind: 'run' })).toBe(true);
    expect(isBriefStatus('Färden börjar! Tio steg till bossen.', { kind: 'system' })).toBe(true);
  });
  it('keeps long lines, second lines, pictures, set lengths and urgent kinds in the lane', () => {
    expect(isBriefStatus('x'.repeat(TOAST_MAX_CHARS + 1), { kind: 'run' })).toBe(false);
    expect(isBriefStatus('Kort.', { kind: 'run', sub: 'mer' })).toBe(false);
    expect(isBriefStatus('Kort.', { kind: 'run', custom: true })).toBe(false);
    expect(isBriefStatus('Kort.', { kind: 'run', ms: 4500 })).toBe(false);
    expect(isBriefStatus('Kort.', { kind: 'yell' })).toBe(false);
    expect(isBriefStatus('Kort.', { kind: 'loot' })).toBe(false);
    expect(isBriefStatus('Kort.', { kind: 'run', priority: 'danger' })).toBe(false);
    expect(isBriefStatus('  ', { kind: 'run' })).toBe(false);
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
