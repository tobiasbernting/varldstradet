import { beforeAll, describe, expect, it, vi } from 'vitest';

// the last device used is a body class (dev-key / dev-touch / dev-mouse / dev-pad); a11y.css hides the focus glow after a tap or click only
describe('setDevice marks the body', () => {
  const classes = new Set<string>();
  let setDevice: (d: 'touch' | 'mouse' | 'key' | 'pad') => void;
  beforeAll(async () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
    vi.stubGlobal('navigator', { maxTouchPoints: 0 });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('CustomEvent', class { constructor(public type: string) {} });
    vi.stubGlobal('document', {
      body: { classList: { toggle: (k: string, on: boolean) => (on ? classes.add(k) : classes.delete(k)) } },
      dispatchEvent: () => true,
    });
    ({ setDevice } = await import('./a11y.ts'));
  });
  it('key, then pointer, then pad: exactly one dev-* class at a time', () => {
    setDevice('key');
    expect([...classes]).toEqual(['dev-key']);
    setDevice('touch');
    expect([...classes]).toEqual(['dev-touch']);
    setDevice('mouse');
    expect([...classes]).toEqual(['dev-mouse']);
    setDevice('pad');
    expect([...classes]).toEqual(['dev-pad']);
  });
});
