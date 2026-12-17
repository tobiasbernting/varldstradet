// The wardrobe's try-on: trying a piece changes only what is drawn; the saved wear is untouched, so "Avbryt" is just dropping the trial.
import { describe, expect, it } from 'vitest';
import { ALL_PIECES, newSagaProgress, wearOf, looksOutfit, wearableBy, type SagaProgress } from '@varldstradet/shared';
import { tryLooks, trialChanges, type Trial } from './looks-tryon.ts';

// pieces anyone may wear (a class set is worn only by its class)
const hats = ALL_PIECES.filter((p) => p.slot === 'hat' && !p.petSlot && wearableBy(p.id, undefined));
const prog = (): SagaProgress => {
  const p = newSagaProgress();
  p.looks = { [hats[0]!.id]: { tier: 2 }, [hats[1]!.id]: { tier: 3 } };
  p.lookWear = {};
  return p;
};

describe('try-on', () => {
  it('shows the tried piece without saving it, and dropping the trial gives the saved look back', () => {
    const p = prog();
    const before = JSON.stringify(p);
    const trial: Trial = { slot: 'hat', piece: hats[1]!.id };
    const tried = tryLooks(p, undefined, trial);
    expect(tried?.hat).toContain(hats[1]!.id);
    expect(trialChanges(p, undefined, trial)).toBe(true);
    expect(JSON.stringify(p)).toBe(before);
    expect(tryLooks(p, undefined, null)).toEqual(looksOutfit(p, undefined));
  });
  it('ignores a piece that is not owned', () => {
    const p = prog();
    expect(tryLooks(p, undefined, { slot: 'hat', piece: ALL_PIECES.find((x) => x.slot === 'hat' && !prog().looks?.[x.id])!.id })?.hat).toBeUndefined();
  });
  it('a trial equal to what is worn is no change; a bare trial removes the slot', () => {
    const p = prog();
    p.lookWear = { krigare: { hat: { piece: hats[0]!.id } } } as SagaProgress['lookWear'];
    const cls = 'krigare' as never;
    {
      expect(wearOf(p, cls).hat).toBeDefined();
      expect(trialChanges(p, cls, { slot: 'hat', piece: hats[0]!.id })).toBe(false);
      expect(trialChanges(p, cls, { slot: 'hat', piece: null })).toBe(true);
      expect(tryLooks(p, cls, { slot: 'hat', piece: null })?.hat).toBeUndefined();
    }
  });
});
