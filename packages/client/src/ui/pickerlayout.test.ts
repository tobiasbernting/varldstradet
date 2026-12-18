import { describe, expect, it } from 'vitest';
import { pickerLook, stackedFor } from './pickerlayout.ts';

describe('character picker layout', () => {
  it('keeps the split on landscape tablets and computers', () => {
    for (const [w, h] of [[1024, 768], [1180, 820], [1280, 720], [1920, 1080]] as const) expect(stackedFor(w, h)).toBe(false);
  });
  it('stacks in portrait, in narrow windows and when big text leaves the roster too little room', () => {
    for (const [w, h] of [[768, 1024], [820, 1180], [480, 800], [760, 600]] as const) expect(stackedFor(w, h)).toBe(true);
    expect(stackedFor(1024, 768, 1.5)).toBe(true);
    expect(stackedFor(1280, 720, 1.5)).toBe(false);
  });
});

describe('what the picker shows', () => {
  const appearance = { skin: '#fff', hair: '#000', hairStyle: 'short' };
  it('the last run’s clothes and gear, not the outfit changed since', () => {
    const l = pickerLook({ appearance, outfit: { shirt: 'shirt_red' }, preview: { cls: 'magiker', outfit: { hat: 'hat_runhatt' }, gear: { weapon: 'ekstav' } } });
    expect(l).toEqual({ outfit: { hat: 'hat_runhatt' }, gear: { weapon: 'ekstav' } });
  });
  it('without a run: the current outfit and no weapon', () => {
    expect(pickerLook({ appearance, outfit: { shirt: 'shirt_red' } })).toEqual({ outfit: { shirt: 'shirt_red' }, gear: undefined });
  });
});
