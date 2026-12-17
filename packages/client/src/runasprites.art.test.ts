// Every runa has a pixel-art sprite in @art (a motif and a tint), so the rune cards never fall back to the emoji. A new runa
// without a line in RUNA_SPRITES fails here.
import { beforeAll, describe, expect, it } from 'vitest';
import { RUNOR } from '@varldstradet/shared';

let paints = 0;
const fakeCanvas = (): unknown => {
  const c: Record<string, unknown> = { width: 0, height: 0 };
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => {
      if (k === 'fillRect' || k === 'drawImage') return () => void paints++;
      if (k === 'getImageData') return (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h });
      if (k === 'canvas') return c;
      return k in t ? t[k] : () => {};
    },
    set: (t, k: string, v) => {
      t[k] = v;
      return true;
    },
  });
  c.getContext = () => ctx;
  return c;
};

type Mod = typeof import('../../art/src/runor.ts');
let m: Mod;
beforeAll(async () => {
  (globalThis as unknown as { document: unknown }).document = { createElement: fakeCanvas };
  m = await import('../../art/src/runor.ts');
});

describe('the sprites of the runor', () => {
  it('every runa has a motif and a tint, and nothing is mapped that does not exist', () => {
    for (const r of RUNOR) {
      const e = m.RUNA_SPRITES[r.id];
      expect(e, `${r.id} has no sprite in packages/art/src/runor.ts`).toBeTruthy();
      expect(m.MOTIFS[e![0]], `${r.id}: motif ${e![0]}`).toBeTypeOf('function');
      expect(m.TINTS[e![1]], `${r.id}: tint ${e![1]}`).toBeTruthy();
    }
    expect(Object.keys(m.RUNA_SPRITES).sort()).toEqual(RUNOR.map((r) => r.id).sort());
  });
  it('is registered as runa_<id> and draws something', () => {
    const icons = m.runaIcons();
    for (const r of RUNOR) {
      expect(icons[`runa_${r.id}`], r.id).toBeTruthy();
    }
    paints = 0;
    m.runaSprite(RUNOR[0]!.id);
    expect(paints).toBeGreaterThan(10);
  });
});
