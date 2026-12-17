import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOLD_CHOICES } from '../a11y.ts';
import { TouchPress } from './touch-press.ts';

afterEach(() => vi.useRealTimers());
describe('touch press classification', () => {
  for (const threshold of HOLD_CHOICES) {
    for (const duration of [...new Set([threshold - 101, threshold - 50, threshold - 1, threshold, threshold + 1])]) {
      it(`classifies ${duration}ms at ${threshold}ms`, () => {
        vi.useFakeTimers();
        const tap = vi.fn(), hold = vi.fn(), feedback = vi.fn();
        const press = new TouchPress(tap, hold, feedback);
        press.down(1, 25, 30, threshold, 12);
        expect(feedback).toHaveBeenCalledWith(1, 25, 30, 'start');
        vi.advanceTimersByTime(duration);
        press.up(1, 25, 30);
        expect(tap).toHaveBeenCalledTimes(duration < threshold ? 1 : 0);
        expect(hold).toHaveBeenCalledTimes(duration >= threshold ? 1 : 0);
        vi.advanceTimersByTime(threshold);
        expect(hold).toHaveBeenCalledTimes(duration >= threshold ? 1 : 0);
      });
    }
  }
  it('cancels a moved or cancelled finger without affecting a second finger', () => {
    vi.useFakeTimers();
    const tap = vi.fn(), hold = vi.fn();
    const press = new TouchPress(tap, hold);
    press.down(1, 10, 10, 450, 12);
    press.down(2, 400, 10, 450, 12);
    press.move(1, 23, 10);
    vi.advanceTimersByTime(450);
    press.up(1, 10, 10);
    press.up(2, 400, 10);
    expect(tap).not.toHaveBeenCalled();
    expect(hold).toHaveBeenCalledOnce();
    expect(hold).toHaveBeenCalledWith(400, 10);
    press.down(3, 10, 10, 450, 12);
    press.cancel(3);
    vi.advanceTimersByTime(450);
    expect(hold).toHaveBeenCalledOnce();
  });
});

describe('a long press on an action-bar slot explains it', () => {
  it('a hold at the configured threshold opens the card, a tap before it casts', () => {
    vi.useFakeTimers();
    for (const threshold of HOLD_CHOICES) {
      const cast = vi.fn(), explain = vi.fn();
      const press = new TouchPress(cast, explain);
      press.down(1, 5, 5, threshold, 12);
      vi.advanceTimersByTime(threshold - 1);
      expect(explain).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(explain).toHaveBeenCalledTimes(1);
      press.up(1, 5, 5);
      expect(cast).not.toHaveBeenCalled();
      press.down(2, 5, 5, threshold, 12);
      vi.advanceTimersByTime(threshold - 1);
      press.up(2, 5, 5);
      expect(cast).toHaveBeenCalledTimes(1);
    }
  });
});
